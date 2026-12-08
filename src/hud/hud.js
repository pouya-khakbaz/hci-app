// The HUD: turns the current flow state into HTML panels.
//
// Two kinds of panel (CLAUDE.md Section 7):
//  - head-locked: fixed in a corner or side of the view (guidance, survey).
//    They never cover the centre, so the path and traffic stay visible (UR2).
//  - world-locked menus: they open in front of you and then stay put in the
//    world, so you can look at an option and press the frame button (D2).
//    They are tagged with data-yaw / data-pitch; the world adapter moves them.
//
// Buttons carry `data-command`: tapping them (handheld) or looking at them and
// pressing the frame button (Cardboard) sends that command. The HUD itself
// never listens to input.
//
// The same HTML is drawn into every "eye" (one in handheld mode, two in Cardboard).

import { icon } from './icons.js';
import { frameActions } from '../core/flow.js';
import { SEVERITIES } from '../core/store.js';
import { LIGHT_BANDS, describeLight } from '../core/light.js';
import { formatMetres } from '../core/geo.js';

export function createHud(eyes) {
  return {
    // anchor = { yaw, pitch } where world-locked panels should appear
    // nav = guidance info from main.js (GPS or demo), or null
    // gps = { accuracy } or { error }, for the status line on the map
    // sent = { at, error } from sync.js: when data last reached the research team's computer
    // pastPin = { section, record, pose } of an earlier record nearby, or null (D25)
    render(flow, store, anchor, nav = null, gps = null, sent = null, pastPin = null) {
      const html = renderState(flow, store, anchor, nav, gps, sent, pastPin);
      for (const eye of eyes) {
        eye.hud.innerHTML = html;
        eye.el.dataset.state = flow.state; // lets CSS show the crosshair etc.
      }
    },

    // Called every frame: move the light bar without redrawing the panels.
    updateLight(level) {
      for (const eye of eyes) {
        const meter = eye.hud.querySelector('.light-meter');
        if (!meter) continue;
        meter.style.setProperty('--level', level ?? 0);
        meter.dataset.band = describeLight(level).toLowerCase().replace(' ', '-');
        meter.querySelector('.light-reading').textContent =
          level == null ? 'No camera' : `${describeLight(level)} ${Math.round(level * 100)}%`;
      }
    },
  };
}

// The light bar (Lighting focus): a vertical bar on the right edge, outside
// the centre of the view (UR2). Marks show where "Dark" and "Dim" begin.
const LIGHT_STATES = new Set(['GUIDANCE', 'TARGETING']);
function lightMeter() {
  return `
    <div class="light-meter" style="--dark:${LIGHT_BANDS.dark};--dim:${LIGHT_BANDS.dim}" aria-label="Light level from the camera">
      <span class="light-title">${icon('light')} Light</span>
      <div class="light-bar"><div class="light-fill"></div><i class="mark dark"></i><i class="mark dim"></i></div>
      <span class="light-reading">…</span>
    </div>`;
}

// ---- small helpers -----------------------------------------------------------

const esc = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const button = (command, label, cls = '') =>
  `<button class="btn ${cls}" data-command="${esc(command)}">${label}</button>`;

// A panel that stays where it opened in the world.
const worldPanel = (anchor, inner, cls = '') =>
  `<section class="panel world-panel ${cls}" data-yaw="${anchor.yaw}" data-pitch="${anchor.pitch}">${inner}</section>`;

// D29: "Stop moving", not "Stop walking", so it includes wheelchair users.
const stopMoving = `<span class="warn">${icon('warning')} Stop moving</span>`;

// Look-down options menu (Cardboard only, decision D13).
// Some screens keep their text in a corner of the view so the path ahead
// stays clear (UR2). Corner panels move with your head, so the gaze dot can
// never reach their buttons. In Cardboard the same buttons appear here
// instead: below you, turning with you. Look down until the dot is on one,
// then wait (look-and-wait, D12) or press the Cardboard button.
// Degrees below level: a deliberate look down, out of sight when looking
// ahead and well below the guidance arrow (D13, D20; was -40).
const TRAY_PITCH = -52;
const tray = (buttons) =>
  `<section class="panel world-panel tray cardboard-only" data-yaw="follow" data-pitch="${TRAY_PITCH}">
     <p class="tray-title">Options</p>
     <div class="column">${buttons}</div>
   </section>`;

// One line saying whether the data reached the research team's computer (D14).
function sentLine(sent, since = 0) {
  if (sent?.phoneOnly) return `<p class="muted row">${icon('check')} Saved on this phone</p>`; // online copy (D23)
  if (sent?.at && sent.at >= since) return `<p class="muted row">${icon('check')} Sent to the research team</p>`;
  return `<p class="muted row">${icon('sync')} Saved on this phone, will send when connected</p>`;
}

// Hint chips: what applies on this screen (CLAUDE.md Section 7).
// Handheld: what the frame button does (press / hold).
// Cardboard (D28): the AR box has no button, so every choice is look-and-wait
// and the chips never mention pressing or holding a button.
function hintChips(flow, pastPin) {
  const a = frameActions(flow.state, flow.ctx);
  const chips = [];
  if (a.pressLabel) chips.push(`<span class="chip handheld-only"><b>Press</b> ${esc(a.pressLabel)}</span>`);
  if (a.hold) chips.push(`<span class="chip handheld-only"><b>Hold</b> ${esc(a.holdLabel)}</span>`);
  for (const hint of dwellHints(flow, pastPin)) chips.push(`<span class="chip cardboard-only">${hint}</span>`);
  // Voice hints appear here once the voice adapter exists (phase 8).
  return `<div class="hints">${chips.join('')}</div>`;
}

// Look-and-wait hints for the Cardboard viewer (D12, D28). Menus that stay
// put in the world are looked at directly; screens with corner panels have
// the look-down options menu instead (D13).
const DWELL_STATES = new Set(['MISSION_MAP', 'CHOOSE_FOCUS', 'CHOOSE_MISSION', 'CATEGORY', 'DETAILS', 'PREVIEW', 'SUBMITTED', 'SUMMARY', 'PAST_RECORD']);
const TRAY_STATES = new Set(['GUIDANCE', 'TARGETING']);
function dwellHints(flow, pastPin) {
  const hints = [];
  if (flow.state === 'TARGETING') {
    hints.push(flow.ctx.candidate ? '<b>Look and wait</b> to select an answer' : '<b>Hold still</b> 2 seconds to select');
    if (!flow.ctx.candidate) hints.push('<b>Look down</b> to go back');
    return hints;
  }
  if (flow.state === 'GUIDANCE' && pastPin && !flow.ctx.overlaysHidden) hints.push('<b>Look at the pin</b> and wait to check it');
  if (TRAY_STATES.has(flow.state)) hints.push('<b>Look down</b> for options');
  if (DWELL_STATES.has(flow.state)) hints.push('<b>Look and wait</b> to select');
  return hints;
}

// "2026-12-03" -> "3 Dec"
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function shortDate(iso) {
  const [, m, d] = String(iso).split('-').map(Number);
  return m && d ? `${d} ${MONTHS[m - 1]}` : String(iso ?? '');
}

// D25: the pin of an earlier record, world-locked on the feature. Looking at
// it for 2 seconds (Cardboard) or tapping it (handheld) opens "still there?".
function pastRecordPin(pin, focus) {
  const label = focus.categories.find((c) => c.id === pin.record.category)?.label ?? pin.record.category;
  return `<button class="pin past-pin ${pin.record.kind}" data-command="OPEN_PAST:${esc(pin.section.id)}"
      data-yaw="${pin.pose.yaw}" data-pitch="${pin.pose.pitch}">
      ${icon('pin')}<span><strong>${esc(label)}</strong><small>Reported ${esc(shortDate(pin.record.date))}</small></span>
    </button>`;
}

const kindWord = (kind) => (kind === 'feature' ? 'Accessible feature' : 'Barrier');

// Schematic map of the route (no map tiles: nothing is loaded from the internet).
function routeMap(store, mission) {
  const sections = store.allSections();
  const route = mission ? mission.sectionIds.map((id) => sections.find((s) => s.id === id)) : [];
  // The built-in route starts at the bus stop; a planned route (D15) starts at its first point.
  const planned = sections.some((s) => s.planned);
  const start = planned ? null : [92, 96];
  const line = [...(start ? [start] : []), ...route.map((s) => s.map)].map((p) => p.join(',')).join(' ');
  const dots = sections
    .map((s) => {
      const [x, y] = s.map;
      const cls = s.checked ? 'dot checked' : 'dot unchecked';
      return `<circle class="${cls}" cx="${x}" cy="${y}" r="3"/><text x="${x + 4}" y="${y + 1.5}">${esc(s.name)}</text>`;
    })
    .join('');
  return `
    <svg class="map" viewBox="0 0 120 100" aria-label="Map of nearby sections">
      <rect class="block" x="5" y="5" width="30" height="25" rx="2"/>
      <rect class="block" x="45" y="10" width="25" height="22" rx="2"/>
      <rect class="block" x="48" y="50" width="22" height="30" rx="2"/>
      <rect class="block" x="95" y="30" width="20" height="35" rx="2"/>
      <path class="street" d="M0 45 H120 M60 0 V100 M88 30 V100"/>
      ${mission ? `<polyline class="route" points="${line}"/>` : ''}
      ${start ? `<circle class="start" cx="${start[0]}" cy="${start[1]}" r="2.5"/>` : ''}
      ${dots}
    </svg>
    <div class="legend"><span><i class="dot unchecked"></i> Needs surveying</span><span><i class="dot checked"></i> Already checked</span></div>`;
}

// ---- one function per state ---------------------------------------------------

// One line saying whether the GPS works, so problems are visible before a mission.
function gpsLine(gps) {
  if (!gps) return '';
  if (gps.accuracy != null) {
    const approx = gps.accuracy > 100 ? ' – approximate: turn on Precise Location for Safari' : '';
    return `<p class="gps-line ok">GPS on, accurate to ${formatMetres(gps.accuracy)}${approx}</p>`;
  }
  return `<p class="gps-line">${gps.error ? `GPS off: ${esc(gps.error)}` : 'GPS: finding your position…'}</p>`;
}

function renderState(flow, store, anchor, nav, gps, sent, pastPin) {
  const { state, ctx } = flow;
  const focus = flow.focus();
  const section = flow.currentSection();
  const mission = flow.mission();
  let body = '';

  switch (state) {
    // 1.2 View map (UR1)
    case 'MISSION_MAP':
      body = worldPanel(
        anchor,
        `<header><h2>Nearby sections</h2>${stopMoving}</header>
         ${routeMap(store, null)}
         <footer class="spread">${gpsLine(gps)}${button('NEXT', 'Start a mission', 'primary')}</footer>`,
        'wide',
      );
      break;

    // 1.3 Choose focus (Section 4 of the brief)
    case 'CHOOSE_FOCUS':
      body = worldPanel(
        anchor,
        `<header><h2>Welcome back!<br>Pick your research area:</h2></header>
         <ul class="options">
           ${store.focuses
             .map(
               (f) => `<li><button class="option" data-command="SET_FOCUS:${f.id}">
                 ${icon(f.icon)}<span><strong>${esc(f.label)}</strong><small>${esc(f.subtitle)}</small></span>
               </button></li>`,
             )
             .join('')}
         </ul>
         <footer>${button('BACK', 'Back')}</footer>`,
      );
      break;

    // 1.4 Choose mission (UR8 constraint is simulated)
    case 'CHOOSE_MISSION': {
      const missions = store.missionsFor(ctx.focusId);
      body = worldPanel(
        anchor,
        `<header><h2>${esc(focus.label)}</h2>${stopMoving}</header>
         ${missions
           .map(
             (m) => `<div class="mission">
               <div class="row"><h3>Your path</h3>${button(`SET_MISSION:${m.id}`, 'Continue', 'primary')}</div>
               ${routeMap(store, m)}
               <p class="meta">${esc(m.name)} · ${m.sectionIds.length} sections · about ${m.estMinutes} minutes · ${esc(m.constraint)}</p>
             </div>`,
           )
           .join('')}
         <footer>${button('BACK', 'Back')}</footer>`,
        'wide',
      );
      break;
    }

    // 2-3 Walk the route and look for barriers (UR1, UR2; D22). The survey
    // points keep you on track; report a barrier wherever you find one.
    case 'GUIDANCE': {
      const total = mission.sectionIds.length;
      const done = ctx.routeDone;
      const report = button('REPORT', 'Report survey', 'record'); // D29: a lift is not a barrier
      const options = tray(
        (done ? button('FINISH', 'Finish mission', 'primary') + report : report) +
          button('TOGGLE_OVERLAYS', ctx.overlaysHidden ? 'Show guidance' : 'Hide guidance') +
          (done ? '' : button('NEXT', 'Next point') + button('FINISH', 'End mission')),
      );
      // Handheld: the same options as buttons in the corner (tap them).
      const corner = `<div class="corner bottom-right stack handheld-only">
          ${done ? '' : button('NEXT', 'Next point')}
          ${button('FINISH', done ? 'Finish mission' : 'End mission', done ? 'primary' : '')}
          ${report}
        </div>`;
      if (ctx.overlaysHidden) {
        body = `<div class="corner top-left small-note">Guidance hidden</div>${corner}${options}`;
        break;
      }
      // D25: an earlier record nearby, and the answer just given to one.
      const pin = pastPin ? pastRecordPin(pastPin, focus) : '';
      const recheck = ctx.lastRecheck
        ? `<p class="track ok">${icon('check')} Earlier record updated: ${esc(RECHECK_ANSWERS[ctx.lastRecheck.answer])}</p>`
        : '';
      if (done) {
        body = `
          <section class="panel corner top-left guide-card">
            <div class="guide-icon">${icon('check')}</div>
            <div>
              <h2>End of the route</h2>
              <p>You passed all ${total} survey points.</p>
              <p class="muted">Report anything you can see from here, then finish the mission.</p>
            </div>
          </section>${pin}${corner}${options}`;
        break;
      }

      // Which way to go: from the GPS + compass when we have them,
      // otherwise the demo turn written in sections.json.
      const turn = nav?.mode === 'gps' ? nav.turn : nav?.mode === 'demo' ? section.demoBearing : null;
      const dir = turn == null ? 'pin' : turn < -20 ? 'left' : turn > 20 ? 'right' : 'ahead';
      const turnText =
        turn == null
          ? `Head to ${section.name}`
          : Math.abs(turn) > 135
            ? 'Turn around'
            : { left: 'Turn left', right: 'Turn right', ahead: 'Go straight ahead' }[dir];
      let title = turnText;
      let track = '';
      let distance;
      let status;
      if (nav?.mode === 'gps') {
        // On track, or how far off the route (UR1, D22).
        if (nav.toStart) {
          title = turn == null ? `Head to the start` : turnText;
          track = `<p class="track start">${icon('pin')} Go to the start of the route</p>`;
        } else if (nav.onTrack) {
          track = `<p class="track ok">${icon('check')} On track</p>`;
        } else {
          title = turn == null ? 'Off the route' : `Off the route: ${turnText.toLowerCase()}`;
          track = `<p class="track off">${icon('warning')} ${formatMetres(nav.offRoute)} from the route</p>`;
        }
        distance = `${esc(section.name)} in ${formatMetres(nav.distance)}`;
        status =
          `GPS, accurate to ${formatMetres(nav.accuracy)}` +
          (nav.accuracy > 30 ? ' (weak: points are not ticked off until it improves)' : '') +
          (nav.compass ? '' : ' · no compass yet') +
          (nav.practice ? ' · practice route laid out around you' : '');
      } else if (nav?.mode === 'waiting') {
        title = section.instruction ?? `Head to ${section.name}`;
        distance = `Finding your position…`;
        status = 'Waiting for GPS. Use "Next point" if you are already past it.';
      } else {
        title = section.instruction ?? `Head to ${section.name}`;
        distance = `${esc(section.name)} in ${section.demoDistance} metres`;
        status = `Demo mode: ${nav?.error ?? 'no GPS'}. Use "Next point" as you pass each one.`;
      }
      body = `
        <section class="panel corner top-left guide-card">
          <div class="guide-icon">${icon(dir)}</div>
          <div>
            <h2>${esc(title)}</h2>
            ${recheck}
            ${track}
            <p class="distance">${distance}</p>
            <p class="muted">Look out for: ${esc(focus.subtitle.toLowerCase())}</p>
            <p class="nav-status">${esc(status)}</p>
          </div>
        </section>
        <div class="corner top-right small-note">Point ${ctx.sectionIndex + 1} of ${total}</div>
        ${pin}${corner}${options}`;
      break;
    }

    // 4.1 Select feature (UR3)
    case 'TARGETING':
      body = ctx.candidate
        ? worldPanel(
            ctx.candidate,
            `<h2>Select this?</h2>
             <div class="column">${button('CONFIRM', 'Yes, select this', 'primary')}${button('CANCEL', 'Try again')}</div>`,
            'narrow beside',
          )
        : `<section class="panel corner top-left"><h2>Look at the barrier or feature</h2>
             <p class="handheld-only">Put it inside the circle, then press the button.</p>
             <p class="cardboard-only">Put it inside the circle and hold still 2 seconds to select. A yellow highlight marks it.</p>
           </section>
           ${tray(button('BACK', 'Back to the route'))}`;
      break;

    // 4.2 Set category: beside the feature, suggestion highlighted and editable
    case 'CATEGORY':
      body = worldPanel(
        ctx.draft.pose,
        `<h2>What did you find?</h2>
         <ul class="options compact">${categoryOptions(focus, ctx.draft, 'barrier')}</ul>
         <p class="group-label">Accessible features</p>
         <ul class="options compact">${categoryOptions(focus, ctx.draft, 'feature')}</ul>
         ${
           ctx.draft.category
             ? ''
             : `<p class="muted">No suggestion here: look at a category and
                  <span class="handheld-only">press.</span><span class="cardboard-only">wait.</span></p>`
         }
         <footer>${button('BACK', 'Back')}</footer>`,
        'narrow beside',
      );
      break;

    // 4.3 Add details (optional): severity as conditions, never verdicts
    case 'DETAILS':
      body = worldPanel(
        anchor,
        `<h2>How much does it affect the path?</h2>
         <div class="column">
           ${SEVERITIES.map((s) => button(`SET_SEVERITY:${s.id}`, esc(s.label), ctx.draft.severity === s.id ? 'chosen' : '')).join('')}
           ${button('TOGGLE_UNSURE', `${ctx.draft.unsure ? '☑' : '☐'} Not sure`, ctx.draft.unsure ? 'chosen' : '')}
         </div>
         <p class="muted">Optional. You can skip this.</p>
         <footer>${button('BACK', 'Back')}${button('NEXT', 'Continue', 'primary')}</footer>`,
        'narrow',
      );
      break;

    // 4.5 Preview & correct (UR4)
    case 'PREVIEW': {
      const d = ctx.draft;
      const category = focus.categories.find((c) => c.id === d.category)?.label ?? '—';
      const severity = SEVERITIES.find((s) => s.id === d.severity)?.label ?? 'Not given';
      body = worldPanel(
        anchor,
        `<h2>Check your observation</h2>
         <dl class="preview">
           <dt>${kindWord(flow.kindOf(d.category))}</dt><dd>${esc(category)}</dd><dd>${button('EDIT:category', 'Change', 'small')}</dd>
           <dt>Details</dt><dd>${esc(severity)}${d.unsure ? ', not sure' : ''}</dd><dd>${button('EDIT:details', 'Change', 'small')}</dd>
           <dt>Location</dt><dd>${icon('pin')} The feature you selected, near ${esc(store.getSection(d.sectionId)?.name ?? section.name)}${d.position ? ' (GPS saved)' : ''}</dd><dd></dd>
           ${d.lightLevel != null ? `<dt>Light</dt><dd>${describeLight(d.lightLevel)}, ${Math.round(d.lightLevel * 100)}% (camera reading)</dd><dd></dd>` : ''}
           <dt>Photo</dt><dd class="muted">Added in a later version</dd><dd></dd>
         </dl>
         <footer>${button('CANCEL', 'Cancel')}${button('CONFIRM', 'Submit', 'record')}</footer>`,
      );
      break;
    }

    // 4.6 Submitted (TR4 review, TR7 offline)
    case 'SUBMITTED':
      body = worldPanel(
        anchor,
        `<div class="row">${icon('check')}<h2>${kindWord(ctx.lastObservation?.kind)} saved – awaiting review</h2></div>
         ${sentLine(sent, store.listObservations().at(-1)?.time ?? 0)}
         <footer>${button('NEXT', 'Back to the route', 'primary')}</footer>`,
        'narrow',
      );
      break;

    // 3.2 View past records (D25): is the earlier record still true?
    case 'PAST_RECORD': {
      const section = store.getSection(ctx.pastRecordSectionId);
      const record = section.pastRecord;
      const label = focus.categories.find((c) => c.id === record.category)?.label ?? record.category;
      const answers =
        record.kind === 'feature'
          ? button('STILL_WORKING', 'Still working', 'primary') + button('NOT_WORKING', 'Not working')
          : button('STILL_THERE', 'Still there', 'primary') + button('CLEARED', 'Cleared');
      // Opens straight ahead of where you are looking: in Cardboard that is
      // the pin you just looked at.
      body = worldPanel(
        anchor,
        `<p class="muted">${kindWord(record.kind)} reported ${esc(shortDate(record.date))} · review: ${esc(record.status)}</p>
         <h2>${esc(label)}</h2>
         <p>${esc(record.label)}</p>
         <h3>${record.kind === 'feature' ? 'Is it still working?' : 'Is it still there?'}</h3>
         <div class="column">${answers}${button('BACK', 'Back to the route')}</div>`,
        'narrow',
      );
      break;
    }

    // 5.1 Summary
    case 'SUMMARY':
      body = worldPanel(
        anchor,
        `<h2>Mission complete</h2>
         <ul class="stats">
           <li><strong>${ctx.passed.length}</strong> of ${mission.sectionIds.length} survey points passed</li>
           ${summaryCounts(store, ctx)}
         </ul>
         <p class="muted">Points you passed without reporting anything count as "checked, no barrier found". Each observation is checked by an independent reviewer before researchers use it to study access on campus.</p>
         ${sentLine(sent, store.lastMissionRun()?.finishedAt ?? 0)}
         <footer>${button('NEXT', 'Finish', 'primary')}</footer>`,
        'narrow',
      );
      break;
  }

  // TR6: recording paused while moving (full MOVING_LOCK screen comes in phase 5)
  const lock = flow.isLocked()
    ? `<div class="lock-banner">${icon('warning')} Recording paused while moving. Stop to continue.</div>`
    : '';

  // Light bar for Lighting missions, while walking and surveying.
  const light = ctx.focusId === 'lighting' && LIGHT_STATES.has(state) && !ctx.overlaysHidden ? lightMeter() : '';

  return body + light + lock + hintChips(flow, pastPin);
}

// D24: the category list in two groups, barriers first.
function categoryOptions(focus, draft, kind) {
  return focus.categories
    .filter((c) => (c.kind ?? 'barrier') === kind)
    .map((c) => {
      const chosen = c.id === draft.category ? 'chosen' : '';
      const tag = c.id === draft.suggestedCategory ? '<em class="tag">Suggested</em>' : '';
      return `<li><button class="option ${chosen}" data-command="SET_CATEGORY:${c.id}"><span>${esc(c.label)}</span>${tag}</button></li>`;
    })
    .join('');
}

// D25: the answers to an earlier record, as shown to the volunteer.
const RECHECK_ANSWERS = {
  'still-there': 'still there',
  cleared: 'cleared',
  'still-working': 'still working',
  'not-working': 'not working',
};

// 5.1 Summary counts (D24, D25): barriers, accessible features, earlier records checked.
function summaryCounts(store, ctx) {
  const mine = store.listObservations().filter((o) => ctx.observationIds.includes(o.id));
  const rechecks = mine.filter((o) => o.recheckOf).length;
  const features = mine.filter((o) => !o.recheckOf && o.kind === 'feature').length;
  const barriers = mine.length - rechecks - features;
  return `
    <li><strong>${barriers}</strong> ${barriers === 1 ? 'barrier' : 'barriers'} reported</li>
    <li><strong>${features}</strong> accessible ${features === 1 ? 'feature' : 'features'} recorded</li>
    ${rechecks ? `<li><strong>${rechecks}</strong> earlier ${rechecks === 1 ? 'record' : 'records'} checked</li>` : ''}`;
}

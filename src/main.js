// StreetSmart: wires everything together.
//
//   input (frame button, gaze)  ->  command bus  ->  flow state machine
//                                                        |
//                     HUD (panels)  <-  sync()  ->  world adapter (camera, markers, arrow)
//
// The phone stands in for the StreetSmart AR glasses: hold it at eye level,
// or put it in a Google Cardboard viewer (decisions D1, D2).

import './hud/hud.css';
import focuses from './data/focuses.json';
import sectionsData from './data/sections.json';
import { createBus } from './core/commands.js';
import { createFlow, frameActions } from './core/flow.js';
import { createStore } from './core/store.js';
import { createDisplay } from './display.js';
import { createCameraWorld } from './world/camera.js';
import { createHud } from './hud/hud.js';
import { createGaze } from './input/gaze.js';
import { createButtonInput } from './input/button.js';
import { createLocationInput } from './input/location.js';
import { createDwell } from './input/dwell.js';
import { initSetup } from './setup.js';
import { angleDiff } from './world/orientation.js';
import { practiceRoute, bearingDegrees, distanceMetres } from './core/geo.js';
import { applyRoute } from './core/route.js';
import { advanceAlongRoute, routeStatus, nearestPoint, findPastRecord } from './core/tracking.js';
import { createSync } from './sync.js';
import { startLiveView } from './live.js';
import { routeFromHash } from './core/routeLink.js';
import { HOSTED, BUILT_IN_ROUTE } from './config.js';

const storage = safeLocalStorage();
const LINK_ROUTE_KEY = 'streetsmart:route-from-link'; // a route from a link, kept on the phone (D23)

// Which route to follow (D15, D23): a route link just opened, the route
// planned on the research team's computer, a route link opened earlier,
// the route saved in the app, or the example route in sections.json.
const { route: plannedRoute, source: routeSource } = await loadPlannedRoute();
const appSections = applyRoute(sectionsData, plannedRoute);

const store = createStore({ focuses, sectionsData: appSections, storage });
const flow = createFlow(store);
const bus = createBus();

// D14: send recorded data to the research team's computer. `refreshHud` is
// set once a survey starts, so "Sent to the research team" appears straight away.
let refreshHud = () => {};
// D23: the online copy has no research computer, so it keeps everything on the phone.
const dataSync = createSync({ store, storage, enabled: !HOSTED, onStatus: () => refreshHud() });
dataSync.start();

// Development only: lets you inspect the app from the browser console
// (e.g. streetsmart.flow.state). Not included in the built app.
if (import.meta.env.DEV) window.streetsmart = { flow, store, bus, dataSync };

const appEl = document.getElementById('app');
const startScreen = document.getElementById('start-screen');
const frameButtonEl = document.getElementById('frame-button');

// Facilitator route setup (only with ?facilitator=1 in the address).
initSetup({ store, sectionsData: appSections });

// D17: remember the camera-sharing tick-box between visits (it starts unticked).
document.getElementById('share-camera').checked = readSetting('streetsmart:share-camera') === '1';

// Say on the start screen which route will be followed.
if (plannedRoute) {
  const from = {
    'new-link': 'just received from the route link',
    link: 'from a route link',
    computer: "from the research team's computer",
    'built-in': 'planned by the research team',
  }[routeSource];
  document.getElementById('route-note').textContent = `Route: "${plannedRoute.name}", ${plannedRoute.points.length} points, ${from}.`;
}

// D23: the online copy says plainly that nothing leaves the phone, and has no live view.
if (HOSTED) {
  document.getElementById('privacy-note').textContent =
    'When asked, allow the camera, motion sensors and location. Nothing leaves this phone: the camera picture, ' +
    'your position and your observations all stay on it. No names, photos or sound are recorded.';
  document.querySelector('.share-camera').hidden = true;
}

// HTA 1.1 "Put on glasses": the start screen asks how the phone is worn.
document.getElementById('start-handheld').addEventListener('click', () => begin('handheld'));
document.getElementById('start-cardboard').addEventListener('click', () => begin('cardboard'));

function begin(mode) {
  const eyes = createDisplay(appEl, mode);
  const world = createCameraWorld(eyes);
  const started = world.start(); // asks for camera + motion while we are still inside the tap

  startScreen.hidden = true;
  appEl.hidden = false;
  document.body.classList.add('running');
  keepScreenOn();
  if (mode === 'cardboard') document.documentElement.requestFullscreen?.().catch(() => {});

  const hud = createHud(eyes);
  const gaze = createGaze(eyes);
  world.onFrame(gaze.update);

  createButtonInput({
    bus,
    mode,
    frameButtonEl,
    getActions: () => frameActions(flow.state, flow.ctx),
    getGazeCommand: gaze.current,
    // With motion sensors the arrow keys are not needed for looking around,
    // so a clicker that sends arrow keys can use them.
    arrowsAreFree: () => world.capabilities.headTracking,
    onClickerKey: once((key) =>
      notice(
        key.includes('Volume')
          ? 'Remote connected: C = frame button, D = Back.'
          : 'Clicker connected: forward button = frame button, back button = Back.',
      ),
    ),
    onUnknownKey: (key) => {
      // Helps set up a clicker that sends unusual keys: say which key it was, once.
      if (IGNORED_KEYS.includes(key) || unknownKeysShown.has(key)) return;
      unknownKeysShown.add(key);
      notice(`The key "${key}" does nothing in StreetSmart. If it came from your clicker, tell Claude its name.`);
    },
  });

  // Look-and-wait (UR5, D12), in the Cardboard viewer only: in handheld mode
  // you can tap, and a menu under the centre of the screen should not choose itself.
  const dwell = mode === 'cardboard' ? createDwell({ dwellMs: 1500 }) : null;
  if (dwell) {
    world.onFrame(() => {
      let command = gaze.current(); // a button under the gaze dot
      // D25: an earlier record's pin is a feature, so it waits as long as selecting one (2 s).
      let options = command?.startsWith('OPEN_PAST') ? { ms: 2000 } : {};
      if (!command && flow.state === 'TARGETING' && !flow.ctx.candidate) {
        // Choosing a feature: hold the barrier in the circle and keep still.
        command = 'SELECT';
        options = { pose: world.getHeadPose(), ms: 2000 };
      }
      const { fire, progress } = dwell.update(command, performance.now(), options);
      for (const eye of eyes) {
        eye.ring.hidden = progress === 0;
        eye.ring.style.setProperty('--progress', progress);
      }
      if (fire) bus.send(fire);
    });
  }

  // D16: copy of the screen for the live-view page on the research computer.
  // D17: plus a small camera picture, only if ticked on the start screen.
  // (Not in the online copy: there is no research computer to watch from.)
  const shareCamera = !HOSTED && document.getElementById('share-camera').checked;
  if (!HOSTED) saveSetting('streetsmart:share-camera', shareCamera ? '1' : '0');
  if (shareCamera) {
    for (const eye of eyes) eye.el.insertAdjacentHTML('beforeend', '<div class="live-badge">Camera shared</div>');
  }
  // GPS (UR1, TR2): where the volunteer is, to move them along the route.
  const location = createLocationInput();
  location.start();

  if (!HOSTED) startLiveView({
    eyes,
    mode,
    deviceId: dataSync.status().deviceId,
    getState: () => flow.state,
    getDiagnostics: () => diagnostics(),
    shareCamera,
  });

  // Every command goes to the flow. "Select" also needs what only the world
  // and the GPS know: the direction under the crosshair, the light level, and
  // where the volunteer is standing.
  bus.subscribe((command) => {
    if (['STILL_THERE', 'CLEARED', 'STILL_WORKING', 'NOT_WORKING'].includes(command.type)) {
      // D25: where the volunteer stood when checking the earlier record (TR2).
      const fix = location.fix();
      command = { ...command, payload: { position: fix ? { lat: fix.lat, lng: fix.lng, accuracy: Math.round(fix.accuracy) } : null } };
    }
    if (command.type === 'SELECT') {
      const fix = location.fix();
      const points = routePoints();
      const near = fix && points ? nearestPoint(points, fix) : -1;
      command = {
        ...command,
        payload: {
          hit: world.getTargetHit(),
          light: roundTo(world.getLightLevel(), 2),
          position: fix ? { lat: fix.lat, lng: fix.lng, accuracy: Math.round(fix.accuracy) } : null,
          nearPointId: near >= 0 ? flow.mission().sectionIds[near] : null, // TR2: filed under the nearest point
        },
      };
    }
    flow.send(command);
  });

  // Keep the HUD and the world in step with the flow.
  let lastState = null;
  let lastPoint = null; // demo arrow: which route point it was set up for
  let menuAnchor = { yaw: 0, pitch: 0 };
  let demoArrow = null;

  // Practice route (D10): if the sections have no saved GPS positions, lay
  // them out around where the volunteer starts, so real GPS guidance works
  // anywhere. Positions saved with the route setup screen always win.
  let practice = null; // { missionId, positions: { sectionId: { lat, lng } } }
  let practiceWaitSince = null;

  function ensurePracticeRoute() {
    const mission = flow.mission();
    if (flow.state === 'MISSION_MAP') practice = null; // new mission, new layout
    if (!mission || practice?.missionId === mission.id) return;
    const unsaved = mission.sectionIds.map((id) => store.getSection(id)).filter((s) => !s.position);
    const fix = location.fix();
    if (!unsaved.length || !fix) return;
    // Wait up to 3 seconds for the compass, so "ahead" really means ahead.
    const heading = world.getCompassHeading();
    practiceWaitSince ??= Date.now();
    if (heading == null && world.capabilities.headTracking && Date.now() - practiceWaitSince < 3000) return;
    practice = { missionId: mission.id, positions: practiceRoute(fix, heading ?? 0, unsaved) };
    practiceWaitSince = null;
  }

  // The route's points as GPS positions, in order, or null if any point has
  // no position (then guidance uses demo mode). Planned or saved positions
  // win; otherwise the practice layout around the volunteer (D10).
  function routePoints() {
    const mission = flow.mission();
    if (!mission) return null;
    const points = mission.sectionIds.map((id) => store.getSection(id)?.position ?? practice?.positions[id] ?? null);
    return points.every(Boolean) ? points : null;
  }
  // D25: the earlier record near the volunteer, shown as a pin on the
  // feature: { section, record, pose } or null. The pin's direction is worked
  // out when it first appears and when the GPS moves, so it doesn't wobble.
  let pastPin = null;
  function updatePastPin() {
    const mission = flow.mission();
    if (!mission || !['GUIDANCE', 'PAST_RECORD'].includes(flow.state)) return (pastPin = null);
    if (flow.state === 'PAST_RECORD') return; // keep the open pin where it is
    const fix = location.fix();
    const section = findPastRecord({
      sections: mission.sectionIds.map((id) => store.getSection(id)),
      points: routePoints(),
      nextIndex: Math.min(flow.ctx.sectionIndex, mission.sectionIds.length - 1),
      fix,
      categories: flow.focus().categories,
      answered: flow.ctx.answeredPast,
    });
    if (!section) return (pastPin = null);
    const record = section.pastRecord;
    // Which way the feature is: towards the point when it is more than 8 m
    // away, otherwise the record's own compass direction. Without a compass,
    // a little to the right of where you are looking when the pin appears.
    const point = routePoints()?.[mission.sectionIds.indexOf(section.id)];
    const compassBearing = fix && point && distanceMetres(fix, point) > 8 ? bearingDegrees(fix, point) : record.bearing ?? 0;
    const yaw = world.compassToYaw(compassBearing);
    const keepYaw = pastPin?.section.id === section.id && yaw == null;
    pastPin = {
      section,
      record,
      pose: { yaw: keepYaw ? pastPin.pose.yaw : yaw ?? world.getHeadPose().yaw + 20, pitch: -8 },
    };
  }

  const usingPractice = () => Boolean(practice && flow.mission()?.sectionIds.some((id) => !store.getSection(id)?.position));

  // UR1 / D22: move along the route as the volunteer walks past points.
  function trackRoute() {
    if (!flow.mission() || flow.ctx.routeDone) return;
    const points = routePoints();
    if (!points) return;
    const next = advanceAlongRoute(points, flow.ctx.sectionIndex, location.fix());
    if (next > flow.ctx.sectionIndex) bus.send(`PASSED:${next}`);
  }

  // How guidance works right now:
  //   'gps'     - real distance and direction from the GPS (and compass)
  //   'waiting' - no GPS fix yet
  //   'demo'    - the GPS is off or not allowed: demo mode, press "Next point"
  //   'done'    - every point on the route has been passed
  function navigation() {
    if (flow.state !== 'GUIDANCE' || !flow.mission()) return null;
    if (flow.ctx.routeDone) return { mode: 'done' };
    const points = routePoints();
    const status = points ? routeStatus(points, flow.ctx.sectionIndex, location.fix()) : null;
    if (!status) return location.error() ? { mode: 'demo', error: location.error() } : { mode: 'waiting' };
    // How far to turn: + = right, - = left (null without a compass).
    const heading = world.getCompassHeading();
    const turn = heading == null ? null : angleDiff(status.bearing, heading);
    return { mode: 'gps', practice: usingPractice(), ...status, turn, compass: world.capabilities.compass };
  }

  // For the live view on the research computer: what the GPS and compass
  // say, to find out why guidance goes wrong on a walk. No position is sent.
  function diagnostics() {
    const fix = location.fix();
    const nav = flow.state === 'GUIDANCE' ? navigation() : null;
    const mission = flow.mission();
    return {
      gpsAccuracy: fix ? Math.round(fix.accuracy) : null,
      gpsAgeSeconds: fix ? Math.round((Date.now() - fix.time) / 1000) : null,
      gpsError: location.error(),
      ...world.compassInfo(),
      point: mission ? `${Math.min(flow.ctx.sectionIndex + 1, mission.sectionIds.length)} of ${mission.sectionIds.length}` : null,
      distance: nav?.distance != null ? Math.round(nav.distance) : null,
      bearing: nav?.bearing != null ? Math.round(nav.bearing) : null,
      turn: nav?.turn != null ? Math.round(nav.turn) : null,
      offRoute: nav?.offRoute != null ? Math.round(nav.offRoute) : null,
    };
  }

  // GPS status for the map screen, so a permission problem is visible.
  function gpsStatus() {
    const fix = location.fix();
    if (fix) return { accuracy: fix.accuracy };
    return { error: location.error() };
  }

  function sync() {
    const { state, ctx } = flow;
    if (state !== lastState) {
      // A menu opens straight ahead of where you are looking, then stays there.
      menuAnchor = world.getHeadPose();
      // New screen: look away before look-and-wait can choose anything on it.
      dwell?.reset();
      lastState = state;
    }
    // Demo mode (no GPS): the next point is placed relative to the way you
    // face when you start heading for it ("Turn left" = 60 degrees to the left).
    if (state === 'GUIDANCE' && ctx.sectionIndex !== lastPoint) {
      demoArrow = { yaw: world.getHeadPose().yaw + flow.currentSection().demoBearing, pitch: 0 };
      lastPoint = ctx.sectionIndex;
    }
    if (state === 'MISSION_MAP') lastPoint = null;

    ensurePracticeRoute();
    updatePastPin();

    hud.render(flow, store, menuAnchor, navigation(), gpsStatus(), dataSync.status(), pastPin);

    // UR3 the feature being recorded (yellow outline).
    const featurePose = ctx.candidate ?? ctx.draft?.pose;
    if (featurePose) world.placeMarker('current', featurePose, 'selecting');
    else world.removeMarker('current');

    // Pins for what you recorded since the last route point (they are
    // directions from where you stood, so older ones would point the wrong way).
    // D25: answers to an earlier record have no pose (nothing was selected), so no pin.
    const here = ['GUIDANCE', 'SUBMITTED', 'TARGETING'].includes(state)
      ? store.listObservations().filter((o) => o.pose && ctx.observationIds.includes(o.id) && o.routeIndex === ctx.sectionIndex)
      : [];
    world.showPins(here);
  }

  flow.subscribe(sync);
  refreshHud = () => ['SUBMITTED', 'SUMMARY'].includes(flow.state) && sync();
  let gpsErrorShown = false;
  location.onUpdate(() => {
    // D22: walked past a route point? (This also updates the screen.)
    trackRoute();
    // New distance on the guidance card, new GPS status on the map.
    if (flow.state === 'GUIDANCE' || flow.state === 'MISSION_MAP') sync();
    if (location.error() && !gpsErrorShown) {
      gpsErrorShown = true;
      notice(`${location.error()}. Guidance will use demo mode.`);
    }
  });
  sync();

  // Every frame: point the guidance arrow, and update the light bar.
  world.onFrame(() => {
    // UR1 guidance arrow; UR2 it can be hidden.
    if (flow.state === 'GUIDANCE' && !flow.ctx.overlaysHidden) {
      const nav = navigation();
      const gpsYaw = nav?.mode === 'gps' ? world.compassToYaw(nav.bearing) : null;
      if (gpsYaw != null) world.showArrow({ yaw: gpsYaw, pitch: 0 });
      else if (nav?.mode === 'demo') world.showArrow(demoArrow);
      else world.hideArrow(); // waiting for GPS or compass, or the route is done: no arrow rather than a wrong one
    } else {
      world.hideArrow();
    }
    hud.updateLight(world.getLightLevel());
  });

  started.then((status) => {
    if (!status.camera) notice('Camera not available, so a plain background is shown. On the iPhone, open the https:// address and allow the camera.');
    else if (!status.motion) notice('Motion sensors are off: allow "Motion & Orientation" to look around.');
    else if (status.lens === 'ultra-wide') notice('Using the wide (0.5×) camera.');
    else notice('Using the normal camera: no wide (0.5×) camera was found on this phone.');
  });
}

// ---- small helpers ----------------------------------------------------------------

const roundTo = (n, dp) => (n == null ? null : Math.round(n * 10 ** dp) / 10 ** dp);

// The route to follow, and where it came from (D15, D23). Returns
// { route, source } with source 'new-link', 'computer', 'link' or 'built-in',
// or { route: null } to use the example route in sections.json.
async function loadPlannedRoute() {
  // 1. A route link just opened (".../#route=..."): keep it on the phone.
  const fromLink = routeFromHash(location.hash);
  if (fromLink) {
    saveSetting(LINK_ROUTE_KEY, JSON.stringify(fromLink));
    history.replaceState(null, '', location.pathname + location.search); // tidy the address
    return { route: fromLink, source: 'new-link' };
  }
  // 2. The route planned on the research team's computer (not in the online copy).
  if (!HOSTED) {
    try {
      const response = await fetch('api/route', { cache: 'no-store' });
      const route = response.ok ? await response.json() : null;
      if (route?.points?.length) return { route, source: 'computer' };
    } catch {
      /* offline, or not served by our development server */
    }
  }
  // 3. A route link opened earlier on this phone.
  try {
    const saved = JSON.parse(readSetting(LINK_ROUTE_KEY));
    if (saved?.points?.length) return { route: saved, source: 'link' };
  } catch {
    /* none saved */
  }
  // 4. The route saved in the app (data/route.json when it was built).
  if (BUILT_IN_ROUTE) return { route: BUILT_IN_ROUTE, source: 'built-in' };
  return { route: null, source: null };
}

// Small settings kept on the phone (storage can be missing, e.g. private browsing).
function readSetting(key) {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function saveSetting(key, value) {
  try {
    storage?.setItem(key, value);
  } catch {
    /* keep it for this visit only */
  }
}

// Runs fn the first time only.
function once(fn) {
  let done = false;
  return (...args) => {
    if (done) return;
    done = true;
    fn(...args);
  };
}

// Keys that never come from a clicker (modifiers, and the arrows used for
// looking around on the desktop): no "does nothing" notice for these.
const IGNORED_KEYS = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
const unknownKeysShown = new Set();

function notice(text) {
  const el = document.getElementById('notice');
  el.textContent = text;
  el.hidden = false;
  setTimeout(() => (el.hidden = true), 7000);
}

// Stop the screen going dark during a survey (supported on iOS 16.4+).
function keepScreenOn() {
  navigator.wakeLock?.request('screen').catch(() => {});
}

// localStorage can throw (e.g. some private browsing modes): fall back to memory only.
function safeLocalStorage() {
  try {
    localStorage.setItem('streetsmart:test', '1');
    localStorage.removeItem('streetsmart:test');
    return localStorage;
  } catch {
    return null;
  }
}

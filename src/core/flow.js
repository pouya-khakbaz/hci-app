// The flow state machine: which screen (state) the volunteer is on, and how
// each command moves them to the next one. It follows the hierarchical task
// analysis in CLAUDE.md Section 6 and the state table in Section 7.
//
// Pure JavaScript: no DOM, no Three.js. The HUD reads `state` and `ctx` to
// draw the screen; tests in tests/flow.test.js drive it with commands.
//
// The core path (changed 5 Dec, decision D22):
//   MISSION_MAP -> CHOOSE_FOCUS -> CHOOSE_MISSION -> GUIDANCE (walk the route)
//   GUIDANCE -> TARGETING -> CATEGORY -> DETAILS -> PREVIEW -> SUBMITTED -> GUIDANCE
//   GUIDANCE (end of the route, or "End mission") -> SUMMARY
// The survey points are checkpoints that keep the volunteer on the route: the
// GPS sends PASSED as they walk past them. There is no stop at each point
// (the old ARRIVAL and SURVEY screens); a barrier can be reported anywhere.
//   GUIDANCE -> PAST_RECORD (look at an earlier record's pin) -> GUIDANCE  (D25)
// Still to come (phase 5): GUIDE, PHOTO, REVIEW_STATUS, MOVING_LOCK screen.

import { LIGHT_BANDS } from './light.js';

// States where the volunteer is entering data. TR6: these are locked while walking.
export const RECORDING_STATES = new Set(['TARGETING', 'CATEGORY', 'DETAILS', 'PREVIEW', 'PAST_RECORD']);
// States during a mission, where the GPS can move the volunteer along the route.
const MISSION_STATES = new Set(['GUIDANCE', ...RECORDING_STATES, 'SUBMITTED']);

export function createFlow(store) {
  let state = 'MISSION_MAP';
  let ctx = freshContext();
  const listeners = new Set();

  function freshContext(moving = false) {
    return {
      focusId: null,
      missionId: null,
      sectionIndex: 0, // the next route point to pass (= number of points done)
      routeDone: false, // every route point passed: time to finish
      overlaysHidden: false, // UR2
      moving, // TR6, set by the motion input
      candidate: null, // TARGETING: point picked, waiting for "Select this?"
      candidateExtras: null, // light reading and GPS position taken at the same moment
      draft: null, // the observation being recorded
      editingFromPreview: false, // came back from PREVIEW to correct something
      lastObservation: null,
      passed: [], // route point ids walked past (GPS), or moved on from with "Next point"
      observationIds: [], // observations made in this mission
      pastRecordSectionId: null, // PAST_RECORD: the route point whose earlier record is open (D25)
      answeredPast: [], // route point ids whose earlier record was checked in this mission
      lastRecheck: null, // the last answer, shown on the guidance card until the next point
    };
  }

  // ---- helpers -------------------------------------------------------------
  const mission = () => store.getMission(ctx.missionId);
  // The next point on the route (or the last one, once the route is done).
  const currentSection = () => {
    const ids = mission()?.sectionIds ?? [];
    return store.getSection(ids[Math.min(ctx.sectionIndex, ids.length - 1)]);
  };
  const routeDone = () => ctx.routeDone;
  const focus = () => store.getFocus(ctx.focusId);
  // D24: is a category a barrier or an accessible feature?
  const kindOf = (categoryId) => focus()?.categories.find((c) => c.id === categoryId)?.kind ?? 'barrier';
  const go = (next) => {
    state = next;
  };

  function startMission(missionId) {
    if (!store.getMission(missionId)) return false;
    ctx.missionId = missionId;
    ctx.sectionIndex = 0;
    go('GUIDANCE'); // GUIDE (1.5) is added in phase 5
  }

  // UR1 / UR6: the volunteer walked past route points up to (not including)
  // index `to`. Passing a point without reporting anything there means
  // "checked, no barrier found", so each one counts as covered for the researchers.
  function passPoints(to) {
    const ids = mission().sectionIds;
    const target = Math.min(Number(to), ids.length);
    if (!(target > ctx.sectionIndex)) return false; // only ever forwards
    for (let i = ctx.sectionIndex; i < target; i++) {
      ctx.passed.push(ids[i]);
      store.markSectionChecked(ids[i]);
    }
    ctx.lastRecheck = null;
    ctx.sectionIndex = target;
    ctx.routeDone = target >= ids.length;
  }

  // 5.1 Mission finished: keep a record for the research team (D14).
  function finishMission() {
    store.recordMissionRun?.({
      missionId: ctx.missionId,
      focusId: ctx.focusId,
      passed: [...ctx.passed],
      pointsInRoute: mission().sectionIds.length,
      observationIds: [...ctx.observationIds],
    });
    go('SUMMARY');
  }

  // D25: save the answer as a new observation linked to the earlier record.
  function answerPast(answer, kind, payload) {
    const sectionId = ctx.pastRecordSectionId;
    const record = store.getSection(sectionId)?.pastRecord;
    if (!record || record.kind !== kind) return false; // e.g. "Cleared" for a lift
    const obs = store.addObservation({
      sectionId,
      routeIndex: ctx.sectionIndex,
      focusId: ctx.focusId,
      kind: record.kind,
      category: record.category,
      recheckOf: record.id, // TR3: linked to the earlier record
      answer,
      position: payload?.position ?? null, // TR2
    });
    ctx.observationIds.push(obs.id);
    ctx.answeredPast.push(sectionId);
    ctx.lastRecheck = { sectionId, answer };
    closePast();
  }

  function closePast() {
    ctx.pastRecordSectionId = null;
    go('GUIDANCE'); // back to the route
  }

  function discardDraft() {
    ctx.draft = null;
    ctx.candidate = null;
    ctx.editingFromPreview = false;
    go('GUIDANCE'); // back to the route
  }

  // ---- what each command does in each state ---------------------------------
  // Returning `false` means "command not accepted here".
  const handlers = {
    MISSION_MAP: {
      NEXT: () => go('CHOOSE_FOCUS'),
    },
    CHOOSE_FOCUS: {
      SET_FOCUS: (arg) => {
        if (!store.getFocus(arg)) return false;
        ctx.focusId = arg;
        go('CHOOSE_MISSION');
      },
      BACK: () => go('MISSION_MAP'),
    },
    CHOOSE_MISSION: {
      SET_MISSION: (arg) => startMission(arg),
      NEXT: () => startMission(store.missionsFor(ctx.focusId)[0]?.id),
      BACK: () => go('CHOOSE_FOCUS'),
    },
    GUIDANCE: {
      // UR3-UR5: report a barrier wherever you are (D22).
      REPORT: () => {
        ctx.candidate = null;
        go('TARGETING');
      },
      // "Next point": move on by hand (no GPS indoors, or a point you can't reach).
      NEXT: () => (routeDone() ? false : passPoints(ctx.sectionIndex + 1)),
      FINISH: () => finishMission(),
      // D25 / HTA 3.2: look at the pin of an earlier record near you.
      // arg = the route point id; main.js only shows pins that can be opened.
      OPEN_PAST: (arg) => {
        const record = store.getSection(arg)?.pastRecord;
        if (!record || ctx.answeredPast.includes(arg)) return false;
        ctx.pastRecordSectionId = arg;
        go('PAST_RECORD');
      },
    },
    // D25: is the earlier record still true? A barrier is "still there" or
    // "cleared"; an accessible feature is "still working" or "not working".
    // payload = { position } from the GPS (TR2).
    PAST_RECORD: {
      STILL_THERE: (arg, payload) => answerPast('still-there', 'barrier', payload),
      CLEARED: (arg, payload) => answerPast('cleared', 'barrier', payload),
      STILL_WORKING: (arg, payload) => answerPast('still-working', 'feature', payload),
      NOT_WORKING: (arg, payload) => answerPast('not-working', 'feature', payload),
      BACK: () => closePast(),
      CANCEL: () => closePast(),
    },
    TARGETING: {
      // UR3: select the exact feature in place...
      // payload = { hit, light, position, nearPointId } from the world adapter and GPS.
      SELECT: (arg, payload) => {
        if (!payload?.hit) return false;
        ctx.candidate = payload.hit;
        ctx.candidateExtras = {
          light: payload.light ?? null,
          position: payload.position ?? null,
          nearPointId: payload.nearPointId ?? null,
        };
      },
      // ...and confirm before recording.
      CONFIRM: () => {
        if (!ctx.candidate) return false;
        // TR2: file the observation under the route point nearest to where the
        // volunteer stands (from the GPS), or the next point without GPS.
        const { light, position, nearPointId } = ctx.candidateExtras ?? {};
        const section = (nearPointId && store.getSection(nearPointId)) || currentSection();
        const isLighting = ctx.focusId === 'lighting';
        let suggested = section.suggested?.[ctx.focusId] ?? null;
        // Lighting: if the section has no suggestion, a dark camera reading suggests "Dark spot".
        if (!suggested && isLighting && light != null && light < LIGHT_BANDS.dark) suggested = 'dark-spot';
        ctx.draft = {
          sectionId: section.id,
          routeIndex: ctx.sectionIndex, // how far along the route it was made
          focusId: ctx.focusId,
          pose: ctx.candidate, // TR2: which way the feature is
          position, // TR2: where the volunteer stood (GPS), or null
          lightLevel: isLighting ? light : null, // TR3: measured with the observation
          suggestedCategory: suggested,
          category: suggested, // system suggestion, always editable (4.2)
          severity: null,
          unsure: false,
        };
        ctx.candidate = null;
        go('CATEGORY');
      },
      CANCEL: () => {
        if (ctx.candidate) ctx.candidate = null; // "Try again"
        else go('GUIDANCE');
      },
      BACK: () => {
        ctx.candidate = null;
        go('GUIDANCE');
      },
    },
    CATEGORY: {
      // UR4: choosing a category moves straight on (one press).
      SET_CATEGORY: (arg) => {
        if (!focus().categories.some((c) => c.id === arg)) return false;
        ctx.draft.category = arg;
        go(ctx.editingFromPreview ? 'PREVIEW' : 'DETAILS');
      },
      // Accept the highlighted (suggested) category.
      NEXT: () => {
        if (!ctx.draft.category) return false;
        go(ctx.editingFromPreview ? 'PREVIEW' : 'DETAILS');
      },
      BACK: () => {
        if (ctx.editingFromPreview) return go('PREVIEW');
        ctx.candidate = ctx.draft.pose;
        ctx.draft = null;
        go('TARGETING');
      },
      CANCEL: () => discardDraft(),
    },
    DETAILS: {
      // 4.3 is optional: NEXT works without a severity.
      SET_SEVERITY: (arg) => {
        ctx.draft.severity = ctx.draft.severity === arg ? null : arg;
      },
      TOGGLE_UNSURE: () => {
        ctx.draft.unsure = !ctx.draft.unsure;
      },
      NEXT: () => go('PREVIEW'),
      BACK: () => go(ctx.editingFromPreview ? 'PREVIEW' : 'CATEGORY'),
      CANCEL: () => discardDraft(),
    },
    PREVIEW: {
      // 4.6 submit. D24: saved as a barrier or an accessible feature (TR3).
      CONFIRM: () => {
        const obs = store.addObservation({ ...ctx.draft, kind: kindOf(ctx.draft.category) });
        ctx.observationIds.push(obs.id);
        ctx.lastObservation = obs;
        ctx.draft = null;
        ctx.editingFromPreview = false;
        go('SUBMITTED');
      },
      // 4.5 correct: back to 4.2 (or straight to the details).
      BACK: () => {
        ctx.editingFromPreview = true;
        go('CATEGORY');
      },
      EDIT: (arg) => {
        if (arg !== 'category' && arg !== 'details') return false;
        ctx.editingFromPreview = true;
        go(arg === 'category' ? 'CATEGORY' : 'DETAILS');
      },
      CANCEL: () => discardDraft(),
    },
    SUBMITTED: {
      NEXT: () => go('GUIDANCE'), // back to the route
    },
    SUMMARY: {
      NEXT: () => {
        ctx = freshContext(ctx.moving);
        go('MISSION_MAP');
      },
    },
  };

  // ---- the one public way to change the flow --------------------------------
  // command = { type, arg, payload } (from the command bus)
  function send({ type, arg = null, payload = null }) {
    // Commands that work in every state.
    if (type === 'MOVING' || type === 'STOPPED') {
      ctx.moving = type === 'MOVING';
      notify();
      return true;
    }
    if (type === 'TOGGLE_OVERLAYS') {
      ctx.overlaysHidden = !ctx.overlaysHidden; // UR2 / HTA 2.2
      notify();
      return true;
    }

    // UR1: the GPS input sends PASSED:<index of the next point> as the
    // volunteer walks past points. This also counts while they are recording
    // a barrier; they see it when they return to the route.
    if (type === 'PASSED' && MISSION_STATES.has(state)) {
      if (passPoints(arg) === false) return false;
      notify();
      return true;
    }

    // TR6 guard: no data entry while walking. Only "Cancel" still works.
    if (ctx.moving && (RECORDING_STATES.has(state) || (state === 'GUIDANCE' && (type === 'REPORT' || type === 'OPEN_PAST')))) {
      if (type !== 'CANCEL' || state === 'GUIDANCE') return false;
    }

    const handler = handlers[state]?.[type];
    if (!handler) return false;
    const result = handler(arg, payload);
    if (result === false) return false;
    notify();
    return true;
  }

  function notify() {
    for (const fn of listeners) fn(state, ctx);
  }

  return {
    send,
    get state() {
      return state;
    },
    get ctx() {
      return ctx;
    },
    // Read-only helpers for the HUD
    mission,
    currentSection,
    focus,
    kindOf,
    routeDone,
    isLocked: () => ctx.moving && RECORDING_STATES.has(state),
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

// What the frame button does on each screen (D6): a short press and a hold.
// Used by the button input and by the HUD's hint chips, so they always agree.
// `null` means "nothing" (for a press: choose the option you are looking at).
export function frameActions(state, ctx) {
  switch (state) {
    case 'MISSION_MAP':
      return { press: 'NEXT', pressLabel: 'Start a mission', hold: null };
    case 'CHOOSE_FOCUS':
      return { press: null, pressLabel: 'Choose the option you look at', hold: 'BACK', holdLabel: 'Back' };
    case 'CHOOSE_MISSION':
      return { press: 'NEXT', pressLabel: 'Start this mission', hold: 'BACK', holdLabel: 'Back' };
    case 'GUIDANCE':
      // D22: the main action while walking is reporting a barrier.
      // At the end of the route it is finishing the mission.
      if (ctx.routeDone) return { press: 'FINISH', pressLabel: 'Finish mission', hold: 'REPORT', holdLabel: 'Report survey' };
      return {
        press: 'REPORT',
        pressLabel: 'Report survey', // D29: covers barriers and accessible features
        hold: 'TOGGLE_OVERLAYS',
        holdLabel: ctx.overlaysHidden ? 'Show guidance' : 'Hide guidance',
      };
    case 'TARGETING':
      return ctx.candidate
        ? { press: 'CONFIRM', pressLabel: 'Yes, select this', hold: 'CANCEL', holdLabel: 'Try again' }
        : { press: 'SELECT', pressLabel: 'Select what is in the circle', hold: 'BACK', holdLabel: 'Back' };
    case 'CATEGORY':
      return { press: 'NEXT', pressLabel: 'Use the highlighted category', hold: 'BACK', holdLabel: 'Back' };
    case 'DETAILS':
      return { press: 'NEXT', pressLabel: 'Continue', hold: 'BACK', holdLabel: 'Back' };
    case 'PREVIEW':
      return { press: 'CONFIRM', pressLabel: 'Submit', hold: 'BACK', holdLabel: 'Change category' };
    case 'SUBMITTED':
      return { press: 'NEXT', pressLabel: 'Back to the route', hold: null };
    case 'SUMMARY':
      return { press: 'NEXT', pressLabel: 'Finish', hold: null };
    case 'PAST_RECORD':
      return { press: null, pressLabel: 'Choose the answer you look at', hold: 'BACK', holdLabel: 'Back to the route' };
    default:
      return { press: null, hold: null };
  }
}

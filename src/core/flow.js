// The flow state machine: which screen (state) the volunteer is on, and how
// each command moves them to the next one. It follows the hierarchical task
// analysis in CLAUDE.md Section 6 and the state table in Section 7.
//
// Pure JavaScript: no DOM, no Three.js. The HUD reads `state` and `ctx` to
// draw the screen; tests in tests/flow.test.js drive it with commands.
//
// Built so far (phase 2): the core path
//   MISSION_MAP -> CHOOSE_FOCUS -> CHOOSE_MISSION -> GUIDANCE -> ARRIVAL ->
//   SURVEY -> TARGETING -> CATEGORY -> DETAILS -> PREVIEW -> SUBMITTED -> SUMMARY
// Still to come (phase 5): GUIDE, MARK_CLEAR, PHOTO, REVIEW_STATUS, MOVING_LOCK screen.

import { LIGHT_BANDS } from './light.js';

// States where the volunteer is entering data. TR6: these are locked while walking.
export const RECORDING_STATES = new Set(['TARGETING', 'CATEGORY', 'DETAILS', 'PREVIEW']);

export function createFlow(store) {
  let state = 'MISSION_MAP';
  let ctx = freshContext();
  const listeners = new Set();

  function freshContext(moving = false) {
    return {
      focusId: null,
      missionId: null,
      sectionIndex: 0,
      overlaysHidden: false, // UR2
      moving, // TR6, set by the motion input
      candidate: null, // TARGETING: point picked, waiting for "Select this?"
      candidateExtras: null, // light reading and GPS position taken at the same moment
      draft: null, // the observation being recorded
      editingFromPreview: false, // came back from PREVIEW to correct something
      lastObservation: null,
      surveyed: [], // section ids surveyed in this mission
      skipped: [], // section ids skipped
      observationIds: [], // observations made in this mission
    };
  }

  // ---- helpers -------------------------------------------------------------
  const mission = () => store.getMission(ctx.missionId);
  const currentSection = () => store.getSection(mission()?.sectionIds[ctx.sectionIndex]);
  const focus = () => store.getFocus(ctx.focusId);
  const go = (next) => {
    state = next;
  };

  function startMission(missionId) {
    if (!store.getMission(missionId)) return false;
    ctx.missionId = missionId;
    ctx.sectionIndex = 0;
    go('GUIDANCE'); // GUIDE (1.5) is added in phase 5
  }

  // Leave the current section and go to the next one (or the summary).
  function leaveSection() {
    const section = currentSection();
    const recordedHere = store
      .listObservations()
      .some((o) => ctx.observationIds.includes(o.id) && o.sectionId === section.id);
    if (recordedHere) {
      store.markSectionChecked(section.id); // coverage for researchers (UR6 / TR1)
      ctx.surveyed.push(section.id);
    } else {
      ctx.skipped.push(section.id);
    }
    ctx.sectionIndex += 1;
    if (ctx.sectionIndex >= mission().sectionIds.length) {
      // 5.1 Mission finished: keep a record for the research team (D14).
      store.recordMissionRun?.({
        missionId: ctx.missionId,
        focusId: ctx.focusId,
        surveyed: [...ctx.surveyed],
        skipped: [...ctx.skipped],
        observationIds: [...ctx.observationIds],
      });
      go('SUMMARY');
    } else {
      go('GUIDANCE');
    }
  }

  function discardDraft() {
    ctx.draft = null;
    ctx.candidate = null;
    ctx.editingFromPreview = false;
    go('SURVEY');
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
      // UR1. The GPS sends ARRIVED near the section; "I'm here" (NEXT) is
      // the fallback when there is no GPS position (indoors, demo mode).
      ARRIVED: () => go('ARRIVAL'),
      NEXT: () => go('ARRIVAL'),
      SKIP: () => leaveSection(),
    },
    ARRIVAL: {
      NEXT: () => go('SURVEY'),
      SKIP: () => leaveSection(),
    },
    SURVEY: {
      // Report barrier control on the main survey view (feedback round 1).
      REPORT: () => {
        ctx.candidate = null;
        go('TARGETING');
      },
      NEXT: () => leaveSection(),
      SKIP: () => leaveSection(),
    },
    TARGETING: {
      // UR3: select the exact feature in place...
      // payload = { hit, light, position } from the world adapter and GPS.
      SELECT: (arg, payload) => {
        if (!payload?.hit) return false;
        ctx.candidate = payload.hit;
        ctx.candidateExtras = { light: payload.light ?? null, position: payload.position ?? null };
      },
      // ...and confirm before recording.
      CONFIRM: () => {
        if (!ctx.candidate) return false;
        const section = currentSection();
        const { light, position } = ctx.candidateExtras ?? {};
        const isLighting = ctx.focusId === 'lighting';
        let suggested = section.suggested?.[ctx.focusId] ?? null;
        // Lighting: if the section has no suggestion, a dark camera reading suggests "Dark spot".
        if (!suggested && isLighting && light != null && light < LIGHT_BANDS.dark) suggested = 'dark-spot';
        ctx.draft = {
          sectionId: section.id,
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
        else go('SURVEY');
      },
      BACK: () => {
        ctx.candidate = null;
        go('SURVEY');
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
      // 4.6 submit
      CONFIRM: () => {
        const obs = store.addObservation({ ...ctx.draft });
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
      NEXT: () => go('SURVEY'), // more barriers here, or move on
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

    // TR6 guard: no data entry while walking. Only "Cancel" still works.
    if (ctx.moving && (RECORDING_STATES.has(state) || (state === 'SURVEY' && type === 'REPORT'))) {
      if (type !== 'CANCEL' || state === 'SURVEY') return false;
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
      return {
        press: 'NEXT',
        pressLabel: "I'm here (skip GPS)",
        hold: 'TOGGLE_OVERLAYS',
        holdLabel: ctx.overlaysHidden ? 'Show guidance' : 'Hide guidance',
      };
    case 'ARRIVAL':
      return { press: 'NEXT', pressLabel: 'Start survey', hold: 'SKIP', holdLabel: 'Skip section' };
    case 'SURVEY':
      return { press: 'REPORT', pressLabel: 'Report barrier', hold: 'NEXT', holdLabel: 'Next section' };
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
      return { press: 'NEXT', pressLabel: 'Continue survey', hold: null };
    case 'SUMMARY':
      return { press: 'NEXT', pressLabel: 'Finish', hold: null };
    default:
      return { press: null, hold: null };
  }
}

// Unit tests for the flow state machine (no browser needed).
// Run with: npm test
import { describe, it, expect, beforeEach } from 'vitest';
import { createFlow, frameActions } from '../src/core/flow.js';
import { createStore } from '../src/core/store.js';
import { parseCommand } from '../src/core/commands.js';
import focuses from '../src/data/focuses.json';
import sectionsData from '../src/data/sections.json';

// Send a command written as text, e.g. send('SET_FOCUS:step-free').
let flow, store;
const send = (text, payload = null) => flow.send({ ...parseCommand(text), payload });
const HIT = { hit: { yaw: 10, pitch: -5 } };

beforeEach(() => {
  store = createStore({ focuses, sectionsData, now: () => 1000 });
  flow = createFlow(store);
});

// Go from the start to the survey view of the first section.
function toFirstSurvey() {
  send('NEXT'); // MISSION_MAP -> CHOOSE_FOCUS
  send('SET_FOCUS:step-free'); // -> CHOOSE_MISSION
  send('NEXT'); // -> GUIDANCE
  send('NEXT'); // -> ARRIVAL
  send('NEXT'); // -> SURVEY
}

describe('core path', () => {
  it('starts on the mission map', () => {
    expect(flow.state).toBe('MISSION_MAP');
  });

  it('goes from the map to the first survey view', () => {
    toFirstSurvey();
    expect(flow.state).toBe('SURVEY');
    expect(flow.ctx.focusId).toBe('step-free');
    expect(flow.currentSection().id).toBe('bus-stop-crossing');
  });

  it('records a barrier end to end (HTA 4.1-4.6)', () => {
    toFirstSurvey();
    send('REPORT');
    expect(flow.state).toBe('TARGETING');
    send('SELECT', HIT);
    expect(flow.ctx.candidate).toEqual(HIT.hit);
    send('CONFIRM');
    expect(flow.state).toBe('CATEGORY');
    expect(flow.ctx.draft.category).toBe('crossing-problem'); // system suggestion
    send('NEXT');
    expect(flow.state).toBe('DETAILS');
    send('SET_SEVERITY:passable');
    send('TOGGLE_UNSURE');
    send('NEXT');
    expect(flow.state).toBe('PREVIEW');
    send('CONFIRM');
    expect(flow.state).toBe('SUBMITTED');

    const [obs] = store.listObservations();
    expect(obs).toMatchObject({
      sectionId: 'bus-stop-crossing',
      category: 'crossing-problem',
      severity: 'passable',
      unsure: true,
      status: 'pending', // TR4
      pose: HIT.hit, // TR2
    });
  });

  it('finishes the mission after the last section', () => {
    toFirstSurvey();
    send('NEXT'); // section 1 -> GUIDANCE for section 2
    send('SKIP'); // skip section 2
    send('SKIP'); // skip section 3
    expect(flow.state).toBe('SUMMARY');
    send('NEXT');
    expect(flow.state).toBe('MISSION_MAP');
  });
});

describe('correcting a recording (UR4)', () => {
  beforeEach(() => {
    toFirstSurvey();
    send('REPORT');
    send('SELECT', HIT);
    send('CONFIRM');
    send('NEXT');
    send('NEXT'); // now at PREVIEW
  });

  it('goes back to the category from the preview and returns to the preview', () => {
    send('BACK');
    expect(flow.state).toBe('CATEGORY');
    send('SET_CATEGORY:obstruction');
    expect(flow.state).toBe('PREVIEW');
    expect(flow.ctx.draft.category).toBe('obstruction');
  });

  it('can edit the details from the preview', () => {
    send('EDIT:details');
    expect(flow.state).toBe('DETAILS');
    send('NEXT');
    expect(flow.state).toBe('PREVIEW');
  });

  it('cancel discards the observation', () => {
    send('CANCEL');
    expect(flow.state).toBe('SURVEY');
    expect(store.listObservations()).toHaveLength(0);
  });

  it('rejects a category from another focus', () => {
    send('BACK');
    expect(send('SET_CATEGORY:broken-light')).toBe(false);
    expect(flow.state).toBe('CATEGORY');
  });
});

describe('selecting a feature (UR3)', () => {
  beforeEach(() => {
    toFirstSurvey();
    send('REPORT');
  });

  it('needs a target point to select', () => {
    expect(send('SELECT')).toBe(false);
    expect(flow.ctx.candidate).toBe(null);
  });

  it('"Try again" clears the choice but stays in targeting', () => {
    send('SELECT', HIT);
    send('CANCEL');
    expect(flow.state).toBe('TARGETING');
    expect(flow.ctx.candidate).toBe(null);
  });
});

describe('safety lock while moving (TR6)', () => {
  it('blocks Report barrier while walking', () => {
    toFirstSurvey();
    send('MOVING');
    expect(send('REPORT')).toBe(false);
    expect(flow.state).toBe('SURVEY');
    send('STOPPED');
    expect(send('REPORT')).toBe(true);
  });

  it('freezes recording screens while walking, but Cancel still works', () => {
    toFirstSurvey();
    send('REPORT');
    send('SELECT', HIT);
    send('CONFIRM');
    send('MOVING');
    expect(flow.isLocked()).toBe(true);
    expect(send('NEXT')).toBe(false);
    expect(flow.state).toBe('CATEGORY');
    expect(send('CANCEL')).toBe(true);
    expect(flow.state).toBe('SURVEY');
  });
});

describe('coverage', () => {
  it('marks a section as checked only when something was recorded there', () => {
    toFirstSurvey();
    send('REPORT');
    send('SELECT', HIT);
    send('CONFIRM');
    send('NEXT');
    send('NEXT');
    send('CONFIRM');
    send('NEXT'); // SUBMITTED -> SURVEY
    send('NEXT'); // leave section 1
    expect(flow.ctx.surveyed).toEqual(['bus-stop-crossing']);
    send('SKIP');
    expect(flow.ctx.skipped).toEqual(['stone-wall-path']);
  });
});

describe('GPS arrival (UR1)', () => {
  it('ARRIVED moves from guidance to the arrival prompt', () => {
    send('NEXT');
    send('SET_FOCUS:step-free');
    send('NEXT');
    expect(flow.state).toBe('GUIDANCE');
    send('ARRIVED');
    expect(flow.state).toBe('ARRIVAL');
  });

  it('ARRIVED is ignored outside guidance', () => {
    toFirstSurvey();
    expect(send('ARRIVED')).toBe(false);
    expect(flow.state).toBe('SURVEY');
  });

  it('saved section positions are used and kept', () => {
    store.saveSectionPosition('lift-entrance', { lat: 51.3801234567, lng: -2.3281234567, accuracy: 7.4 });
    expect(store.getSection('lift-entrance').position).toEqual({ lat: 51.380123, lng: -2.328123, accuracy: 7 });
    expect(store.getSection('bus-stop-crossing').position).toBe(null);
  });
});

describe('light level (Lighting focus)', () => {
  function toLightingTarget() {
    send('NEXT');
    send('SET_FOCUS:lighting');
    send('NEXT');
    send('NEXT');
    send('NEXT');
    send('REPORT');
  }

  it('a dark reading suggests "Dark spot" where the section has no suggestion', () => {
    toLightingTarget(); // bus stop: no lighting suggestion in the data
    send('SELECT', { ...HIT, light: 0.08, position: { lat: 51.38, lng: -2.33, accuracy: 6 } });
    send('CONFIRM');
    expect(flow.ctx.draft.category).toBe('dark-spot');
    expect(flow.ctx.draft.lightLevel).toBe(0.08);
    expect(flow.ctx.draft.position).toEqual({ lat: 51.38, lng: -2.33, accuracy: 6 });
  });

  it('a bright reading gives no suggestion', () => {
    toLightingTarget();
    send('SELECT', { ...HIT, light: 0.6 });
    send('CONFIRM');
    expect(flow.ctx.draft.category).toBe(null);
  });

  it('light is only stored for lighting observations', () => {
    toFirstSurvey(); // step-free
    send('REPORT');
    send('SELECT', { ...HIT, light: 0.08 });
    send('CONFIRM');
    expect(flow.ctx.draft.lightLevel).toBe(null);
  });
});

describe('frame button actions (D6)', () => {
  it('press confirms once a target is chosen', () => {
    expect(frameActions('TARGETING', { candidate: null }).press).toBe('SELECT');
    expect(frameActions('TARGETING', { candidate: { yaw: 0, pitch: 0 } }).press).toBe('CONFIRM');
  });

  it('every frame-button command is accepted by the flow in its state', () => {
    // Walk the core path using only frame-button presses (plus focus choice).
    send(frameActions(flow.state, flow.ctx).press); // map
    send('SET_FOCUS:lighting');
    for (const _ of [1, 2, 3]) send(frameActions(flow.state, flow.ctx).press); // mission, guidance, arrival
    expect(flow.state).toBe('SURVEY');
    send(frameActions(flow.state, flow.ctx).press, HIT); // REPORT
    send(frameActions(flow.state, flow.ctx).press, HIT); // SELECT
    send(frameActions(flow.state, flow.ctx).press); // CONFIRM
    expect(flow.state).toBe('CATEGORY');
    // Lighting has no suggestion at the bus stop, so pressing without
    // looking at a category does nothing: the volunteer must choose one.
    send(frameActions(flow.state, flow.ctx).press);
    expect(flow.state).toBe('CATEGORY');
  });
});

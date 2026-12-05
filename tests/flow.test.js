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

// Go from the start to walking the route (GUIDANCE), heading for the first point.
function toRoute(focus = 'step-free') {
  send('NEXT'); // MISSION_MAP -> CHOOSE_FOCUS
  send(`SET_FOCUS:${focus}`); // -> CHOOSE_MISSION
  send('NEXT'); // -> GUIDANCE
}

describe('core path', () => {
  it('starts on the mission map', () => {
    expect(flow.state).toBe('MISSION_MAP');
  });

  it('goes from the map to walking the route, heading for the first point', () => {
    toRoute();
    expect(flow.state).toBe('GUIDANCE');
    expect(flow.ctx.focusId).toBe('step-free');
    expect(flow.currentSection().id).toBe('bus-stop-crossing');
  });

  it('records a barrier end to end (HTA 4.1-4.6)', () => {
    toRoute();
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

  it('goes back to the route after submitting (D22)', () => {
    toRoute();
    send('REPORT');
    send('SELECT', HIT);
    send('CONFIRM');
    send('NEXT');
    send('NEXT');
    send('CONFIRM');
    send('NEXT'); // SUBMITTED -> GUIDANCE
    expect(flow.state).toBe('GUIDANCE');
  });

  it('can end the mission at any time, and finishes at the end of the route', () => {
    toRoute();
    send('NEXT'); // "Next point" x 3: the route has 3 points
    send('NEXT');
    send('NEXT');
    expect(flow.ctx.routeDone).toBe(true);
    expect(flow.state).toBe('GUIDANCE'); // still there, to report anything visible
    expect(send('NEXT')).toBe(false); // no more points
    send('FINISH');
    expect(flow.state).toBe('SUMMARY');
    send('NEXT');
    expect(flow.state).toBe('MISSION_MAP');
  });

  it('"End mission" before the end of the route', () => {
    toRoute();
    send('FINISH');
    expect(flow.state).toBe('SUMMARY');
    expect(store.lastMissionRun()).toMatchObject({ passed: [], pointsInRoute: 3 });
  });
});

describe('correcting a recording (UR4)', () => {
  beforeEach(() => {
    toRoute();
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

  it('cancel discards the observation and returns to the route', () => {
    send('CANCEL');
    expect(flow.state).toBe('GUIDANCE');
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
    toRoute();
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
    toRoute();
    send('MOVING');
    expect(send('REPORT')).toBe(false);
    expect(flow.state).toBe('GUIDANCE');
    send('STOPPED');
    expect(send('REPORT')).toBe(true);
  });

  it('freezes recording screens while walking, but Cancel still works', () => {
    toRoute();
    send('REPORT');
    send('SELECT', HIT);
    send('CONFIRM');
    send('MOVING');
    expect(flow.isLocked()).toBe(true);
    expect(send('NEXT')).toBe(false);
    expect(flow.state).toBe('CATEGORY');
    expect(send('CANCEL')).toBe(true);
    expect(flow.state).toBe('GUIDANCE');
  });
});

describe('walking the route (UR1, UR6, D22)', () => {
  it('passing points moves the volunteer on and counts them as checked', () => {
    toRoute();
    expect(send('PASSED:2')).toBe(true); // walked past points 1 and 2
    expect(flow.ctx.sectionIndex).toBe(2);
    expect(flow.ctx.passed).toEqual(['bus-stop-crossing', 'stone-wall-path']);
    expect(flow.currentSection().id).toBe('lift-entrance');
    const checked = store.allSections().filter((s) => s.checked).map((s) => s.id);
    expect(checked).toEqual(expect.arrayContaining(['bus-stop-crossing', 'stone-wall-path']));
  });

  it('never moves backwards', () => {
    toRoute();
    send('PASSED:2');
    expect(send('PASSED:1')).toBe(false);
    expect(flow.ctx.sectionIndex).toBe(2);
  });

  it('keeps counting points while a barrier is being recorded', () => {
    toRoute();
    send('REPORT');
    send('SELECT', HIT);
    send('CONFIRM');
    expect(send('PASSED:1')).toBe(true);
    expect(flow.state).toBe('CATEGORY'); // the recording is not interrupted
    expect(flow.ctx.sectionIndex).toBe(1);
  });

  it('PASSED is ignored outside a mission', () => {
    expect(send('PASSED:1')).toBe(false);
    expect(flow.state).toBe('MISSION_MAP');
  });

  it('an observation is filed under the nearest route point when the GPS knows it', () => {
    toRoute();
    send('REPORT');
    send('SELECT', { ...HIT, nearPointId: 'lift-entrance' });
    send('CONFIRM');
    expect(flow.ctx.draft.sectionId).toBe('lift-entrance');
    expect(flow.ctx.draft.category).toBe('obstruction'); // that point's suggestion (the error path still works)
    expect(flow.ctx.draft.routeIndex).toBe(0);
  });

  it('saved section positions are used and kept', () => {
    store.saveSectionPosition('lift-entrance', { lat: 51.3801234567, lng: -2.3281234567, accuracy: 7.4 });
    expect(store.getSection('lift-entrance').position).toEqual({ lat: 51.380123, lng: -2.328123, accuracy: 7 });
    expect(store.getSection('bus-stop-crossing').position).toBe(null);
  });
});

describe('light level (Lighting focus)', () => {
  function toLightingTarget() {
    toRoute('lighting');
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
    toRoute(); // step-free
    send('REPORT');
    send('SELECT', { ...HIT, light: 0.08 });
    send('CONFIRM');
    expect(flow.ctx.draft.lightLevel).toBe(null);
  });
});

describe('frame button actions (D6)', () => {
  it('press reports a barrier while walking, and finishes at the end of the route', () => {
    expect(frameActions('GUIDANCE', { routeDone: false }).press).toBe('REPORT');
    expect(frameActions('GUIDANCE', { routeDone: true }).press).toBe('FINISH');
  });

  it('press confirms once a target is chosen', () => {
    expect(frameActions('TARGETING', { candidate: null }).press).toBe('SELECT');
    expect(frameActions('TARGETING', { candidate: { yaw: 0, pitch: 0 } }).press).toBe('CONFIRM');
  });

  it('every frame-button command is accepted by the flow in its state', () => {
    // Walk the core path using only frame-button presses (plus focus choice).
    send(frameActions(flow.state, flow.ctx).press); // map
    send('SET_FOCUS:lighting');
    send(frameActions(flow.state, flow.ctx).press); // mission
    expect(flow.state).toBe('GUIDANCE');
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

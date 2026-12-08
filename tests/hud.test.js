// Tests for what the HUD shows (src/hud/hud.js): no DOM needed, the HUD
// builds HTML text, so we read it as a string.
import { describe, it, expect, beforeEach } from 'vitest';
import { createHud } from '../src/hud/hud.js';
import { createFlow } from '../src/core/flow.js';
import { createStore } from '../src/core/store.js';
import { parseCommand } from '../src/core/commands.js';
import focuses from '../src/data/focuses.json';
import sectionsData from '../src/data/sections.json';
import plannedRoute from '../data/route.json';

const HIT = { hit: { yaw: 10, pitch: -5 } };
let flow, store, eye, hud;
const send = (text, payload = null) => flow.send({ ...parseCommand(text), payload });
const render = (pastPin = null) => {
  hud.render(flow, store, { yaw: 0, pitch: 0 }, null, null, null, pastPin);
  return eye.hud.innerHTML;
};
// The text a volunteer sees in Cardboard mode: everything except handheld-only parts.
const cardboardText = (html) => html.replace(/<(\w+)[^>]*class="[^"]*handheld-only[^"]*"[^>]*>[\s\S]*?<\/\1>/g, '');

beforeEach(() => {
  store = createStore({ focuses, sectionsData, now: () => 1000 });
  flow = createFlow(store);
  eye = { hud: { innerHTML: '' }, el: { dataset: {} } };
  hud = createHud([eye]);
  send('NEXT');
  send('SET_FOCUS:step-free');
  send('NEXT'); // GUIDANCE
});

describe('no button in the Cardboard viewer (D28)', () => {
  it('the press / hold hint chips are handheld-only', () => {
    const html = render();
    expect(html).toMatch(/class="chip handheld-only"><b>Press<\/b>/);
    expect(cardboardText(html)).not.toMatch(/<b>(Press|Hold)<\/b>/);
  });

  it('no Cardboard text on any screen mentions pressing or holding a button', () => {
    const screens = [];
    screens.push(render()); // GUIDANCE
    send('REPORT');
    screens.push(render()); // TARGETING
    send('SELECT', HIT);
    screens.push(render()); // Select this?
    send('CONFIRM');
    screens.push(render()); // CATEGORY
    send('NEXT');
    screens.push(render()); // DETAILS
    send('NEXT');
    screens.push(render()); // PREVIEW
    send('CONFIRM');
    screens.push(render()); // SUBMITTED
    send('NEXT');
    send('OPEN_PAST:bus-stop-crossing');
    screens.push(render()); // PAST_RECORD
    for (const html of screens) {
      const text = cardboardText(html).replace(/<[^>]+>/g, ' ');
      expect(text).not.toMatch(/press|the button|hold the|hold down/i);
    }
  });

  it('look-and-wait wording is used instead', () => {
    send('REPORT');
    const html = cardboardText(render());
    expect(html).toContain('Hold still</b> 2 seconds to select');
    expect(html).toContain('hold still 2 seconds to select');
    expect(html).toContain('highlight');
  });

  it('Back while targeting (a hold before) is in the look-down options menu', () => {
    send('REPORT');
    expect(render()).toMatch(/class="panel world-panel tray cardboard-only"[\s\S]*data-command="BACK"/);
  });

  it('hiding guidance (a hold before) is in the look-down options menu', () => {
    expect(render()).toMatch(/tray cardboard-only[\s\S]*data-command="TOGGLE_OVERLAYS"/);
  });
});

describe('features in the category list (D24)', () => {
  it('features are listed under "Accessible features", below the barriers', () => {
    send('REPORT');
    send('SELECT', HIT);
    send('CONFIRM');
    const html = render();
    const label = html.indexOf('Accessible features');
    expect(label).toBeGreaterThan(html.indexOf('SET_CATEGORY:obstruction'));
    expect(html.indexOf('SET_CATEGORY:lift')).toBeGreaterThan(label);
  });

  it('Preview and Submitted say "feature" for a feature', () => {
    send('REPORT');
    send('SELECT', HIT);
    send('CONFIRM');
    send('SET_CATEGORY:lift');
    send('NEXT');
    expect(render()).toContain('<dt>Accessible feature</dt>');
    send('CONFIRM');
    expect(render()).toContain('Accessible feature saved');
  });
});

describe('earlier record pin (D25)', () => {
  it('shows the category and date on a lookable pin', () => {
    const section = store.getSection('lift-entrance');
    const html = render({ section, record: section.pastRecord, pose: { yaw: 30, pitch: -8 } });
    expect(html).toContain('data-command="OPEN_PAST:lift-entrance"');
    expect(html).toContain('Reported 3 Dec');
    expect(html).toContain('<strong>Lift</strong>');
  });

  it('a feature record asks "Still working / Not working"', () => {
    send('OPEN_PAST:lift-entrance');
    const html = render();
    expect(html).toContain('STILL_WORKING');
    expect(html).toContain('NOT_WORKING');
    expect(html).not.toContain('CLEARED');
  });
});

describe('route name (D26)', () => {
  it('is "Bus stop to the Library"', () => {
    expect(plannedRoute.name).toBe('Bus stop to the Library');
    expect(sectionsData.missions[0].name).toBe('Bus stop to the Library');
    expect(sectionsData._about).toContain('bus stop to the Library');
  });
});

describe('inclusive wording (D29)', () => {
  it('the report button says "Report survey", not "Report barrier"', () => {
    const html = render(); // GUIDANCE
    expect(html).toContain('Report survey');
    expect(html).not.toContain('Report barrier');
  });

  it('the safety warning says "Stop moving", not "Stop walking"', () => {
    flow = createFlow(store); // back to the mission map
    const html = render();
    expect(html).toContain('Stop moving');
    expect(html).not.toMatch(/walking/i);
  });
});

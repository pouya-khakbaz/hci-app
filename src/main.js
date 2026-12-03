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
import { initSetup } from './setup.js';
import { angleDiff } from './world/orientation.js';

const store = createStore({ focuses, sectionsData, storage: safeLocalStorage() });
const flow = createFlow(store);
const bus = createBus();

// Development only: lets you inspect the app from the browser console
// (e.g. streetsmart.flow.state). Not included in the built app.
if (import.meta.env.DEV) window.streetsmart = { flow, store, bus };

const appEl = document.getElementById('app');
const startScreen = document.getElementById('start-screen');
const frameButtonEl = document.getElementById('frame-button');

// Facilitator route setup (only with ?facilitator=1 in the address).
initSetup({ store, sectionsData });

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
  });

  // GPS (UR1): sends ARRIVED near the next section.
  const location = createLocationInput({ bus });
  location.start();

  // Every command goes to the flow. "Select" also needs what only the world
  // and the GPS know: the direction under the crosshair, the light level, and
  // where the volunteer is standing.
  bus.subscribe((command) => {
    if (command.type === 'SELECT') {
      const fix = location.fix();
      command = {
        ...command,
        payload: {
          hit: world.getTargetHit(),
          light: roundTo(world.getLightLevel(), 2),
          position: fix ? { lat: fix.lat, lng: fix.lng, accuracy: Math.round(fix.accuracy) } : null,
        },
      };
    }
    flow.send(command);
  });

  // Keep the HUD and the world in step with the flow.
  let lastState = null;
  let menuAnchor = { yaw: 0, pitch: 0 };
  let demoArrow = null;

  // How guidance works right now:
  //   'gps'     - real distance and direction from the GPS (and compass)
  //   'waiting' - the section has a position, but no GPS fix yet
  //   'demo'    - the section has no saved position: demo mode
  function navigation() {
    const section = flow.currentSection();
    if (flow.state !== 'GUIDANCE' || !section) return null;
    if (!section.position) return { mode: 'demo' };
    const route = location.route();
    if (!route) return { mode: 'waiting', error: location.error() };
    // How far to turn: + = right, - = left (null without a compass).
    const heading = world.getCompassHeading();
    const turn = heading == null ? null : angleDiff(route.bearing, heading);
    return { mode: 'gps', ...route, turn, compass: world.capabilities.compass };
  }

  function sync() {
    const { state, ctx } = flow;
    if (state !== lastState) {
      // A menu opens straight ahead of where you are looking, then stays there.
      menuAnchor = world.getHeadPose();
      // Demo mode: the next section is placed relative to the way you face
      // when guidance starts ("Turn left" = 60 degrees to the left).
      if (state === 'GUIDANCE') demoArrow = { yaw: menuAnchor.yaw + flow.currentSection().demoBearing, pitch: 0 };
      lastState = state;
    }

    // Tell the GPS which section we are heading for.
    location.setTarget(state === 'GUIDANCE' ? flow.currentSection()?.position ?? null : null);

    hud.render(flow, store, menuAnchor, navigation());

    // UR3 the feature being recorded (yellow outline).
    const featurePose = ctx.candidate ?? ctx.draft?.pose;
    if (featurePose) world.placeMarker('current', featurePose, 'selecting');
    else world.removeMarker('current');

    // Pins for what you recorded in this section.
    const section = flow.currentSection();
    const here = ['SURVEY', 'SUBMITTED', 'TARGETING'].includes(state) && section
      ? store.listObservations().filter((o) => ctx.observationIds.includes(o.id) && o.sectionId === section.id)
      : [];
    world.showPins(here);
  }

  flow.subscribe(sync);
  location.onUpdate(() => {
    if (flow.state === 'GUIDANCE') sync(); // new distance on the guidance card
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
      else world.hideArrow(); // waiting for GPS or compass: no arrow rather than a wrong one
    } else {
      world.hideArrow();
    }
    hud.updateLight(world.getLightLevel());
  });

  started.then((status) => {
    if (!status.camera) notice('Camera not available, so a plain background is shown. On the iPhone, open the https:// address and allow the camera.');
    else if (!status.motion) notice('Motion sensors are off: allow "Motion & Orientation" to look around.');
  });
}

// ---- small helpers ----------------------------------------------------------------

const roundTo = (n, dp) => (n == null ? null : Math.round(n * 10 ** dp) / 10 ** dp);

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

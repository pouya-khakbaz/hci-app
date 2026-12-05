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
import { practiceRoute } from './core/geo.js';
import { applyRoute } from './core/route.js';
import { createSync } from './sync.js';
import { startLiveView } from './live.js';

// D15: the route planned on the research team's computer (planner.html), if
// there is one. Without it (or offline) the built-in route in sections.json is used.
const plannedRoute = await loadPlannedRoute();
const appSections = applyRoute(sectionsData, plannedRoute);

const storage = safeLocalStorage();
const store = createStore({ focuses, sectionsData: appSections, storage });
const flow = createFlow(store);
const bus = createBus();

// D14: send recorded data to the research team's computer. `refreshHud` is
// set once a survey starts, so "Sent to the research team" appears straight away.
let refreshHud = () => {};
const dataSync = createSync({ store, storage, onStatus: () => refreshHud() });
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
  document.getElementById('route-note').textContent =
    `Route: "${plannedRoute.name}", ${plannedRoute.points.length} points, planned by the research team.`;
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
      let options = {};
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
  const shareCamera = document.getElementById('share-camera').checked;
  saveSetting('streetsmart:share-camera', shareCamera ? '1' : '0');
  if (shareCamera) {
    for (const eye of eyes) eye.el.insertAdjacentHTML('beforeend', '<div class="live-badge">Camera shared</div>');
  }
  startLiveView({ eyes, mode, deviceId: dataSync.status().deviceId, getState: () => flow.state, shareCamera });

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

  // Where the current section is: { position, source: 'saved' | 'practice' } or null.
  function sectionTarget() {
    const section = flow.currentSection();
    if (!section) return null;
    if (section.position) return { position: section.position, source: 'saved' };
    const p = practice?.positions[section.id];
    return p ? { position: p, source: 'practice' } : null;
  }

  // How guidance works right now:
  //   'gps'     - real distance and direction from the GPS (and compass)
  //   'waiting' - no GPS fix yet
  //   'demo'    - the GPS is off or not allowed: demo mode, press "I'm here"
  function navigation() {
    if (flow.state !== 'GUIDANCE' || !flow.currentSection()) return null;
    const target = sectionTarget();
    const route = target ? location.route() : null;
    if (!route) return location.error() ? { mode: 'demo', error: location.error() } : { mode: 'waiting' };
    // How far to turn: + = right, - = left (null without a compass).
    const heading = world.getCompassHeading();
    const turn = heading == null ? null : angleDiff(route.bearing, heading);
    return { mode: 'gps', source: target.source, ...route, turn, compass: world.capabilities.compass };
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
      // Demo mode: the next section is placed relative to the way you face
      // when guidance starts ("Turn left" = 60 degrees to the left).
      if (state === 'GUIDANCE') demoArrow = { yaw: menuAnchor.yaw + flow.currentSection().demoBearing, pitch: 0 };
      lastState = state;
    }

    // Tell the GPS which section we are heading for.
    ensurePracticeRoute();
    location.setTarget(state === 'GUIDANCE' ? sectionTarget()?.position ?? null : null);

    hud.render(flow, store, menuAnchor, navigation(), gpsStatus(), dataSync.status());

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
  refreshHud = () => ['SUBMITTED', 'SUMMARY'].includes(flow.state) && sync();
  let gpsErrorShown = false;
  location.onUpdate(() => {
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
      else world.hideArrow(); // waiting for GPS or compass: no arrow rather than a wrong one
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

// The planned route from the research team's computer, or null.
async function loadPlannedRoute() {
  try {
    const response = await fetch('api/route', { cache: 'no-store' });
    if (!response.ok) return null;
    const route = await response.json();
    return route?.points?.length ? route : null;
  } catch {
    return null; // offline, or not served by our development server
  }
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

// Live view page (decision D16): draws what a phone is showing right now.
//
// The phone sends a copy of its screen (src/live.js) to the development
// server, which passes it to this page as a stream of "server-sent events".
// We put the copy into the same HTML structure and styles as the app, at the
// phone's own size, then scale it to fit this window.

import '../hud/hud.css';
import './live.css';

const $ = (id) => document.getElementById(id);
const appEl = $('app');
const eye = appEl.querySelector('.eye');
const hudEl = eye.querySelector('.hud');
const worldEl = eye.querySelector('.world-layer');
const ringEl = eye.querySelector('.dwell-ring');
const cameraEl = eye.querySelector('.live-camera');

const screens = new Map(); // deviceId -> latest screen
let shown = null; // deviceId being shown
let pinned = false; // true once the viewer picks a phone from the list

// ---- receive -------------------------------------------------------------------------
const events = new EventSource('api/live/stream');
events.onmessage = (e) => {
  const screen = JSON.parse(e.data);
  screen.receivedAt = Date.now();
  const isNew = !screens.has(screen.deviceId);
  screens.set(screen.deviceId, screen);
  if (isNew) updatePhoneList();
  if (!pinned) shown = mostRecent(); // follow whichever phone was active last
  if (screen.deviceId === shown) draw(screen);
};
events.onerror = () => ($('live-status').textContent = 'Lost the connection to the development server. Retrying…');

function mostRecent() {
  return [...screens.values()].sort((a, b) => b.receivedAt - a.receivedAt)[0]?.deviceId ?? null;
}

// ---- draw ----------------------------------------------------------------------------
function draw(screen) {
  appEl.classList.toggle('stereo', screen.mode === 'cardboard'); // Cardboard sizes (D13)
  eye.dataset.state = screen.state; // the gaze dot and selection circle follow the state, as on the phone
  hudEl.innerHTML = clean(screen.hud);
  worldEl.innerHTML = clean(screen.world);
  ringEl.hidden = !screen.ring;
  ringEl.style.setProperty('--progress', screen.ring);

  // D17: camera picture behind the HUD, if the phone shares it. A screen
  // without a new picture keeps the last one. Only JPEG pictures are accepted.
  if (!screen.cameraShared) cameraEl.hidden = true;
  else if (typeof screen.camera === 'string' && screen.camera.startsWith('data:image/jpeg;base64,')) {
    cameraEl.src = screen.camera;
    cameraEl.hidden = false;
  } else if (screen.camera === null) cameraEl.hidden = true; // shared, but no camera on the phone

  // Same size as the phone's view, so every position matches; then scale to fit.
  appEl.style.width = `${screen.width}px`;
  appEl.style.height = `${screen.height}px`;
  fit();
  showStatus();
}

function fit() {
  const stage = $('stage').getBoundingClientRect();
  const w = parseFloat(appEl.style.width) || 1;
  const h = parseFloat(appEl.style.height) || 1;
  const scale = Math.min(stage.width / w, stage.height / h);
  appEl.style.transform = `scale(${scale})`;
  appEl.style.left = `${(stage.width - w * scale) / 2}px`;
}
window.addEventListener('resize', fit);

// Status line: which phone, which screen, and whether it is still sending.
function showStatus() {
  const screen = screens.get(shown);
  if (!screen) return;
  const seconds = Math.round((Date.now() - screen.receivedAt) / 1000);
  const mode = screen.mode === 'cardboard' ? 'Cardboard' : 'handheld';
  const camera = !screen.cameraShared
    ? 'camera not shared'
    : screen.cameraProblem
      ? `camera shared, but ${screen.cameraProblem}`
      : 'camera shared';
  $('live-status').textContent =
    seconds > 6
      ? `Phone ${screen.deviceId}: no update for ${seconds} seconds (screen locked or app closed?)`
      : `Phone ${screen.deviceId} · ${mode} · ${camera} · screen: ${screen.state}`;
  $('live-status').classList.toggle('stale', seconds > 6);
}
setInterval(showStatus, 1000);

// ---- several phones -------------------------------------------------------------------
function updatePhoneList() {
  $('phone-choice').hidden = screens.size < 2;
  $('phones').innerHTML =
    `<option value="">Most recent</option>` +
    [...screens.keys()].map((id) => `<option value="${id}">${id}</option>`).join('');
}
$('phones').addEventListener('change', (e) => {
  pinned = Boolean(e.target.value);
  shown = e.target.value || mostRecent();
  const screen = screens.get(shown);
  if (screen) draw(screen);
});

// ---- safety ------------------------------------------------------------------------------
// The copy comes over the network, so remove anything that could run code
// before putting it on this page (scripts, on... attributes, javascript: links).
function clean(html) {
  const template = document.createElement('template');
  template.innerHTML = html ?? '';
  template.content.querySelectorAll('script, iframe, object, embed, link, meta, style').forEach((el) => el.remove());
  for (const el of template.content.querySelectorAll('*')) {
    for (const attr of [...el.attributes]) {
      const value = attr.value.trim().toLowerCase();
      if (attr.name.startsWith('on') || value.startsWith('javascript:')) el.removeAttribute(attr.name);
    }
  }
  const div = document.createElement('div');
  div.append(template.content);
  return div.innerHTML;
}

// Route planner (decision D15) and received data viewer (D14).
//
// Runs on the research team's computer at /planner.html. Click the map to
// add survey points, drag them to move them, then save. The development
// server writes the route to data/route.json, and phones that open the app
// from this computer follow it (src/core/route.js).
//
// The online copy on GitHub Pages (D23) has no server: there, "Send to phone"
// puts the route in a link and a QR code (src/core/routeLink.js), and the
// route being planned is kept in this browser until then.
//
// The map uses OpenStreetMap tiles. They are only loaded on this computer,
// never on the phone (CLAUDE.md Section 11: the phone loads nothing but the app).

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './planner.css';
import sectionsData from '../data/sections.json';
import focuses from '../data/focuses.json';
import { SEVERITIES } from '../core/store.js';
import { distanceMetres, formatMetres } from '../core/geo.js';
import { routeLink } from '../core/routeLink.js';
import { HOSTED, PUBLIC_APP_URL, BUILT_IN_ROUTE } from '../config.js';
import qrcode from 'qrcode-generator';

if (HOSTED) document.body.classList.add('hosted');
const DRAFT_KEY = 'streetsmart:planner-draft'; // online copy: the route being planned, in this browser

const BATH_CAMPUS = [51.3782, -2.3264]; // the Parade, University of Bath

// ---- state -----------------------------------------------------------------------
// route = { name, points: [{ id, name, note, lat, lng }] }; lat/lng are null until placed.
let route = { name: '', points: [] };
let placing = null; // index of the point waiting to be placed by a map click
let saved = true; // false when there are changes not yet saved

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---- the map ---------------------------------------------------------------------
const map = L.map('map').setView(BATH_CAMPUS, 17);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
}).addTo(map);

const routeLayer = L.layerGroup().addTo(map); // the planned route
const dataLayer = L.layerGroup().addTo(map); // observations sent by phones

map.on('click', (e) => {
  if (placing != null) {
    // Put the chosen point here.
    Object.assign(route.points[placing], { lat: e.latlng.lat, lng: e.latlng.lng });
    placing = route.points.findIndex((p) => p.lat == null); // next unplaced point, if any
    if (placing < 0) placing = null;
  } else {
    // Add a new point at the end of the route.
    const n = route.points.length + 1;
    route.points.push({ id: newId(), name: `Survey point ${n}`, note: '', lat: e.latlng.lat, lng: e.latlng.lng });
  }
  changed();
});

// ---- drawing ---------------------------------------------------------------------
function drawMap() {
  routeLayer.clearLayers();
  const placed = route.points.filter((p) => p.lat != null);
  if (placed.length > 1) {
    L.polyline(placed.map((p) => [p.lat, p.lng]), { color: '#2b8a9e', weight: 4, dashArray: '8 6' }).addTo(routeLayer);
  }
  route.points.forEach((p, i) => {
    if (p.lat == null) return;
    const marker = L.marker([p.lat, p.lng], {
      draggable: true,
      title: p.name,
      icon: L.divIcon({ className: '', html: `<div class="route-pin">${i + 1}</div>`, iconSize: [26, 26], iconAnchor: [13, 13] }),
    }).addTo(routeLayer);
    marker.on('dragend', () => {
      const { lat, lng } = marker.getLatLng();
      Object.assign(p, { lat, lng });
      changed();
    });
  });
}

function drawList() {
  $('route-name').value = route.name;
  $('points').innerHTML = route.points
    .map((p, i) => {
      const unplaced = p.lat == null;
      const status = placing === i ? 'Click the map to place it' : unplaced ? 'Not on the map yet' : 'On the map';
      return `<li class="point ${placing === i ? 'placing' : ''}">
        <span class="num ${unplaced ? 'unplaced' : ''}">${i + 1}</span>
        <input data-field="name" data-i="${i}" value="${esc(p.name)}" maxlength="80" aria-label="Name of point ${i + 1}" />
        <input data-field="note" data-i="${i}" class="note" value="${esc(p.note)}" maxlength="200" placeholder="Directions or what to look at (optional)" aria-label="Note for point ${i + 1}" />
        <div class="controls">
          <span class="status ${unplaced ? 'warn' : ''}">${status}</span>
          <button class="small" data-action="place" data-i="${i}">${unplaced ? 'Place' : 'Move'}</button>
          <button class="small" data-action="up" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button>
          <button class="small" data-action="down" data-i="${i}" ${i === route.points.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>
          <button class="small" data-action="delete" data-i="${i}" aria-label="Remove">✕</button>
        </div>
      </li>`;
    })
    .join('');

  const placed = route.points.filter((p) => p.lat != null);
  let metres = 0;
  for (let i = 1; i < placed.length; i++) metres += distanceMetres(placed[i - 1], placed[i]);
  $('totals').textContent = route.points.length
    ? `${route.points.length} points${placed.length > 1 ? ` · ${formatMetres(metres)} walking` : ''}${saved ? '' : ' · not saved yet'}`
    : 'No points yet: click the map to add the first one.';
  $('save').disabled = route.points.length === 0;
}

function changed() {
  saved = HOSTED; // online copy: kept in this browser straight away
  if (HOSTED) keepDraft();
  drawMap();
  drawList();
}

function keepDraft() {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(route));
  } catch {
    /* private browsing: kept until the page is closed */
  }
}

// ---- the list's buttons and text boxes ------------------------------------------------
$('points').addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  const i = Number(button.dataset.i);
  const pts = route.points;
  if (button.dataset.action === 'place') placing = placing === i ? null : i;
  if (button.dataset.action === 'up') [pts[i - 1], pts[i]] = [pts[i], pts[i - 1]];
  if (button.dataset.action === 'down') [pts[i + 1], pts[i]] = [pts[i], pts[i + 1]];
  if (button.dataset.action === 'delete') {
    pts.splice(i, 1);
    placing = null;
  }
  changed();
});

// Typing in a name or note: update without redrawing the list (keeps the cursor).
$('points').addEventListener('input', (e) => {
  const { field, i } = e.target.dataset;
  if (!field) return;
  route.points[Number(i)][field] = e.target.value;
  saved = HOSTED;
  if (HOSTED) keepDraft();
  drawMap();
});
$('route-name').addEventListener('input', (e) => {
  route.name = e.target.value;
  saved = HOSTED;
  if (HOSTED) keepDraft();
});

// ---- saving ------------------------------------------------------------------------
$('save').addEventListener('click', async () => {
  const unplaced = route.points.findIndex((p) => p.lat == null);
  if (unplaced >= 0) return say(`Point ${unplaced + 1} is not on the map yet: press "Place", then click the map.`, true);
  try {
    const response = await fetch('api/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(route),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    route = result.route;
    saved = true;
    drawList();
    say('Saved. Phones get this route next time they open the app (reload the page on the phone).');
  } catch (err) {
    say(`Could not save: ${err.message}`, true);
  }
});

$('remove').addEventListener('click', async () => {
  if (!confirm('Remove the planned route? Phones will go back to the built-in example route.')) return;
  await fetch('api/route', { method: 'DELETE' });
  route = builtInRoute();
  saved = true;
  placing = null;
  drawMap();
  drawList();
  say('Planned route removed. The list shows the built-in example points again.');
});

// ---- send to phone (D23) ---------------------------------------------------------------
// The route goes into a link to the online app; the QR code holds the same link.
$('send').addEventListener('click', () => {
  if (route.points.length === 0) return say('Add some points first: click the map.', true);
  const unplaced = route.points.findIndex((p) => p.lat == null);
  if (unplaced >= 0) return say(`Point ${unplaced + 1} is not on the map yet: press "Place", then click the map.`, true);

  // Online: link to this copy of the app. On the computer: link to the online app.
  const appUrl = HOSTED ? new URL('./', location.href).href : PUBLIC_APP_URL;
  const link = routeLink(appUrl, { ...route, name: route.name || 'Planned route' });
  const qr = qrcode(0, 'L'); // size picked automatically; low error correction = fewer, bigger squares
  qr.addData(link);
  qr.make();
  $('qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
  $('route-link').value = link;
  $('send-note').textContent = HOSTED
    ? 'Each phone keeps the route until it opens another route link.'
    : `This link opens the online copy of the app (${PUBLIC_APP_URL}). Phones using this computer get the route by pressing "Save route for the phones" instead.`;
  $('send-panel').hidden = false;
  $('send-panel').scrollIntoView({ behavior: 'smooth' });
  say('');
});
$('copy-link').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('route-link').value);
    say('Link copied.');
  } catch {
    $('route-link').select();
    say('Select the link and copy it (Ctrl+C).');
  }
});
$('close-send').addEventListener('click', () => ($('send-panel').hidden = true));

$('reset').addEventListener('click', () => {
  if (!confirm('Throw away your changes and start again from the route saved in the app?')) return;
  route = startingRoute();
  placing = null;
  changed();
  const placed = route.points.filter((p) => p.lat != null);
  if (placed.length) map.fitBounds(L.latLngBounds(placed.map((p) => [p.lat, p.lng])).pad(0.3), { maxZoom: 18 });
  say('Back to the saved route.');
});

function say(text, isError = false) {
  $('message').textContent = text;
  $('message').classList.toggle('error', isError);
}

// ---- data sent by phones (D14) -------------------------------------------------------
const categoryLabels = Object.fromEntries(focuses.flatMap((f) => f.categories.map((c) => [`${f.id}:${c.id}`, c.label])));
const focusLabels = Object.fromEntries(focuses.map((f) => [f.id, f.label]));
const severityLabels = Object.fromEntries(SEVERITIES.map((s) => [s.id, s.label]));

async function loadReceived() {
  dataLayer.clearLayers();
  let phones = [];
  try {
    phones = (await (await fetch('api/received', { cache: 'no-store' })).json()).phones ?? [];
  } catch {
    $('received-summary').textContent = 'Could not load the received data.';
    return;
  }
  const observations = phones.flatMap((ph) => ph.observations.map((o) => ({ ...o, deviceId: ph.deviceId })));
  const runs = phones.reduce((n, ph) => n + (ph.missionRuns?.length ?? 0), 0);
  $('received-summary').textContent = phones.length
    ? `${phones.length} phone(s) · ${observations.length} observation(s) · ${runs} finished mission(s). Red dots on the map show where observations were made.`
    : 'Nothing received yet. Data arrives here automatically when a phone records something.';

  $('received-list').innerHTML = phones
    .map((ph) => `<li>Phone ${esc(ph.deviceId)}: ${ph.observations.length} observation(s), last sent ${new Date(ph.receivedAt).toLocaleString()}</li>`)
    .join('');

  for (const o of observations) {
    if (!o.position) continue;
    const category = categoryLabels[`${o.focusId}:${o.category}`] ?? o.category ?? 'No category';
    L.circleMarker([o.position.lat, o.position.lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#c9474c', fillOpacity: 0.9 })
      .bindPopup(
        // D24: barrier or accessible feature; D25: an answer to an earlier record.
        `<b>${esc(category)}</b> (${o.kind === 'feature' ? 'accessible feature' : 'barrier'})<br>` +
          (o.recheckOf ? `Earlier record checked: ${esc(o.answer)}<br>` : '') +
          `${esc(focusLabels[o.focusId] ?? '')}<br>` +
          `${esc(severityLabels[o.severity] ?? 'No severity given')}${o.unsure ? ', not sure' : ''}<br>` +
          `${new Date(o.time).toLocaleString()} · review: ${esc(o.status)}<br>` +
          `<small>Phone ${esc(o.deviceId)}, GPS accurate to ${o.position.accuracy ?? '?'} m</small>`,
      )
      .addTo(dataLayer);
  }
}
$('refresh').addEventListener('click', loadReceived);

// ---- start -----------------------------------------------------------------------
function builtInRoute() {
  // The example route from sections.json, not yet on the map.
  const mission = sectionsData.missions[0];
  return {
    name: mission.name,
    points: mission.sectionIds.map((id) => {
      const s = sectionsData.sections.find((x) => x.id === id);
      return { id: s.id, name: s.name, note: s.detail ?? '', lat: null, lng: null };
    }),
  };
}

function newId() {
  return `point-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

// The route saved in the repository (data/route.json), else the example route.
function startingRoute() {
  return BUILT_IN_ROUTE ? structuredClone(BUILT_IN_ROUTE) : builtInRoute();
}

async function start() {
  if (HOSTED) {
    // Online copy: the route being planned in this browser, else the saved one.
    let draft = null;
    try {
      draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
    } catch {
      /* none */
    }
    route = draft?.points ? draft : startingRoute();
  } else {
    try {
      const response = await fetch('api/route', { cache: 'no-store' });
      const planned = response.ok ? await response.json() : null;
      route = planned?.points?.length ? planned : builtInRoute();
    } catch {
      route = builtInRoute();
    }
  }
  placing = route.points.findIndex((p) => p.lat == null);
  if (placing < 0) placing = null;
  drawMap();
  drawList();
  const placed = route.points.filter((p) => p.lat != null);
  if (placed.length) map.fitBounds(L.latLngBounds(placed.map((p) => [p.lat, p.lng])).pad(0.3), { maxZoom: 18 });
  if (!HOSTED) loadReceived(); // phones only send data to the team's computer
}

start();
window.addEventListener('beforeunload', (e) => {
  if (!saved) e.preventDefault(); // warn before losing an unsaved route
});

// Route setup screen (facilitator only, CLAUDE.md Section 10).
//
// Open the app with ?facilitator=1 to see the "Route setup" button.
// Walk the route, stand at each survey section and tap "Save here":
// the app remembers that GPS position (on this phone only) and uses it to
// guide volunteers there. "Copy positions" gives the text to paste into
// src/data/sections.json so every phone gets them.

import { distanceMetres, formatMetres } from './core/geo.js';

export function initSetup({ store, sectionsData }) {
  if (new URLSearchParams(window.location.search).get('facilitator') !== '1') return;

  const startScreen = document.getElementById('start-screen');
  const screen = document.getElementById('setup-screen');
  const openButton = document.getElementById('open-setup');
  openButton.hidden = false;

  // Only the sections that are part of a mission need a position.
  const ids = [...new Set(sectionsData.missions.flatMap((m) => m.sectionIds))];
  let fix = null;
  let gpsError = null;
  let watchId = null;
  let message = '';

  openButton.addEventListener('click', () => {
    startScreen.hidden = true;
    screen.hidden = false;
    if (watchId == null && navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        (p) => {
          fix = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy };
          gpsError = null;
          render();
        },
        (err) => {
          gpsError = err.code === 1 ? 'Location not allowed: Settings > Privacy > Location Services > Safari' : 'No GPS signal yet';
          render();
        },
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 },
      );
    }
    render();
  });

  // Buttons inside the screen (it is redrawn, so we listen on the screen itself).
  screen.addEventListener('click', async (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const { action, id } = button.dataset;

    if (action === 'save' && fix) {
      store.saveSectionPosition(id, fix);
      message = `Saved "${store.getSection(id).name}", accurate to ${formatMetres(fix.accuracy)}.`;
    }
    if (action === 'copy') {
      const text = JSON.stringify(store.savedPositions(), null, 2);
      try {
        await navigator.clipboard.writeText(text);
        message = 'Copied. Paste it into the chat with Claude to put it in sections.json.';
      } catch {
        message = 'Could not copy automatically: select the text below and copy it.';
      }
    }
    if (action === 'clear' && confirm('Remove all saved section positions from this phone?')) {
      store.clearSectionPositions();
      message = 'Saved positions removed.';
    }
    if (action === 'close') {
      if (watchId != null) navigator.geolocation.clearWatch(watchId);
      watchId = null;
      screen.hidden = true;
      startScreen.hidden = false;
      return;
    }
    render();
  });

  function render() {
    const gpsLine = fix
      ? `Your position: ${fix.lat.toFixed(6)}, ${fix.lng.toFixed(6)} · accurate to ${formatMetres(fix.accuracy)}${
          fix.accuracy > 20 ? ' <b class="error">(wait for a better fix)</b>' : ''
        }`
      : gpsError ?? 'Finding your position… (outdoors works best)';

    const rows = ids
      .map((id) => {
        const s = store.getSection(id);
        const saved = s.position
          ? `Saved${fix ? ` · you are ${formatMetres(distanceMetres(fix, s.position))} from it` : ''}`
          : 'Not saved yet';
        return `<li>
          <span><strong>${s.name}</strong><small>${saved}</small></span>
          <button data-action="save" data-id="${id}" ${fix ? '' : 'disabled'}>Save here</button>
        </li>`;
      })
      .join('');

    screen.innerHTML = `
      <div class="start-card setup-card">
        <h1>Route setup</h1>
        <p>Stand at each survey section and tap <b>Save here</b>. Positions stay on this phone.</p>
        <p class="gps">${gpsLine}</p>
        <ul class="setup-list">${rows}</ul>
        ${message ? `<p class="message">${message}</p>` : ''}
        <div class="choices">
          <button data-action="copy" class="primary">Copy positions</button>
          <button data-action="clear">Clear saved</button>
          <button data-action="close">Back</button>
        </div>
        <textarea readonly rows="3">${JSON.stringify(store.savedPositions())}</textarea>
      </div>`;
  }
}

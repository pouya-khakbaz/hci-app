// Builds the "eye" views.
//   handheld  -> one view filling the screen
//   cardboard -> two views side by side, one for each eye (decision D2)
//
// Each eye has four layers, back to front:
//   video        the live camera picture
//   world-layer  world-locked things: feature marker, pins, guidance arrow
//   hud          head-locked HTML panels and world-locked menus
//   reticle      the crosshair / gaze dot in the centre

export function createDisplay(appEl, mode) {
  appEl.innerHTML = '';
  appEl.classList.toggle('stereo', mode === 'cardboard');
  const count = mode === 'cardboard' ? 2 : 1;

  return Array.from({ length: count }, (_, i) => {
    const el = document.createElement('div');
    el.className = 'eye';
    el.dataset.eye = count === 1 ? 'single' : i === 0 ? 'left' : 'right';
    el.innerHTML = `
      <video playsinline muted autoplay></video>
      <div class="world-layer"></div>
      <div class="hud"></div>
      <div class="reticle"></div>`;
    appEl.appendChild(el);
    return {
      el,
      video: el.querySelector('video'),
      world: el.querySelector('.world-layer'),
      hud: el.querySelector('.hud'),
    };
  });
}

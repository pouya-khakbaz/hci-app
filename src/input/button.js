// Frame button input (UR5, decision D6).
//
// The glasses have one button on the frame. Here it is:
//   - handheld mode: the round on-screen button on the right, or the spacebar
//   - Cardboard mode: the Cardboard's button (it taps the screen), anywhere
//
// A short press  -> the option you are looking at, or else the screen's main action
// A hold (0.55 s) -> the screen's secondary action (Back, Next section, ...)
//
// In handheld mode you can also tap a HUD button directly.
// This file only turns raw input into commands on the bus.

const HOLD_MS = 550;

export function createButtonInput({ bus, mode, frameButtonEl, getActions, getGazeCommand }) {
  function press() {
    const command = getGazeCommand() ?? getActions().press;
    if (command) bus.send(command);
  }
  function hold() {
    const command = getActions().hold;
    if (command) bus.send(command);
  }

  // Tells a short press from a hold.
  let timer = null;
  function down() {
    if (timer) return;
    frameButtonEl?.classList.add('holding');
    timer = setTimeout(() => {
      timer = null;
      frameButtonEl?.classList.remove('holding');
      hold();
    }, HOLD_MS);
  }
  function up() {
    frameButtonEl?.classList.remove('holding');
    if (!timer) return; // the hold already happened
    clearTimeout(timer);
    timer = null;
    press();
  }
  function cancel() {
    frameButtonEl?.classList.remove('holding');
    clearTimeout(timer);
    timer = null;
  }

  if (mode === 'cardboard') {
    // The Cardboard button taps the screen: any touch counts.
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  } else {
    frameButtonEl.hidden = false;
    frameButtonEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      down();
    });
    frameButtonEl.addEventListener('pointerup', up);
    frameButtonEl.addEventListener('pointercancel', cancel);
    frameButtonEl.addEventListener('pointerleave', cancel);

    // Tapping a HUD button directly.
    document.addEventListener('click', (e) => {
      const target = e.target.closest('.hud [data-command]');
      if (target) bus.send(target.dataset.command);
    });
  }

  // Spacebar = frame button (desktop, and for facilitators with a keyboard).
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space') return;
    e.preventDefault();
    if (!e.repeat) down();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code !== 'Space') return;
    e.preventDefault();
    up();
  });
}

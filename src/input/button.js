// Frame button input (UR5, decision D6).
//
// The glasses have one button on the frame. Here it is:
//   - handheld mode: the round on-screen button on the right, or the spacebar
//   - Cardboard mode: the Cardboard's button (it taps the screen), anywhere
//   - either mode: a Bluetooth presentation clicker (see the keyboard part below)
//
// A short press  -> the option you are looking at, or else the screen's main action
// A hold (0.55 s) -> the screen's secondary action (Back, Next section, ...)
//
// In handheld mode you can also tap a HUD button directly.
// This file only turns raw input into commands on the bus.

const HOLD_MS = 550;

export function createButtonInput({
  bus,
  mode,
  frameButtonEl,
  getActions,
  getGazeCommand,
  arrowsAreFree = () => false, // true when the arrow keys are not needed for looking around
  onClickerKey, // called when a clicker key is used (to say "Clicker connected")
  onUnknownKey, // called with any other key (to help set up an unusual clicker)
}) {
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

  // Keyboard and Bluetooth clicker (UR5, decision D11).
  // A presentation clicker connects to the phone as a keyboard, so its two
  // buttons arrive as keys:
  //   forward key -> the frame button (short press, or hold)
  //   back key    -> the screen's secondary action (what a hold does)
  // Clickers send Page Down / Page Up, or the arrow keys; the team's A/B/C/D
  // remote sends volume up (C) / volume down (D). Spacebar and Enter
  // also work, for desktop testing and facilitators with a keyboard.
  window.addEventListener('keydown', (e) => {
    const role = keyRole(e.key);
    if (!role) {
      onUnknownKey?.(e.key);
      return;
    }
    e.preventDefault(); // stops scrolling, and stops Enter "clicking" a focused button
    onClickerKey?.(e.key);
    if (e.repeat) return;
    if (role === 'forward') down();
    else hold();
  });
  window.addEventListener('keyup', (e) => {
    if (keyRole(e.key) !== 'forward') return;
    e.preventDefault();
    up();
  });

  // Which clicker button a key is: 'forward', 'back' or null.
  function keyRole(key) {
    if (FORWARD_KEYS.includes(key)) return 'forward';
    if (BACK_KEYS.includes(key)) return 'back';
    // The arrow keys also look around on the desktop (no motion sensors),
    // so they only act as clicker buttons when the phone's sensors steer the view.
    if (arrowsAreFree() && FORWARD_ARROWS.includes(key)) return 'forward';
    if (arrowsAreFree() && BACK_ARROWS.includes(key)) return 'back';
    return null;
  }
}

// The team's Bluetooth remote (A/B/C/D buttons) sends its C button as
// "volume up" and its D button as "volume down", so C = frame button, D = Back.
// ('VolumeUp' / 'VolumeDown' are older names some browsers use for the same keys.)
const FORWARD_KEYS = [' ', 'Enter', 'PageDown', 'AudioVolumeUp', 'VolumeUp'];
const BACK_KEYS = ['PageUp', 'AudioVolumeDown', 'VolumeDown'];
const FORWARD_ARROWS = ['ArrowRight', 'ArrowDown'];
const BACK_ARROWS = ['ArrowLeft', 'ArrowUp'];

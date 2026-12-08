// Commands and the command bus.
//
// Every input (frame button, screen tap, keyboard, later voice and motion)
// is turned into a *command* such as "NEXT" or "SET_CATEGORY:steep-slope".
// Only the command bus is listened to, never the raw input. This is why the
// same app works with a Cardboard button, a laptop spacebar or a voice command.
//
// No DOM or Three.js here, so this file can be unit-tested and reused on a headset.

export const COMMANDS = [
  'SELECT', // choose the point under the crosshair (TARGETING)
  'REPORT', // start recording a barrier (UR3)
  'NEXT', // continue to the next step
  'BACK', // go back one step
  'MARK_CLEAR', // section checked, no barrier (UR6) - phase 5
  'SKIP', // skip / leave this section
  'PAUSE',
  'TOGGLE_OVERLAYS', // hide or show guidance overlays (UR2)
  'CONFIRM',
  'CANCEL',
  'SET_FOCUS', // + ":<focusId>"
  'SET_MISSION', // + ":<missionId>"
  'SET_CATEGORY', // + ":<categoryId>"
  'SET_SEVERITY', // + ":<severityId>"
  'EDIT', // + ":category" or ":details" (from PREVIEW, UR4)
  'TOGGLE_UNSURE',
  'OPEN_PAST', // + ":<route point id>": look at an earlier record's pin (D25)
  'STILL_THERE', // earlier barrier record: still there (D25)
  'CLEARED', // earlier barrier record: cleared (D25)
  'STILL_WORKING', // earlier accessible-feature record: still working (D25)
  'NOT_WORKING', // earlier accessible-feature record: not working (D25)
  'PASSED', // + ":<index>" from the GPS: walked past route points up to <index> (UR1, D22)
  'FINISH', // end the mission and see the summary (HTA 5)
  'MOVING', // from the motion input (TR6)
  'STOPPED',
];

// "SET_CATEGORY:steep-slope" -> { type: 'SET_CATEGORY', arg: 'steep-slope' }
export function parseCommand(text) {
  const [type, ...rest] = String(text).split(':');
  return { type, arg: rest.length ? rest.join(':') : null };
}

// A tiny publish/subscribe bus.
export function createBus() {
  const listeners = new Set();
  return {
    // send('NEXT') or send('SET_FOCUS:lighting') or send('SELECT', { hit })
    send(text, payload = null) {
      const { type, arg } = parseCommand(text);
      if (!COMMANDS.includes(type)) {
        console.warn('Unknown command ignored:', text);
        return;
      }
      for (const fn of listeners) fn({ type, arg, payload });
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

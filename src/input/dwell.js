// Look-and-wait ("dwell") selection for the Cardboard viewer (UR5, decision D12).
//
// Look at a button and keep looking: a ring fills around the gaze dot, and
// when it is full the button is chosen, with no button press needed. When
// choosing a feature (TARGETING) there is no button to look at, so holding
// your head still with the barrier in the circle selects it instead.
//
// Two rules stop it choosing things by accident:
//   1. Look away first. After something is chosen, or a new screen opens,
//      nothing fills until the gaze has moved: off the button, onto another
//      button, or (when holding still) by more than a few degrees. A menu that
//      happens to open with a button under the gaze dot does not choose it.
//   2. Steady means steady. When holding still selects, moving the head more
//      than `tolerance` degrees starts the wait again.
//
// Pure logic: no DOM, so it is unit-tested in tests/dwell.test.js.

import { angleDiff } from '../world/orientation.js';

const RESET = Symbol('reset'); // "nothing seen since the last choice or new screen"

export function createDwell({ dwellMs = 1500, tolerance = 3 } = {}) {
  let armed = false; // rule 1: has the gaze moved since the last choice?
  let target = RESET; // the command being looked at (or null for nothing)
  let start = 0; // when looking at it began
  let startPose = null; // head direction then (only when holding still selects)

  // After a choice, or when a new screen opens.
  function reset() {
    armed = false;
    target = RESET;
    startPose = null;
  }

  return {
    // Call every frame.
    //   command: what is being looked at ('SET_FOCUS:lighting', 'SELECT', ...) or null
    //   now:     the time in milliseconds
    //   pose:    { yaw, pitch } when holding still is what selects, otherwise leave out
    //   ms:      how long to wait for this target
    // Returns { fire: the command to send now or null, progress: 0 to 1 for the ring }.
    update(command, now, { pose = null, ms = dwellMs } = {}) {
      const moved = pose && startPose && headMoved(pose, startPose, tolerance);

      if (command == null) {
        armed = true;
        target = null;
        return { fire: null, progress: 0 };
      }
      if (command !== target || moved) {
        if (target !== RESET || moved) armed = true; // the gaze moved: rule 1 is met
        target = command;
        start = now;
        startPose = pose;
        return { fire: null, progress: 0 };
      }
      if (!armed) return { fire: null, progress: 0 };

      const progress = Math.min(1, (now - start) / ms);
      if (progress < 1) return { fire: null, progress };
      reset(); // chosen: look away before the next one
      return { fire: command, progress: 1 };
    },

    reset,
  };
}

function headMoved(a, b, tolerance) {
  return Math.abs(angleDiff(a.yaw, b.yaw)) > tolerance || Math.abs(a.pitch - b.pitch) > tolerance;
}

// Tests for look-and-wait selection (src/input/dwell.js, decision D12).
import { describe, it, expect } from 'vitest';
import { createDwell } from '../src/input/dwell.js';

// Feeds the same target every 100 ms from `from` to `to` and returns what fired.
function look(dwell, command, from, to, options) {
  const fired = [];
  for (let t = from; t <= to; t += 100) {
    const { fire } = dwell.update(command, t, typeof options === 'function' ? options(t) : options);
    if (fire) fired.push({ fire, t });
  }
  return fired;
}

describe('look-and-wait', () => {
  it('chooses a button after looking at it for the dwell time', () => {
    const dwell = createDwell({ dwellMs: 1500 });
    dwell.update(null, 0); // looking at nothing first
    const fired = look(dwell, 'NEXT', 100, 2000);
    expect(fired).toEqual([{ fire: 'NEXT', t: 1600 }]);
  });

  it('reports progress for the ring', () => {
    const dwell = createDwell({ dwellMs: 1000 });
    dwell.update(null, 0);
    dwell.update('NEXT', 0);
    expect(dwell.update('NEXT', 500).progress).toBeCloseTo(0.5);
  });

  it('starts again when the gaze moves to another button', () => {
    const dwell = createDwell({ dwellMs: 1500 });
    dwell.update(null, 0);
    look(dwell, 'SET_SEVERITY:minor', 0, 1000);
    const fired = look(dwell, 'SET_SEVERITY:blocked', 1100, 3000);
    expect(fired).toEqual([{ fire: 'SET_SEVERITY:blocked', t: 2600 }]);
  });

  it('does not choose a button that was under the gaze when the screen opened', () => {
    const dwell = createDwell({ dwellMs: 1500 });
    dwell.reset(); // new screen
    expect(look(dwell, 'NEXT', 0, 5000)).toEqual([]);
    // Look away and back: now it works.
    dwell.update(null, 5100);
    expect(look(dwell, 'NEXT', 5200, 7000)).toEqual([{ fire: 'NEXT', t: 6700 }]);
  });

  it('needs the gaze to move again before choosing a second time', () => {
    const dwell = createDwell({ dwellMs: 1000 });
    dwell.update(null, 0);
    expect(look(dwell, 'TOGGLE_UNSURE', 0, 5000)).toHaveLength(1);
  });

  it('selects a feature by holding the head still', () => {
    const dwell = createDwell({ tolerance: 3 });
    dwell.reset(); // TARGETING just opened
    // Turn towards the barrier (more than 3 degrees), then hold still.
    dwell.update('SELECT', 0, { pose: { yaw: 0, pitch: 0 }, ms: 2000 });
    dwell.update('SELECT', 100, { pose: { yaw: 10, pitch: 0 }, ms: 2000 });
    const fired = look(dwell, 'SELECT', 200, 3000, (t) => ({ pose: { yaw: 10 + (t % 200 ? 1 : 0), pitch: -1 }, ms: 2000 }));
    expect(fired).toEqual([{ fire: 'SELECT', t: 2100 }]);
  });

  it('starts the wait again when the head moves while selecting', () => {
    const dwell = createDwell({ tolerance: 3 });
    dwell.update(null, 0);
    look(dwell, 'SELECT', 0, 1500, { pose: { yaw: 0, pitch: 0 }, ms: 2000 });
    // A 5 degree turn restarts the 2 seconds.
    const fired = look(dwell, 'SELECT', 1600, 4000, { pose: { yaw: 5, pitch: 0 }, ms: 2000 });
    expect(fired).toEqual([{ fire: 'SELECT', t: 3600 }]);
  });

  it('does not select when the screen opened with the head already still', () => {
    const dwell = createDwell();
    dwell.reset();
    expect(look(dwell, 'SELECT', 0, 5000, { pose: { yaw: 0, pitch: 0 }, ms: 2000 })).toEqual([]);
  });
});

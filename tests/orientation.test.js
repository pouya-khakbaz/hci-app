import { describe, it, expect } from 'vitest';
import { cameraDirection, angleDiff } from '../src/world/orientation.js';

const close = (a, b) => expect(Math.abs(a - b)).toBeLessThan(0.001);

describe('cameraDirection', () => {
  it('phone upright, screen facing you: camera looks straight ahead', () => {
    const d = cameraDirection(0, 90, 0);
    close(d.yaw, 0);
    close(d.pitch, 0);
  });

  it('turning left (alpha +90) means the camera looks 90 degrees to the left', () => {
    close(cameraDirection(90, 90, 0).yaw, 270);
  });

  it('tilting the top of the phone away makes the camera look up', () => {
    close(cameraDirection(0, 120, 0).pitch, 30);
  });

  it('works when the phone is held sideways (landscape, as in Cardboard)', () => {
    const d = cameraDirection(0, 0, -90);
    close(d.pitch, 0);
    close(d.yaw, 90);
  });

  it('phone flat on a table: camera looks at the floor', () => {
    close(cameraDirection(0, 0, 0).pitch, -90);
  });
});

describe('angleDiff', () => {
  it('takes the short way round', () => {
    expect(angleDiff(10, 350)).toBe(20);
    expect(angleDiff(350, 10)).toBe(-20);
    expect(angleDiff(90, 0)).toBe(90);
  });
});

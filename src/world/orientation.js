// Which way is the phone's back camera looking?
//
// The browser's `deviceorientation` event gives three angles (alpha, beta,
// gamma). They are awkward to use directly: when the phone is held upright
// (as in a Cardboard viewer) they can suddenly jump. So we turn them into the
// direction the camera points, which does not jump, and read two angles from it:
//
//   yaw   = compass-style heading, 0-360 degrees, increases when you turn right
//   pitch = up/down, + when you look up, - when you look down
//
// The maths follows the rotation matrix in the W3C DeviceOrientation spec.
// World axes: x = east, y = north, z = up. The back camera looks along the
// phone's -z axis (out of the back of the phone).
//
// Pure maths: no DOM, so it is unit-tested in tests/orientation.test.js.

const RAD = Math.PI / 180;

export function cameraDirection(alpha, beta, gamma) {
  const cA = Math.cos(alpha * RAD), sA = Math.sin(alpha * RAD);
  const cB = Math.cos(beta * RAD), sB = Math.sin(beta * RAD);
  const cG = Math.cos(gamma * RAD), sG = Math.sin(gamma * RAD);

  // Third column of the rotation matrix = the phone's z axis in world axes.
  // The camera looks the opposite way, so we flip the signs.
  const x = -(cA * sG + sA * sB * cG);
  const y = -(sA * sG - cA * sB * cG);
  const z = -(cB * cG);

  return {
    yaw: wrap360(Math.atan2(x, y) / RAD),
    pitch: Math.asin(Math.max(-1, Math.min(1, z))) / RAD,
  };
}

// Keep an angle in 0..360
export function wrap360(deg) {
  return ((deg % 360) + 360) % 360;
}

// Shortest signed difference between two headings, in -180..180.
// Example: angleDiff(10, 350) = 20 (turn 20 degrees right).
export function angleDiff(to, from) {
  return ((((to - from) % 360) + 540) % 360) - 180;
}

// GPS maths: distance and direction between two positions on the Earth.
// Positions are { lat, lng } in degrees (what the phone's GPS gives).
// Pure maths, no DOM: tested in tests/geo.test.js.

const EARTH_RADIUS_M = 6371000;
const RAD = Math.PI / 180;

// Straight-line distance in metres (the "haversine" formula).
export function distanceMetres(a, b) {
  const dLat = (b.lat - a.lat) * RAD;
  const dLng = (b.lng - a.lng) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

// Compass direction from a to b: 0 = north, 90 = east, 180 = south, 270 = west.
export function bearingDegrees(a, b) {
  const y = Math.sin((b.lng - a.lng) * RAD) * Math.cos(b.lat * RAD);
  const x =
    Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) - Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((b.lng - a.lng) * RAD);
  return ((Math.atan2(y, x) / RAD) % 360 + 360) % 360;
}

// How close counts as "arrived". GPS on a phone is usually accurate to
// 5-15 metres, so the circle grows a little when the fix is poor (up to 25 m).
export function arrivalRadius(accuracy) {
  return Math.min(Math.max(12, accuracy ?? 12), 25);
}

// Distances written in full, rounded so they don't flicker (CLAUDE.md Section 7).
export function formatMetres(m) {
  if (m < 20) return `${Math.max(1, Math.round(m))} metres`;
  if (m < 1000) return `${Math.round(m / 5) * 5} metres`;
  return `${(m / 1000).toFixed(1)} kilometres`;
}

// Route tracking (decision D22, UR1): keep the volunteer on the planned route.
//
// The survey points planned by the research team are checkpoints along the
// route, not places to stop. The volunteer walks the route; the arrow points
// to the next point; when they pass it, the next one is shown. They can
// report a barrier anywhere along the way.
//
// Why "passing" is not just "within X metres": the points are often only
// 10-25 metres apart, and phone GPS is often wrong by 5-30 metres. So a
// point counts as passed when either
//   (a) you are close to it, or
//   (b) you are on the next stretch of the route and already closer to the
//       point after it (you walked past it, or GPS never saw you right at it).
// Several points can be passed at once (points 5 metres apart, say).
// Readings worse than POOR_GPS_METRES never move you on, so one bad
// reading can't skip half the route.
//
// Pure maths: no DOM, so it is unit-tested in tests/tracking.test.js.

import { distanceMetres, bearingDegrees } from './geo.js';

export const POOR_GPS_METRES = 30; // worse than this: show it, but don't move on
export const OFF_ROUTE_METRES = 20; // further than this from the route line: "off the route"

// How close counts as "at the point": a bit wider when the GPS is less sure.
export function passRadius(accuracy) {
  return Math.min(Math.max(8, accuracy ?? 8), 15);
}

// Further than this from the route counts as off it (never less than the GPS error).
export function offRouteLimit(accuracy) {
  return Math.max(OFF_ROUTE_METRES, accuracy ?? 0);
}

// Distance in metres from position f to the straight stretch a -> b,
// and how far along it f is (t: 0 = at a, 1 = at b, can be < 0 or > 1).
// Uses a flat map around f: fine for stretches of a few hundred metres.
export function distanceToStretch(f, a, b) {
  const metresPerDegLat = 111320;
  const metresPerDegLng = 111320 * Math.cos((f.lat * Math.PI) / 180);
  const xy = (p) => [(p.lng - f.lng) * metresPerDegLng, (p.lat - f.lat) * metresPerDegLat]; // f is (0, 0)
  const [ax, ay] = xy(a);
  const [bx, by] = xy(b);
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : (-ax * dx - ay * dy) / lengthSquared;
  const tc = Math.min(1, Math.max(0, t));
  return { distance: Math.hypot(ax + tc * dx, ay + tc * dy), t };
}

// Has the volunteer passed points[index]? (rules (a) and (b) above)
function hasPassed(points, index, fix) {
  const point = points[index];
  if (distanceMetres(fix, point) <= passRadius(fix.accuracy)) return true; // (a)
  const after = points[index + 1];
  if (!after) return false; // the last point must be reached, rule (a)
  const onNextStretch = distanceToStretch(fix, point, after).distance <= offRouteLimit(fix.accuracy);
  return onNextStretch && distanceMetres(fix, after) < distanceMetres(fix, point); // (b)
}

// Move along the route: returns the index of the next point still to pass
// (points.length once every point is passed). points = [{ lat, lng }].
export function advanceAlongRoute(points, index, fix) {
  if (!fix || fix.accuracy > POOR_GPS_METRES) return index;
  let next = index;
  while (next < points.length && hasPassed(points, next, fix)) next += 1;
  return next;
}

// Everything the guidance card and arrow need, or null without a GPS fix.
//   distance, bearing  to the next point
//   offRoute           metres from the route line (null while heading to the start)
//   onTrack            false when further than offRouteLimit from the route
//   toStart            true while heading for the first point
export function routeStatus(points, index, fix) {
  if (!fix || index >= points.length) return null;
  const next = points[index];
  const status = {
    distance: distanceMetres(fix, next),
    bearing: bearingDegrees(fix, next),
    accuracy: fix.accuracy,
    toStart: index === 0,
    offRoute: null,
    onTrack: true,
  };
  if (index > 0) {
    // The stretch you should be on, and the one after (you may be early).
    const stretches = [[points[index - 1], next]];
    if (points[index + 1]) stretches.push([next, points[index + 1]]);
    status.offRoute = Math.min(...stretches.map(([a, b]) => distanceToStretch(fix, a, b).distance));
    status.onTrack = status.offRoute <= offRouteLimit(fix.accuracy);
  }
  return status;
}

// Index of the route point nearest to a position (an observation is filed
// under it, TR2), or -1 if no point has a position.
export function nearestPoint(points, position) {
  let best = -1;
  let bestDistance = Infinity;
  points.forEach((p, i) => {
    if (!p) return;
    const d = distanceMetres(position, p);
    if (d < bestDistance) [best, bestDistance] = [i, d];
  });
  return best;
}

// D25 (HTA 3.2 "View past records"): an earlier record close enough to show
// as a pin on the feature, or null.
//   sections:   the route's sections, in route order (some have a pastRecord)
//   points:     their GPS positions (same order), or null without positions
//   nextIndex:  the next point to pass
//   fix:        the GPS reading, or null
//   categories: the focus's categories: only records the volunteer can judge
//               in this focus are shown (a lift is not a Lighting record)
//   answered:   route point ids already checked in this mission
// With GPS: the nearest record within PAST_RECORD_METRES. Without GPS (demo
// mode, indoors): the record at the point the volunteer is heading for.
export const PAST_RECORD_METRES = 30;
export function findPastRecord({ sections, points, nextIndex, fix, categories, answered = [] }) {
  const usable = (s) =>
    s?.pastRecord && !answered.includes(s.id) && categories.some((c) => c.id === s.pastRecord.category);
  if (!fix || !points) {
    const next = sections[nextIndex];
    return usable(next) ? next : null;
  }
  let best = null;
  let bestDistance = PAST_RECORD_METRES;
  sections.forEach((s, i) => {
    if (!usable(s) || !points[i]) return;
    const d = distanceMetres(fix, points[i]);
    if (d <= bestDistance) [best, bestDistance] = [s, d];
  });
  return best;
}

// Tests for route tracking (src/core/tracking.js, decision D22).
import { describe, it, expect } from 'vitest';
import { advanceAlongRoute, routeStatus, nearestPoint, distanceToStretch, passRadius, findPastRecord } from '../src/core/tracking.js';
import { destinationPoint, distanceMetres } from '../src/core/geo.js';

// A test route on campus: north 20 m, north 20 m again, then east 20 m.
const start = { lat: 51.3798, lng: -2.3288 };
const p0 = start;
const p1 = destinationPoint(p0, 0, 20);
const p2 = destinationPoint(p1, 0, 20);
const p3 = destinationPoint(p2, 90, 20);
const route = [p0, p1, p2, p3];

// A GPS reading: `metres` from `from` in compass direction `bearing`.
const at = (from, bearing, metres, accuracy = 5) => ({ ...destinationPoint(from, bearing, metres), accuracy });

describe('passing survey points', () => {
  it('a point close by is passed', () => {
    expect(advanceAlongRoute(route, 0, at(p0, 90, 3))).toBe(1);
  });

  it('a point far ahead is not passed', () => {
    expect(advanceAlongRoute(route, 1, at(p0, 0, 5))).toBe(1); // 15 m short of point 2
  });

  it('a point missed by the GPS is passed once you are on the next stretch, nearer the point after it', () => {
    // Never closer than 12 m to p1 (outside the 8 m circle), but now 6 m from p2 on the stretch p1 -> p2.
    expect(advanceAlongRoute(route, 1, at(p2, 180, 6))).toBe(3); // p1, and p2 is within 8 m too
    expect(advanceAlongRoute(route, 1, at(p1, 0, 11))).toBe(2); // past p1, nearer p2 (9 m away: not yet passed)
  });

  it('several close points are passed at once', () => {
    const close = [p0, destinationPoint(p0, 0, 4), destinationPoint(p0, 0, 7), p2];
    expect(advanceAlongRoute(close, 0, at(p0, 0, 4))).toBe(3);
  });

  it('a poor GPS reading never moves you on', () => {
    expect(advanceAlongRoute(route, 0, { ...p0, accuracy: 45 })).toBe(0);
    expect(advanceAlongRoute(route, 0, null)).toBe(0);
  });

  it('the last point must be reached', () => {
    expect(advanceAlongRoute(route, 3, at(p3, 270, 12))).toBe(3);
    expect(advanceAlongRoute(route, 3, at(p3, 270, 4))).toBe(4); // route done
  });

  it('the circle is wider when the GPS is less sure, up to 15 m', () => {
    expect(passRadius(3)).toBe(8);
    expect(passRadius(12)).toBe(12);
    expect(passRadius(28)).toBe(15);
  });
});

describe('on track or off the route', () => {
  it('on the route line: on track, with distance and direction to the next point', () => {
    const s = routeStatus(route, 2, at(p1, 0, 10));
    expect(s.onTrack).toBe(true);
    expect(s.offRoute).toBeLessThan(1);
    expect(s.distance).toBeCloseTo(10, 0);
    expect(s.bearing).toBeCloseTo(0, 0); // north
  });

  it('35 m to the side: off the route', () => {
    const s = routeStatus(route, 2, at(p1, 270, 35));
    expect(s.onTrack).toBe(false);
    expect(s.offRoute).toBeCloseTo(35, 0);
  });

  it('heading for the start is never "off the route"', () => {
    const s = routeStatus(route, 0, at(p0, 180, 100));
    expect(s.toStart).toBe(true);
    expect(s.onTrack).toBe(true);
    expect(s.offRoute).toBe(null);
  });

  it('nothing to show without GPS or after the last point', () => {
    expect(routeStatus(route, 1, null)).toBe(null);
    expect(routeStatus(route, 4, at(p3, 0, 1))).toBe(null);
  });
});

describe('helpers', () => {
  it('distance to a stretch of path', () => {
    const r = distanceToStretch(at(p0, 90, 10), p0, p1); // 10 m east of the start of a north-going stretch
    expect(r.distance).toBeCloseTo(10, 0);
    expect(r.t).toBeCloseTo(0, 1);
    expect(distanceToStretch(p2, p0, p1).distance).toBeCloseTo(distanceMetres(p1, p2), 0); // beyond the end
  });

  it('finds the nearest route point', () => {
    expect(nearestPoint(route, at(p3, 180, 3))).toBe(3);
    expect(nearestPoint([], p0)).toBe(-1);
  });
});

describe('earlier records nearby (D25)', () => {
  const lift = { id: 'b', pastRecord: { category: 'lift', kind: 'feature' } };
  const sections = [{ id: 'a' }, lift, { id: 'c' }];
  const stepFree = [{ id: 'lift' }, { id: 'obstruction' }];
  const lighting = [{ id: 'broken-light' }];
  const base = { sections, points: [p0, p1, p2], nextIndex: 0, categories: stepFree };

  it('shows a record within 30 metres', () => {
    expect(findPastRecord({ ...base, fix: at(p1, 90, 10) })).toBe(lift);
  });

  it('not when far away', () => {
    expect(findPastRecord({ ...base, fix: at(p1, 90, 45) })).toBe(null);
  });

  it('not when it was already checked, or the focus cannot judge it', () => {
    expect(findPastRecord({ ...base, fix: at(p1, 90, 5), answered: ['b'] })).toBe(null);
    expect(findPastRecord({ ...base, fix: at(p1, 90, 5), categories: lighting })).toBe(null);
  });

  it('without GPS: the record at the point you are heading for', () => {
    expect(findPastRecord({ ...base, fix: null, nextIndex: 1 })).toBe(lift);
    expect(findPastRecord({ ...base, fix: null, nextIndex: 0 })).toBe(null);
  });
});

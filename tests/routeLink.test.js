// Tests for route links (src/core/routeLink.js, decision D23).
import { describe, it, expect } from 'vitest';
import { encodeRoute, decodeRoute, routeFromHash, routeLink } from '../src/core/routeLink.js';

const route = {
  name: 'Bus stop to the Library',
  points: [
    { id: 'point-mxark3ew-xcl3', name: 'Survey point 1', note: '', lat: 51.37981, lng: -2.328777 },
    { id: 'lift-entrance', name: 'Lift entrance', note: 'Orange barrier – look left', lat: 51.379676, lng: -2.328817 },
    { id: 'point-mxarkh47-lhx0', name: 'Survey point 3', note: '', lat: 51.379705, lng: -2.329155 },
  ],
};

describe('route links', () => {
  it('a route survives the trip through a link', () => {
    const back = decodeRoute(encodeRoute(route));
    expect(back.name).toBe('Bus stop to the Library');
    expect(back.points.map((p) => [p.name, p.note, p.lat, p.lng])).toEqual(
      route.points.map((p) => [p.name, p.note, p.lat, p.lng]),
    );
  });

  it('keeps meaningful ids and makes up stable ones for the rest', () => {
    const back = decodeRoute(encodeRoute(route));
    expect(back.points[1].id).toBe('lift-entrance'); // keeps its suggested categories
    expect(back.points[0].id).toMatch(/^pt1-/);
    expect(decodeRoute(encodeRoute(back)).points.map((p) => p.id)).toEqual(back.points.map((p) => p.id));
  });

  it('is short enough for a QR code: 20 points in well under 1000 characters', () => {
    const points = Array.from({ length: 20 }, (_, i) => ({
      id: `point-x${i}`,
      name: `Survey point ${i + 1}`,
      note: '',
      lat: 51.3798 - i * 0.0001,
      lng: -2.3288 - i * 0.0001,
    }));
    expect(encodeRoute({ name: 'Test', points }).length).toBeLessThan(700);
  });

  it('reads the route from a page address', () => {
    const link = routeLink('https://example.github.io/hci-app/#old', route);
    expect(link.startsWith('https://example.github.io/hci-app/#route=')).toBe(true);
    expect(routeFromHash(new URL(link).hash).points).toHaveLength(3);
    expect(routeFromHash('#something-else')).toBe(null);
  });

  it('rejects broken or impossible links', () => {
    expect(decodeRoute('not-a-route')).toBe(null);
    expect(decodeRoute(btoa(JSON.stringify({ v: 1, n: 'x', p: [] })))).toBe(null);
    expect(decodeRoute(btoa(JSON.stringify({ v: 1, n: 'x', p: [[95000000, 0]] })))).toBe(null);
  });
});

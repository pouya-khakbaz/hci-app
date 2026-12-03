import { describe, it, expect } from 'vitest';
import { distanceMetres, bearingDegrees, arrivalRadius, formatMetres, destinationPoint, practiceRoute } from '../src/core/geo.js';
import { meanLuma, describeLight } from '../src/core/light.js';

describe('GPS maths', () => {
  const a = { lat: 51.38, lng: -2.33 };

  it('measures distance in metres', () => {
    // 0.001 degrees of latitude is about 111 metres.
    expect(distanceMetres(a, { lat: 51.381, lng: -2.33 })).toBeCloseTo(111.2, 0);
    expect(distanceMetres(a, a)).toBe(0);
  });

  it('gives compass bearings', () => {
    expect(bearingDegrees(a, { lat: 51.381, lng: -2.33 })).toBeCloseTo(0, 1); // north
    expect(bearingDegrees(a, { lat: 51.38, lng: -2.329 })).toBeCloseTo(90, 0); // east
    expect(bearingDegrees(a, { lat: 51.379, lng: -2.33 })).toBeCloseTo(180, 1); // south
    expect(bearingDegrees(a, { lat: 51.38, lng: -2.331 })).toBeCloseTo(270, 0); // west
  });

  it('walks to a destination point', () => {
    const p = destinationPoint(a, 90, 100); // 100 metres east
    expect(distanceMetres(a, p)).toBeCloseTo(100, 1);
    expect(bearingDegrees(a, p)).toBeCloseTo(90, 0);
  });

  it('lays out a practice route around the start', () => {
    const sections = [
      { id: 's1', demoBearing: 0, demoDistance: 40 },
      { id: 's2', demoBearing: -60, demoDistance: 60 },
    ];
    const route = practiceRoute(a, 180, sections); // facing south at the start
    expect(distanceMetres(a, route.s1)).toBeCloseTo(40, 1);
    expect(bearingDegrees(a, route.s1)).toBeCloseTo(180, 0);
    expect(distanceMetres(route.s1, route.s2)).toBeCloseTo(60, 1);
    expect(bearingDegrees(route.s1, route.s2)).toBeCloseTo(120, 0); // 60 degrees to the left of south
  });

  it('arrival circle grows with poor GPS, within limits', () => {
    expect(arrivalRadius(5)).toBe(12);
    expect(arrivalRadius(18)).toBe(18);
    expect(arrivalRadius(60)).toBe(25);
  });

  it('writes distances in full', () => {
    expect(formatMetres(4.4)).toBe('4 metres');
    expect(formatMetres(37)).toBe('35 metres');
    expect(formatMetres(1500)).toBe('1.5 kilometres');
  });
});

describe('light level', () => {
  const image = (r, g, b) => new Uint8ClampedArray([r, g, b, 255, r, g, b, 255]);

  it('is 0 for black and 1 for white', () => {
    expect(meanLuma(image(0, 0, 0))).toBe(0);
    expect(meanLuma(image(255, 255, 255))).toBeCloseTo(1, 5);
  });

  it('names the bands', () => {
    expect(describeLight(0.1)).toBe('Dark');
    expect(describeLight(0.3)).toBe('Dim');
    expect(describeLight(0.7)).toBe('Bright');
    expect(describeLight(null)).toBe('No camera');
  });
});

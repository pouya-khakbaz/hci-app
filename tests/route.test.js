// Tests for planned routes (src/core/route.js, D15) and the data the phone sends (D14).
import { describe, it, expect } from 'vitest';
import { applyRoute, PLANNED_MISSION_ID } from '../src/core/route.js';
import { createStore } from '../src/core/store.js';
import sectionsData from '../src/data/sections.json';
import focuses from '../src/data/focuses.json';

const route = {
  name: 'Test route',
  points: [
    { id: 'lift-entrance', name: 'Lift entrance', note: '', lat: 51.3795, lng: -2.3272 },
    { id: 'new-point', name: 'Library steps', note: 'Look at the handrail', lat: 51.3789, lng: -2.3268 },
  ],
};

describe('planned route', () => {
  it('leaves the built-in route alone when nothing is planned', () => {
    expect(applyRoute(sectionsData, null)).toBe(sectionsData);
    expect(applyRoute(sectionsData, { points: [] })).toBe(sectionsData);
  });

  it('turns the planned points into one mission, in order', () => {
    const data = applyRoute(sectionsData, route);
    expect(data.missions).toHaveLength(1);
    expect(data.missions[0].id).toBe(PLANNED_MISSION_ID);
    expect(data.missions[0].name).toBe('Test route');
    expect(data.missions[0].sectionIds).toEqual(['lift-entrance', 'new-point']);
    expect(data.sections.map((s) => s.id)).toEqual(['lift-entrance', 'new-point']);
  });

  it('keeps a known section’s suggested categories, with the planned position', () => {
    const lift = applyRoute(sectionsData, route).sections[0];
    expect(lift.suggested['step-free']).toBe('obstruction'); // the hero example still works
    expect(lift.position).toEqual({ lat: 51.3795, lng: -2.3272 });
    expect(lift.name).toBe('Lift entrance');
  });

  it('gives a new point simple defaults and no suggested category', () => {
    const point = applyRoute(sectionsData, route).sections[1];
    expect(point.suggested).toEqual({});
    expect(point.detail).toBe('Look at the handrail');
    expect(point.instruction).toBe('Head to Library steps');
  });

  it('places the points on the schematic map, north up', () => {
    const [a, b] = applyRoute(sectionsData, route).sections;
    expect(a.map[1]).toBeLessThan(b.map[1]); // the lift is further north, so higher on the map
    for (const s of [a, b]) {
      expect(s.map[0]).toBeGreaterThanOrEqual(0);
      expect(s.map[0]).toBeLessThanOrEqual(120);
    }
  });

  it('planned positions win over positions saved on the phone', () => {
    const storage = fakeStorage({ 'streetsmart:positions': { 'lift-entrance': { lat: 1, lng: 1, accuracy: 5 } } });
    const store = createStore({ focuses, sectionsData: applyRoute(sectionsData, route), storage });
    expect(store.getSection('lift-entrance').position).toEqual({ lat: 51.3795, lng: -2.3272 });
  });
});

describe('data for the research team', () => {
  it('a snapshot has observations, checked sections and finished missions, and nothing personal', () => {
    const store = createStore({ focuses, sectionsData, storage: null, now: () => 1000 });
    store.addObservation({ sectionId: 'lift-entrance', category: 'obstruction' });
    store.markSectionChecked('lift-entrance');
    store.recordMissionRun({ missionId: 'm', passed: ['lift-entrance'], pointsInRoute: 1, observationIds: [] });
    const snap = store.snapshot();
    expect(Object.keys(snap).sort()).toEqual(['checkedSections', 'missionRuns', 'observations']);
    expect(snap.observations).toHaveLength(1);
    expect(snap.checkedSections).toEqual(['lift-entrance']);
    expect(snap.missionRuns[0].finishedAt).toBe(1000);
  });

  it('tells listeners about every change, so the phone can send it', () => {
    const store = createStore({ focuses, sectionsData, storage: null });
    let changes = 0;
    store.onChange(() => changes++);
    store.addObservation({ sectionId: 'x' });
    store.markSectionChecked('x');
    expect(changes).toBe(2);
  });
});

function fakeStorage(initial = {}) {
  const data = Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)]));
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = v), removeItem: (k) => delete data[k] };
}

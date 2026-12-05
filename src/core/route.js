// Planned route -> mission (decision D15).
//
// The research team plans a route on the planner page (planner.html) on
// their computer: an ordered list of survey points, each with a name and a
// GPS position. The phone loads it when the app opens and turns it into the
// mission the volunteer follows (TR1, UR1).
//
// A point whose id matches a section in sections.json keeps that section's
// details (e.g. the suggested categories for the lift entrance, the hero
// example). New points get simple defaults and no suggested category, so the
// volunteer chooses the category themselves.
//
// Pure logic: no DOM, so it is unit-tested in tests/route.test.js.

import { distanceMetres } from './geo.js';

export const PLANNED_MISSION_ID = 'planned-route';
const WALKING_METRES_PER_MINUTE = 70; // a slow walk, with time to look around
const MINUTES_PER_SECTION = 2; // stopping to survey

// route = { name, points: [{ id, name, note, lat, lng }] } or null.
// Returns sections data in the same shape as sections.json.
export function applyRoute(sectionsData, route) {
  const points = (route?.points ?? []).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  if (points.length === 0) return sectionsData;

  const known = new Map(sectionsData.sections.map((s) => [s.id, s]));
  const map = schematicPositions(points);
  const base = sectionsData.missions[0] ?? {};

  const sections = points.map((p, i) => {
    const existing = known.get(p.id);
    return {
      // Defaults for a new point...
      instruction: `Head to ${p.name}`,
      detail: p.note || '',
      demoBearing: 0,
      demoDistance: 50,
      suggested: {},
      // ...the built-in section's details if it is one we know...
      ...existing,
      // ...and the planned name, note, position and map spot always win.
      id: p.id,
      name: p.name,
      ...(p.note ? { detail: p.note } : {}),
      checked: false,
      planned: true, // its position comes from the planner and wins over one saved on a phone
      position: { lat: p.lat, lng: p.lng },
      map: map[i],
    };
  });

  let metres = 0;
  for (let i = 1; i < points.length; i++) metres += distanceMetres(points[i - 1], points[i]);

  const mission = {
    id: PLANNED_MISSION_ID,
    name: route.name || 'Planned route',
    focusIds: base.focusIds ?? ['step-free', 'tactile', 'lighting'],
    sectionIds: points.map((p) => p.id),
    estMinutes: Math.max(1, Math.round(metres / WALKING_METRES_PER_MINUTE + points.length * MINUTES_PER_SECTION)),
    constraint: `${Math.round(metres)} metres, planned by the research team`,
  };

  // Only the planned points are shown: the built-in example sections would
  // appear in the wrong places on the map.
  return { ...sectionsData, sections, missions: [mission] };
}

// Fit the points into the schematic map on the phone (a 120 x 100 box),
// keeping north up and the real shape of the route.
function schematicPositions(points) {
  const lat0 = (points.reduce((sum, p) => sum + p.lat, 0) / points.length) * (Math.PI / 180);
  const xy = points.map((p) => [p.lng * Math.cos(lat0), p.lat]);
  const xs = xy.map((q) => q[0]);
  const ys = xy.map((q) => q[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const box = 76; // leave a margin for the labels
  return xy.map(([x, y]) => [
    Math.round(14 + ((x - minX) / span) * box + (box - ((maxX - minX) / span) * box) / 2),
    Math.round(90 - ((y - minY) / span) * box - (box - ((maxY - minY) / span) * box) / 2),
  ]);
}

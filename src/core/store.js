// Data store: focuses, sections, missions and the observations the volunteer makes.
//
// Everything stays on the device (CLAUDE.md Section 11): there is no server.
// Observations are kept in memory and copied to localStorage so they survive
// a page reload. Review status is simulated (TR4).
//
// `storage` is passed in so tests can use a fake one instead of localStorage.

const STORAGE_KEY = 'streetsmart:v1';
const POSITIONS_KEY = 'streetsmart:positions';

export const SEVERITIES = [
  { id: 'minor', label: 'Minor' },
  { id: 'passable', label: 'Passable with care' },
  { id: 'blocked', label: 'Path blocked' },
];

export function createStore({ focuses, sectionsData, storage = null, now = () => Date.now() }) {
  const saved = load(storage, STORAGE_KEY);

  // GPS positions of sections, saved on the route with the setup screen
  // ({ sectionId: { lat, lng, accuracy } }). They override sections.json.
  const positions = load(storage, POSITIONS_KEY);

  // A section with its position filled in (or null if none is known yet).
  function withPosition(s) {
    return s ? { ...s, position: positions[s.id] ?? s.position ?? null } : null;
  }

  // TR3: observation data model.
  // { id, sectionId, focusId, category, severity, unsure, pose, time, status }
  const observations = saved.observations ?? [];
  const checkedIds = new Set(saved.checkedIds ?? []);

  function persist() {
    write(storage, STORAGE_KEY, { observations, checkedIds: [...checkedIds] });
  }

  return {
    focuses,
    getFocus: (id) => focuses.find((f) => f.id === id) ?? null,
    getSection: (id) => withPosition(sectionsData.sections.find((s) => s.id === id)),

    // Route setup (facilitator): remember where a section is.
    saveSectionPosition(id, { lat, lng, accuracy }) {
      positions[id] = { lat: round(lat, 6), lng: round(lng, 6), accuracy: Math.round(accuracy) };
      write(storage, POSITIONS_KEY, positions);
    },
    clearSectionPositions() {
      for (const id of Object.keys(positions)) delete positions[id];
      write(storage, POSITIONS_KEY, positions);
    },
    savedPositions: () => ({ ...positions }),
    getMission: (id) => sectionsData.missions.find((m) => m.id === id) ?? null,
    missionsFor: (focusId) => sectionsData.missions.filter((m) => m.focusIds.includes(focusId)),

    // UR1: the map shows which nearby sections still need surveying.
    allSections: () =>
      sectionsData.sections.map((s) => ({ ...s, checked: s.checked || checkedIds.has(s.id) })),

    markSectionChecked(id) {
      checkedIds.add(id);
      persist();
    },

    // TR4: every new observation starts as "pending" review.
    addObservation(data) {
      const obs = { id: `obs-${now()}-${observations.length + 1}`, time: now(), status: 'pending', ...data };
      observations.push(obs);
      persist();
      return obs;
    },

    listObservations: () => [...observations],
  };
}

function load(storage, key) {
  if (!storage) return {};
  try {
    return JSON.parse(storage.getItem(key)) ?? {};
  } catch {
    return {};
  }
}

function write(storage, key, value) {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch (err) {
    // Private browsing or full storage: keep working in memory only.
    console.warn('Could not save to localStorage', err);
  }
}

const round = (n, dp) => Math.round(n * 10 ** dp) / 10 ** dp;

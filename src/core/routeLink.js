// Route links (decision D23): send a planned route to a phone in a link.
//
// On GitHub Pages there is no server to save the route to, so the planner
// writes the route into the link itself, after "#route=". Opening the link
// on the phone gives the app the route, and the phone remembers it.
//
// To keep the link short (and its QR code easy to scan), each point is
// written as [latitude, longitude, name, note, id] with the position in
// millionths of a degree (about 10 cm) and the parts that can be worked out
// again left off: a default name ("Survey point 3"), an empty note, and an
// id the planner made up.
//
// Pure logic: no DOM, so it is unit-tested in tests/routeLink.test.js.

const VERSION = 1;
const MAX_POINTS = 200;
const MAX_TEXT = 200;
const MADE_UP_ID = /^(point-|pt\d+-)/; // ids made by the planner, or by decodeRoute below

export const defaultPointName = (i) => `Survey point ${i + 1}`;

// route = { name, points: [{ id, name, note, lat, lng }] } -> text for the link
export function encodeRoute(route) {
  const points = route.points.map((p, i) => {
    const entry = [
      Math.round(p.lat * 1e6),
      Math.round(p.lng * 1e6),
      p.name && p.name !== defaultPointName(i) ? p.name : '',
      p.note ?? '',
      // Keep ids that mean something (e.g. "lift-entrance" has a suggested
      // category, the evaluation's error path); drop ones the planner made up.
      p.id && !MADE_UP_ID.test(p.id) ? p.id : '',
    ];
    while (entry.length > 2 && entry.at(-1) === '') entry.pop();
    return entry;
  });
  return toBase64Url(JSON.stringify({ v: VERSION, n: route.name ?? '', p: points }));
}

// Text from the link -> route, or null if it is not a valid route.
export function decodeRoute(text) {
  try {
    const data = JSON.parse(fromBase64Url(text));
    if (data?.v !== VERSION || !Array.isArray(data.p) || data.p.length === 0 || data.p.length > MAX_POINTS) return null;
    const points = data.p.map(([lat6, lng6, name, note, id], i) => {
      const lat = lat6 / 1e6;
      const lng = lng6 / 1e6;
      if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) throw new Error('bad position');
      return {
        id: typeof id === 'string' && /^[\w-]{1,60}$/.test(id) ? id : `pt${i + 1}-${Math.abs(lat6 + lng6).toString(36)}`,
        name: text200(name) || defaultPointName(i),
        note: text200(note),
        lat,
        lng,
      };
    });
    return { name: text200(data.n) || 'Planned route', points };
  } catch {
    return null;
  }
}

// The route in a page address ("...#route=..."), or null.
export function routeFromHash(hash) {
  const match = /[#&]route=([\w-]+)/.exec(hash ?? '');
  return match ? decodeRoute(match[1]) : null;
}

// The full link to give to a phone.
export function routeLink(appUrl, route) {
  return `${appUrl.split('#')[0]}#route=${encodeRoute(route)}`;
}

const text200 = (s) => (typeof s === 'string' ? s.slice(0, MAX_TEXT) : '');

// Base64 that is safe in a link (- and _ instead of + and /, no = padding).
function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromBase64Url(text) {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

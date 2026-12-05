// The research team's side of StreetSmart (decisions D14, D15).
//
// This runs inside the development server on the team's own computer (see
// vite.config.js). It is not part of the phone app. It has three jobs:
//
//   POST   /api/sync      a phone sends everything it has recorded; saved as
//                         data/received/phone-<id>.json (one file per phone)
//   GET    /api/received  all received data, for the route planner page
//                         (?download=1 to download it as one JSON file)
//   GET    /api/route     the route planned on the planner page (data/route.json),
//                         or { points: [] } if none is planned
//   POST   /api/route     save a planned route
//   DELETE /api/route     remove it (phones go back to the built-in route)
//   POST   /api/live      a phone sends a copy of its screen (D16), with a small
//                         camera picture only if sharing is ticked on the phone (D17)
//   GET    /api/live/stream  the live-view page listens here for those copies
//
// Privacy (CLAUDE.md Section 11, changed by D14): only anonymous survey data
// arrives here. A phone is known by a random id, never a name. No photos,
// no sound. Data only goes to this computer, never to anyone else.

import { mkdir, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import path from 'node:path';

const MAX_BODY = 2 * 1024 * 1024; // 2 MB is far more than a survey needs

// liveRelay: true on the phone server, which phones send their screens to.
// The desktop server (port 5173) passes live-view requests on to it instead
// (see the proxy in vite.config.js), so the live view works on either address.
export function streetsmartApi({ root, liveRelay = true }) {
  const dataDir = path.join(root, 'data');
  const receivedDir = path.join(dataDir, 'received');
  const routeFile = path.join(dataDir, 'route.json');

  // Live view (D16): kept in memory only, never written to disk.
  const liveScreens = new Map(); // deviceId -> latest screen copy
  const liveWatchers = new Set(); // open live-view pages

  return {
    name: 'streetsmart-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, 'http://localhost');
        if (!url.pathname.startsWith('/api/')) return next();
        if (!liveRelay && url.pathname.startsWith('/api/live')) return next(); // handled by the proxy
        try {
          if (url.pathname === '/api/sync' && req.method === 'POST') return await receiveSync(req, res);
          if (url.pathname === '/api/received' && req.method === 'GET') return await sendReceived(res, url);
          if (url.pathname === '/api/route' && req.method === 'GET') return await sendRoute(res);
          if (url.pathname === '/api/route' && req.method === 'POST') return await saveRoute(req, res);
          if (url.pathname === '/api/live' && req.method === 'POST') return await receiveLive(req, res);
          if (url.pathname === '/api/live/stream' && req.method === 'GET') return watchLive(req, res);
          if (url.pathname === '/api/route' && req.method === 'DELETE') {
            await rm(routeFile, { force: true });
            return json(res, 200, { ok: true });
          }
          return json(res, 404, { error: 'Unknown address' });
        } catch (err) {
          return json(res, err.status ?? 500, { error: err.message });
        }
      });
    },
  };

  // A phone's data: replaces that phone's file each time (it always sends everything).
  async function receiveSync(req, res) {
    const data = await readJson(req);
    if (!/^[a-z0-9-]{4,40}$/.test(data.deviceId ?? '')) throw httpError(400, 'Missing or invalid deviceId');
    if (!Array.isArray(data.observations)) throw httpError(400, 'Missing observations');
    const saved = { ...data, receivedAt: new Date().toISOString() };
    await mkdir(receivedDir, { recursive: true });
    await writeFile(path.join(receivedDir, `phone-${data.deviceId}.json`), JSON.stringify(saved, null, 2));
    console.log(`[streetsmart] data from phone ${data.deviceId}: ${data.observations.length} observations`);
    return json(res, 200, { ok: true, receivedAt: saved.receivedAt });
  }

  // A phone's current screen: pass it straight on to every open live-view page.
  async function receiveLive(req, res) {
    const screen = await readJson(req);
    if (!/^[a-z0-9-]{4,40}$/.test(screen.deviceId ?? '')) throw httpError(400, 'Missing or invalid deviceId');
    const message = `data: ${JSON.stringify(screen)}\n\n`;
    // Camera pictures (D17) come less often than screens: remember the last one,
    // so a live view opened later starts with a picture. Kept in memory only.
    const previous = liveScreens.get(screen.deviceId);
    if (screen.camera === undefined && screen.cameraShared && previous?.camera) screen.camera = previous.camera;
    liveScreens.set(screen.deviceId, { ...screen, heardAt: Date.now() });
    for (const watcher of liveWatchers) watcher.write(message);
    return json(res, 200, { ok: true, watchers: liveWatchers.size });
  }

  // Server-sent events: the page keeps this request open and receives each screen as it arrives.
  function watchLive(req, res) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(': connected\n\n'); // send the headers now, even before any phone has sent a screen
    // The latest screen from each phone heard from in the last minute.
    for (const [id, screen] of liveScreens) {
      if (Date.now() - screen.heardAt > 60000) liveScreens.delete(id);
      else res.write(`data: ${JSON.stringify(screen)}\n\n`);
    }
    liveWatchers.add(res);
    const ping = setInterval(() => res.write(': still here\n\n'), 20000); // keeps the connection open
    req.on('close', () => {
      clearInterval(ping);
      liveWatchers.delete(res);
    });
  }

  async function sendReceived(res, url) {
    let files = [];
    try {
      files = (await readdir(receivedDir)).filter((f) => f.endsWith('.json'));
    } catch {
      /* nothing received yet */
    }
    const phones = [];
    for (const f of files) {
      try {
        phones.push(JSON.parse(await readFile(path.join(receivedDir, f), 'utf8')));
      } catch {
        /* skip a damaged file */
      }
    }
    if (url.searchParams.get('download') === '1') {
      res.setHeader('Content-Disposition', 'attachment; filename="streetsmart-data.json"');
    }
    return json(res, 200, { phones });
  }

  async function sendRoute(res) {
    try {
      return json(res, 200, JSON.parse(await readFile(routeFile, 'utf8')));
    } catch {
      return json(res, 200, { points: [] }); // no route planned yet: phones use the built-in one
    }
  }

  async function saveRoute(req, res) {
    const route = cleanRoute(await readJson(req));
    await mkdir(dataDir, { recursive: true });
    await writeFile(routeFile, JSON.stringify(route, null, 2));
    console.log(`[streetsmart] route saved: "${route.name}", ${route.points.length} points`);
    return json(res, 200, { ok: true, route });
  }
}

// Only keep the fields we expect, so a bad request cannot store anything odd.
function cleanRoute(input) {
  if (!Array.isArray(input.points) || input.points.length === 0) throw httpError(400, 'A route needs at least one point');
  if (input.points.length > 50) throw httpError(400, 'At most 50 points');
  const text = (s, max) => String(s ?? '').trim().slice(0, max);
  const points = input.points.map((p, i) => {
    const lat = Number(p.lat);
    const lng = Number(p.lng);
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) throw httpError(400, `Point ${i + 1} has no position on the map`);
    const id = /^[a-z0-9-]{1,60}$/.test(p.id ?? '') ? p.id : `point-${i + 1}`;
    return { id, name: text(p.name, 80) || `Point ${i + 1}`, note: text(p.note, 200), lat: round6(lat), lng: round6(lng) };
  });
  return { name: text(input.name, 80) || 'Planned route', updated: new Date().toISOString(), points };
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(httpError(413, 'Too much data'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(httpError(400, 'Not valid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

const round6 = (n) => Math.round(n * 1e6) / 1e6;

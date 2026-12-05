// Sends the survey data to the research team's computer (decision D14, TR7).
//
// Whenever something is recorded, the phone sends EVERYTHING it has (all
// observations, sections checked, missions finished) to the development
// server it was loaded from. The server saves it as data/received/phone-<id>.json
// on that computer. Sending everything each time means nothing is lost if one
// attempt fails: the next one catches up ("will send when connected").
//
// What is sent: categories, severity, "not sure", direction looked, GPS
// position of the observation, light reading, times, a random phone id.
// Never: names, photos, camera pictures or sound (CLAUDE.md Section 11).
//
// enabled: false in the online copy on GitHub Pages (D23), which has no
// research computer: then nothing is ever sent and the data stays on the phone.

const DEVICE_KEY = 'streetsmart:device';
const RETRY_MS = 30000;

export function createSync({ store, storage, url = 'api/sync', enabled = true, onStatus = () => {} }) {
  const deviceId = getDeviceId(storage);
  if (!enabled) return { status: () => ({ at: null, error: null, deviceId, phoneOnly: true }), start: () => {} };
  let sentAt = null; // when the server last confirmed it has everything
  let error = null;
  let dirty = true; // something changed since the last successful send
  let sending = false;
  let timer = null;

  async function send() {
    if (sending) return;
    sending = true;
    dirty = false;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, sentAt: new Date().toISOString(), ...store.snapshot() }),
      });
      if (!response.ok) throw new Error(`server said ${response.status}`);
      sentAt = Date.now();
      error = null;
    } catch (err) {
      dirty = true; // try again later
      error = navigator.onLine === false ? 'offline' : `not sent (${err.message})`;
    }
    sending = false;
    onStatus(status());
    // Failed: try again in 30 seconds. Changed while sending: send again soon.
    if (dirty) schedule(error ? RETRY_MS : 500);
  }

  function schedule(ms) {
    clearTimeout(timer);
    timer = setTimeout(send, ms);
  }

  function status() {
    return { at: dirty ? null : sentAt, error, deviceId };
  }

  store.onChange(() => {
    dirty = true;
    schedule(500); // wait a moment so several changes go in one send
  });
  window.addEventListener('online', () => dirty && schedule(0));

  return {
    status,
    start: () => schedule(0), // send once at start, so earlier unsent data catches up
  };
}

// A random id for this phone, kept between visits. It identifies the phone's
// file on the research computer, not the person.
function getDeviceId(storage) {
  try {
    const saved = storage?.getItem(DEVICE_KEY);
    if (saved) return saved;
  } catch {
    /* storage not available */
  }
  const id = `p-${Math.random().toString(36).slice(2, 10)}`;
  try {
    storage?.setItem(DEVICE_KEY, id);
  } catch {
    /* keep it for this visit only */
  }
  return id;
}

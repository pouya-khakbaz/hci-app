// GPS input (UR1, TR2).
//
// Watches the phone's position. main.js uses each new position to move the
// volunteer along the route (src/core/tracking.js, decision D22) and to
// record where observations were made.
//
// Privacy (CLAUDE.md Section 11): nothing is sent to Google or anywhere else;
// the browser asks the phone's own GPS.

export function createLocationInput() {
  let fix = null; // latest { lat, lng, accuracy, time }
  let error = null;
  let watchId = null;
  const listeners = new Set();

  function onPosition(p) {
    fix = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, time: p.timestamp };
    error = null;
    for (const fn of listeners) fn();
  }

  function onError(err) {
    error =
      err.code === 1
        ? 'Location not allowed (iPhone: Settings > Privacy & Security > Location Services > Safari Websites > While Using)'
        : 'No GPS signal yet';
    for (const fn of listeners) fn();
  }

  return {
    start() {
      if (!navigator.geolocation) {
        error = 'GPS not available';
        return;
      }
      if (watchId != null) return;
      watchId = navigator.geolocation.watchPosition(onPosition, onError, {
        enableHighAccuracy: true, // use the GPS chip, not just Wi-Fi
        maximumAge: 0, // always a fresh reading: old ones make the arrow lag behind
        timeout: 20000,
      });
    },
    stop() {
      if (watchId != null) navigator.geolocation.clearWatch(watchId);
      watchId = null;
    },

    fix: () => fix,
    error: () => error,
    onUpdate(fn) {
      listeners.add(fn);
    },
  };
}

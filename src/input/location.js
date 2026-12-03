// GPS input (UR1, TR2).
//
// Watches the phone's position and, when the volunteer is close enough to the
// section they are heading for, sends ARRIVED on the command bus.
//
// Privacy (CLAUDE.md Section 11): positions stay on the phone. Nothing is
// sent to Google or anywhere else; the browser asks the phone's own GPS.

import { distanceMetres, bearingDegrees, arrivalRadius } from '../core/geo.js';

export function createLocationInput({ bus }) {
  let fix = null; // latest { lat, lng, accuracy, time }
  let error = null;
  let target = null; // { lat, lng } of the section we are heading for
  let arrivedSent = false;
  let watchId = null;
  const listeners = new Set();

  function onPosition(p) {
    fix = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, time: p.timestamp };
    error = null;
    if (target && !arrivedSent && distanceMetres(fix, target) <= arrivalRadius(fix.accuracy)) {
      arrivedSent = true;
      bus.send('ARRIVED');
    }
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
        maximumAge: 2000,
        timeout: 20000,
      });
    },
    stop() {
      if (watchId != null) navigator.geolocation.clearWatch(watchId);
      watchId = null;
    },

    // Which section to head for (null = none). Resets the arrival check.
    setTarget(position) {
      const same = target && position && target.lat === position.lat && target.lng === position.lng;
      if (!same) arrivedSent = false;
      target = position;
    },

    // Distance and compass bearing to the target, or null if unknown.
    route() {
      if (!fix || !target) return null;
      return { distance: distanceMetres(fix, target), bearing: bearingDegrees(fix, target), accuracy: fix.accuracy };
    },

    fix: () => fix,
    error: () => error,
    onUpdate(fn) {
      listeners.add(fn);
    },
  };
}

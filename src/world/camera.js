// Camera world adapter (iPhone first, decision D1).
//
// Shows the live rear camera behind the HUD and uses the motion sensors to
// know which way the volunteer is looking. Works in one view (handheld) or
// two side-by-side views (Google Cardboard, decision D2).
//
// Limitation (say this in the report): a phone camera cannot recognise a kerb
// or measure where a surface is. Selecting a feature stores the DIRECTION the
// volunteer looked in. Markers stay in that direction as you turn your head,
// but drift if you walk.
//
// On a laptop with no motion sensors you can drag (or use the arrow keys) to look around.

import { cameraDirection, angleDiff, wrap360 } from './orientation.js';
import { meanLuma } from '../core/light.js';

// Approximate field of view of the iPhone main camera along the long side of
// the picture, in degrees. Tune on the device if markers drift as you turn.
const CAMERA_FOV_LONG_SIDE = 65;
const SMOOTHING = 0.25; // 0..1, lower = smoother but slower
const OFFSCREEN_DEG = 80; // hide world-locked things further than this from the centre

const ARROW_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V4M5 10l7-7 7 7"/></svg>`;

export function createCameraWorld(eyes) {
  const raw = { yaw: 0, pitch: 0 }; // latest sensor reading
  const head = { yaw: 0, pitch: 0 }; // smoothed, used for drawing
  const capabilities = { realWorld: false, hitTest: false, headTracking: false, compass: false };
  const frameCallbacks = [];
  let arrowTarget = null;
  let stream = null;
  let running = false;

  // Compass. Our yaw is measured from wherever the phone happened to face when
  // the sensors started. compass heading = yaw + northOffset.
  let northOffset = null;

  // Light level: the camera picture shrunk to 32 x 18 pixels, averaged.
  // Only the resulting number is kept; the picture is overwritten each time.
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = 32;
  lightCanvas.height = 18;
  const lightCtx = lightCanvas.getContext('2d', { willReadFrequently: true });
  let lightLevel = null;
  let lastLightSample = 0;

  // A guidance arrow in each eye (hidden until needed).
  const arrows = eyes.map((eye) => {
    const el = document.createElement('div');
    el.className = 'guide-arrow';
    el.hidden = true;
    el.innerHTML = ARROW_SVG;
    eye.world.appendChild(el);
    return el;
  });

  // ---- sensors -----------------------------------------------------------------

  function onOrientation(e) {
    if (e.alpha == null) return; // some laptops fire the event with no data
    capabilities.headTracking = true;
    const dir = cameraDirection(e.alpha, e.beta, e.gamma);
    raw.yaw = dir.yaw;
    raw.pitch = dir.pitch;

    if (e.absolute) {
      // Android: alpha is already measured from north.
      northOffset = 0;
      capabilities.compass = true;
    } else if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassAccuracy >= 0 && Math.abs(dir.pitch) < 50) {
      // iPhone: Safari gives a separate compass heading. We learn the offset
      // between it and our yaw slowly, so one noisy reading can't swing the arrow.
      // (Only while the camera looks roughly level, where the heading is reliable.)
      const sample = angleDiff(e.webkitCompassHeading, dir.yaw);
      northOffset = northOffset == null ? sample : northOffset + angleDiff(sample, northOffset) * 0.05;
      capabilities.compass = true;
    }
  }

  function sampleLight(now) {
    const video = eyes[0].video;
    if (!capabilities.realWorld || video.readyState < 2 || now - lastLightSample < 200) return;
    lastLightSample = now;
    lightCtx.drawImage(video, 0, 0, lightCanvas.width, lightCanvas.height);
    const level = meanLuma(lightCtx.getImageData(0, 0, lightCanvas.width, lightCanvas.height).data);
    lightLevel = lightLevel == null ? level : lightLevel + (level - lightLevel) * 0.3; // smooth
  }

  // Desktop: drag to look around (only when there are no motion sensors).
  let drag = null;
  function onPointerDown(e) {
    if (capabilities.headTracking || e.target.closest('[data-command]')) return;
    drag = { x: e.clientX, y: e.clientY };
  }
  function onPointerMove(e) {
    if (!drag) return;
    const ppd = pixelsPerDegree(eyes[0]);
    raw.yaw = wrap360(raw.yaw - (e.clientX - drag.x) / ppd);
    raw.pitch = clamp(raw.pitch + (e.clientY - drag.y) / ppd, -80, 80);
    drag = { x: e.clientX, y: e.clientY };
  }
  const onPointerUp = () => (drag = null);
  function onKey(e) {
    if (capabilities.headTracking) return;
    const step = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] }[e.key];
    if (!step) return;
    raw.yaw = wrap360(raw.yaw + step[0]);
    raw.pitch = clamp(raw.pitch + step[1], -80, 80);
  }

  // ---- drawing, every frame ----------------------------------------------------------

  function pixelsPerDegree(eye) {
    const w = eye.el.clientWidth;
    const h = eye.el.clientHeight;
    const v = eye.video;
    if (v && v.videoWidth) {
      // The video is scaled to cover the view (object-fit: cover).
      const scale = Math.max(w / v.videoWidth, h / v.videoHeight);
      return (Math.max(v.videoWidth, v.videoHeight) * scale) / CAMERA_FOV_LONG_SIDE;
    }
    return Math.max(w, h) / CAMERA_FOV_LONG_SIDE;
  }

  function frame(now) {
    if (!running) return;
    sampleLight(now);
    head.yaw = wrap360(head.yaw + angleDiff(raw.yaw, head.yaw) * SMOOTHING);
    head.pitch += (raw.pitch - head.pitch) * SMOOTHING;

    eyes.forEach((eye, i) => {
      const ppd = pixelsPerDegree(eye);
      // World-locked rule: move everything tagged with a direction.
      for (const el of eye.el.querySelectorAll('[data-yaw]')) {
        const dYaw = angleDiff(Number(el.dataset.yaw), head.yaw);
        const dPitch = Number(el.dataset.pitch) - head.pitch;
        el.style.setProperty('--dx', `${dYaw * ppd}px`);
        el.style.setProperty('--dy', `${-dPitch * ppd}px`);
        el.dataset.offscreen = Math.abs(dYaw) > OFFSCREEN_DEG;
      }
      // Guidance arrow: points straight up when you face the target,
      // and turns left or right when you need to turn.
      if (arrowTarget) {
        const turn = clamp(angleDiff(arrowTarget.yaw, head.yaw), -90, 90);
        arrows[i].style.transform = `rotate(${turn}deg)`;
      }
    });

    for (const fn of frameCallbacks) fn();
    requestAnimationFrame(frame);
  }

  // ---- the adapter interface (see world/adapter.js) -----------------------------------

  return {
    capabilities,

    // Must be called straight from a tap: iPhones only show the permission
    // prompts for motion and camera in response to a tap.
    async start() {
      // 1. Ask for motion sensors (iOS 13+ needs permission). Started before any
      //    "await", so it still counts as part of the tap.
      const motionAsk =
        typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function'
          ? DeviceOrientationEvent.requestPermission().catch(() => 'denied')
          : Promise.resolve('granted');

      // 2. Ask for the rear camera. Nothing is recorded or sent: the picture
      //    only goes to the screen (CLAUDE.md Section 11).
      const cameraAsk = navigator.mediaDevices?.getUserMedia
        ? navigator.mediaDevices
            .getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } })
            .catch((err) => err)
        : Promise.resolve(new Error('Camera not supported (needs HTTPS)'));

      // Android Chrome has a separate event measured from north; iPhone uses the normal one.
      window.addEventListener(orientationEvent, onOrientation);
      window.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('keydown', onKey);
      running = true;
      requestAnimationFrame(frame);

      const [motion, cam] = await Promise.all([motionAsk, cameraAsk]);
      if (cam instanceof MediaStream) {
        stream = cam;
        for (const eye of eyes) {
          eye.video.srcObject = stream; // the same picture in each eye
          eye.video.play().catch(() => {});
        }
        capabilities.realWorld = true;
      }
      return {
        camera: capabilities.realWorld,
        cameraError: cam instanceof MediaStream ? null : String(cam?.message ?? cam),
        motion: motion === 'granted',
      };
    },

    stop() {
      running = false;
      stream?.getTracks().forEach((t) => t.stop());
      window.removeEventListener(orientationEvent, onOrientation);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKey);
    },

    getHeadPose: () => ({ yaw: head.yaw, pitch: head.pitch }),

    // Compass: which way the camera faces (0 = north), or null if unknown.
    getCompassHeading: () => (northOffset == null ? null : wrap360(head.yaw + northOffset)),

    // Turn a compass bearing (e.g. towards a section) into our yaw, or null.
    compassToYaw: (bearing) => (northOffset == null ? null : wrap360(bearing - northOffset)),

    // Brightness of the camera picture, 0-1, or null without a camera.
    getLightLevel: () => lightLevel,

    // TR2: the direction under the crosshair. No surface detection on this adapter.
    getTargetHit: () => ({ yaw: head.yaw, pitch: head.pitch }),

    placeMarker(id, pose, style = 'selecting') {
      for (const eye of eyes) {
        let el = eye.world.querySelector(`[data-marker-id="${id}"]`);
        if (!el) {
          el = document.createElement('div');
          el.dataset.markerId = id;
          eye.world.appendChild(el);
        }
        el.className = `marker ${style}`;
        el.dataset.yaw = pose.yaw;
        el.dataset.pitch = pose.pitch;
      }
    },

    removeMarker(id) {
      for (const eye of eyes) eye.world.querySelector(`[data-marker-id="${id}"]`)?.remove();
    },

    showArrow(toPose) {
      arrowTarget = toPose;
      arrows.forEach((a) => (a.hidden = false));
    },

    hideArrow() {
      arrowTarget = null;
      arrows.forEach((a) => (a.hidden = true));
    },

    // Pins for observations already made. Replaces the previous set of pins.
    showPins(records) {
      for (const eye of eyes) {
        eye.world.querySelectorAll('.marker.saved').forEach((el) => {
          if (!records.some((r) => r.id === el.dataset.markerId)) el.remove();
        });
      }
      for (const r of records) this.placeMarker(r.id, r.pose, 'saved');
    },

    onFrame(fn) {
      frameCallbacks.push(fn);
    },
  };
}

const orientationEvent = typeof window !== 'undefined' && 'ondeviceorientationabsolute' in window
  ? 'deviceorientationabsolute'
  : 'deviceorientation';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Live view: lets the research team watch the phone's screen on their
// computer (decision D16), e.g. a facilitator during an evaluation session.
//
// Several times a second, if the screen has changed, the phone sends a copy
// of what it is showing: the HUD panels, the gaze dot, the look-and-wait ring,
// markers and the guidance arrow. The live-view page (live.html) draws the
// same thing.
//
// Camera picture (D17): only when "Show the camera picture..." is ticked on
// the start screen. Then a small, low-quality copy of the camera picture
// (320 pixels wide) goes with the screen about 3 times a second, and the
// phone shows a "Camera shared" badge. Otherwise the live view shows a plain
// background. Nothing is saved: the server only passes each copy on.

const EVERY_MS = 150; // at most about 6 copies a second
const CAMERA_EVERY_MS = 330; // about 3 camera pictures a second
const CAMERA_WIDTH = 320; // small: enough to see the scene, not to read faces in detail

// getDiagnostics (D22): GPS accuracy, compass readings and route numbers,
// shown under the picture so a facilitator can see why guidance goes wrong.
export function startLiveView({ eyes, mode, deviceId, getState, getDiagnostics = () => null, shareCamera = false, url = 'api/live' }) {
  let lastSent = '';
  let lastSentAt = 0;
  let lastCameraAt = 0;
  let busy = false;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  let cameraProblem = null; // why there is no picture, shown on the live view

  // A JPEG copy of the camera picture, or null (not shared, or no camera).
  function cameraPicture() {
    const video = eyes[0].video;
    if (!shareCamera) return null;
    if (!video?.srcObject) {
      cameraProblem = 'the camera is not running on the phone';
      return null;
    }
    if (!video.videoWidth) {
      cameraProblem = `the camera has no picture yet (ready state ${video.readyState})`;
      return null;
    }
    cameraProblem = null;
    canvas.width = CAMERA_WIDTH;
    canvas.height = Math.round((CAMERA_WIDTH * video.videoHeight) / video.videoWidth);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.5);
  }
  let pauseUntil = 0; // after a failure, wait before trying again
  let failures = 0;

  setInterval(async () => {
    if (busy || Date.now() < pauseUntil || document.hidden) return;
    const eye = eyes[0]; // both Cardboard eyes show the same thing
    const screen = {
      mode,
      state: getState(),
      width: eye.el.clientWidth,
      height: eye.el.clientHeight,
      hud: eye.hud.innerHTML,
      world: eye.world.innerHTML, // markers, pins and arrow (no camera: the video is a separate layer)
      ring: eye.ring.hidden ? 0 : Number(eye.ring.style.getPropertyValue('--progress')) || 0,
      diagnostics: getDiagnostics(),
    };
    const body = JSON.stringify(screen);
    const cameraDue = shareCamera && Date.now() - lastCameraAt >= CAMERA_EVERY_MS;
    // Nothing changed and no camera picture due: only send now and then,
    // so the live view knows the phone is still there.
    if (body === lastSent && !cameraDue && Date.now() - lastSentAt < 3000) return;

    busy = true;
    try {
      const camera = cameraDue ? cameraPicture() : undefined; // undefined = keep showing the last one
      if (cameraDue) lastCameraAt = Date.now();
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, sentAt: Date.now(), ...screen, cameraShared: shareCamera, camera, cameraProblem }),
      });
      if (!response.ok) throw new Error(String(response.status));
      lastSent = body;
      lastSentAt = Date.now();
      failures = 0;
    } catch {
      // No research computer (e.g. offline): back off, up to 30 seconds.
      failures += 1;
      pauseUntil = Date.now() + Math.min(30000, 1000 * 2 ** failures);
    }
    busy = false;
  }, EVERY_MS);
}

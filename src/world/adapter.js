// The world adapter interface (CLAUDE.md Section 8).
//
// A "world adapter" is everything that depends on HOW the real (or emulated)
// world is shown: the phone camera, a 360-degree photo, WebXR on Android, or a
// headset later. The rest of the app only uses the methods below, so adapters
// can be swapped without touching the core or the HUD.
//
// Every adapter returns an object with:
//
//   start()                      begin showing the world. Returns a status object.
//   stop()
//   capabilities                 { realWorld, hitTest, headTracking } (booleans)
//   getTargetHit()               the point under the crosshair, as a pose, or null
//   placeMarker(id, pose, style) draw a world-locked marker (style: 'selecting' | 'saved')
//   removeMarker(id)
//   showArrow(toPose)            guidance arrow pointing towards a pose
//   hideArrow()
//   showPins(records)            pins for earlier observations ({ id, pose })
//
// Added for the camera adapter (and kept for the others):
//   getHeadPose()                where the volunteer is looking now
//   onFrame(callback)            run something every animation frame (used for gaze)
//   getCompassHeading()          which way the view faces, 0 = north (null if no compass)
//   compassToYaw(bearing)        a compass bearing as a yaw in this adapter (null if no compass)
//   getLightLevel()              brightness of the view, 0-1 (null if unknown)
//
// A pose here is { yaw, pitch } in degrees (see world/orientation.js).
// Adapters with real 3D tracking may add { position } later.
//
// World-locked rule (camera adapter): any element inside an eye view that has
// `data-yaw` and `data-pitch` attributes is moved every frame so it stays in
// that direction. The HUD uses this for menus that you select by looking.

export const ADAPTER_METHODS = [
  'start',
  'stop',
  'getTargetHit',
  'placeMarker',
  'removeMarker',
  'showArrow',
  'hideArrow',
  'showPins',
  'getHeadPose',
  'onFrame',
  'getCompassHeading',
  'compassToYaw',
  'getLightLevel',
];

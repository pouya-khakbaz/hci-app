# Progress log

One entry per working session: what was built, what works, what is next, questions for the design conversation.

---

## 3 Dec 2026 – Session 1 (continued): GPS fix after first iPhone test

**Problem:** on the iPhone, guidance showed "no GPS". Cause: no section positions were saved yet, so the app fell back to demo mode without saying the GPS itself was fine.

**Fixed (D10):** with no saved positions, the three sections are laid out as a practice route around where you start, and real GPS guides you (live distance, arrow, automatic arrival). The map screen shows the GPS status. If location is refused, a notice explains where to turn it on in the iPhone settings. Positions saved with route setup still take priority. 35 unit tests pass.

**Next:** test the practice route outdoors on the iPhone; then save the real campus positions with `?facilitator=1`.

---

## 3 Dec 2026 – Session 1 (continued): GPS navigation and light bar

**Built**
- **GPS navigation (D8):** live distance, a turn instruction from GPS and compass, an arrow pointing at the section, and automatic arrival. All on the phone: no Google Maps.
- **Route setup screen** (open the app with `?facilitator=1`, tap *Route setup*): stand at each section, tap *Save here*. Positions are kept on the phone. *Copy positions* gives the text to paste into `sections.json` so every phone has them.
- **Light bar (D9)** in Lighting missions: a relative brightness reading from the camera, saved with lighting observations. A dark reading suggests "Dark spot".
- 33 unit tests (GPS distance/bearing, light maths, arrival, light suggestion).

**Works (checked in the desktop preview with a simulated GPS, compass and camera)**
- Distance counts down and the arrival prompt appears by itself near a section; "Turn right" matches the arrow.
- The light bar reads "Dark 10%" (amber) for a dark picture and "Bright 75%" for a bright one; the reading appears in the preview and suggests "Dark spot".

**Not yet checked on the iPhone**
- Real GPS accuracy on campus, the iPhone compass when the phone is held sideways (the arrow could be off by 90° if iOS measures from a different edge of the phone), and light readings outdoors and after sunset.

**Next**
- Walk the route with `?facilitator=1` and save the three section positions, then paste them to Claude for `sections.json`.
- Tune the Dark/Dim thresholds after sunset.

**Questions for the design conversation**
- The arrow points in a straight line to the next section. Are the legs short enough, or should we add waypoints along the path?
- How should the report describe the light reading: a relative brightness cue, not a measurement?

---

## 3 Dec 2026 – Session 1: iPhone + Cardboard core path

**Built**
- Project set up: Vite + plain JavaScript, Vitest tests, HTTPS mode for the phone (`npm run phone`). Brief copied in as `CLAUDE.md` with the reordered build plan.
- Core (no screen code, unit-tested): command bus (`src/core/commands.js`), flow state machine for the full core path `MISSION_MAP → … → SUMMARY` with the TR6 "no recording while moving" guard (`src/core/flow.js`), data store with localStorage and simulated "pending" review status (`src/core/store.js`).
- Data: three focuses with their categories and checklists; three demo sections on the bus stop → Parade route (lift entrance is the hero example), one mission.
- HUD in the style of the four Figma mock-ups: map, "Pick your research area", "Your path", "Turn left" guidance card with teal arrow, "Survey point" arrival card, survey checklist with red *Report barrier*, crosshair selection with yellow outline, category list beside the feature with the suggestion marked, details, preview with *Change* buttons, submitted, summary. Hint chips on every screen.
- Camera world adapter for the iPhone: live rear camera behind the HUD, head direction from the motion sensors, world-locked markers and menus.
- **Google Cardboard mode**: two side-by-side views; the Cardboard button is the frame button (press = main action or the option you look at, hold = secondary action); menus are chosen by looking at them.
- Desktop preview: same app, plain background, drag or arrow keys to look around, spacebar = frame button.

**Works (checked in the desktop preview, handheld and Cardboard, at iPhone landscape size)**
- The whole core path with the frame button only, including gaze selection of focus and category, and correcting the category from the preview.
- 21 unit tests pass (flow + orientation maths).

**Not yet checked**
- On the real iPhone: camera, motion permission, how well markers stay on the feature when turning (camera field of view constant may need tuning), readability through the Cardboard lenses.

**Next**
1. Test on the iPhone in Cardboard; tune `CAMERA_FOV_LONG_SIDE` in `src/world/camera.js` and text sizes.
2. Phase 5: `GUIDE`, `MARK_CLEAR` (UR6), `PHOTO` with blurred example image (TR5), past-record pins with "still there / cleared", `REVIEW_STATUS`, `MOVING_LOCK` screen with real motion detection, the error-path section.
3. Phase 6: logger, facilitator menu, JSON export.
4. Screenshots of each state into `docs/screens/` once the look is settled.

**Questions for the design conversation**
- The mock-ups say "Crossing **Detected**". The build says "Survey point: …" so the app never claims to detect barriers (D4). Is that wording OK for the report?
- The mock-ups show *Add Research* during guidance. The build only offers *Report barrier* once stopped at a section (D5). Agree?
- Cardboard mode is video see-through AR on a phone (D2). Should the report describe it as "head-mounted emulation of the glasses"?
- The four UI mock-ups are now in `docs/design/` (see its README for which state each one is).
- The photos in `hifi pictures` look like Google Street View: reference only, not used in the app (D7).

# Progress log

One entry per working session: what was built, what works, what is next, questions for the design conversation.

---

## 8 Dec 2026 – Session 3: hi-fi v2 changes before the formal evaluation

**Built (from the hi-fi v2 change list, 8 Dec)**
- **D24 Accessible features:** each focus also lists features that are present (Lift; Ramp or dropped kerb present; Tactile paving present; Sign to the lift or step-free route; Well-lit route), under an "Accessible features" label below the barriers. Preview, Submitted and the summary say "Accessible feature". `kind` is saved with each observation, sent to the research computer and in the planner's Download all (JSON).
- **D25 Earlier records:** route points 3 (bus-stop crossing: Obstruction, "Fencing across dropped kerb") and 13 (lift entrance: Lift, "Lift beside the steps – working") show a pin "Reported 3 Dec" when you are near. Look at it for 2 seconds (or tap it) to answer Still there / Cleared or Still working / Not working; the answer is saved linked to the earlier record and you are back on the route. New flow state `PAST_RECORD`.
- **D26:** the route is now "Bus stop to the Library".
- **D27:** participant codes R1–R12, L1–L4 (rounds 1 and 2), P5–P7 (round 3), W01–W10 (evaluation) in the guide, the blank workbook, the templates and the export script.
- **D28:** Cardboard mode never mentions pressing or holding a button; look-and-wait wording instead, and "Back to the route" is in the look-down menu while targeting.
- **D29 (project team request):** the red button says "Report survey" (a lift is not a barrier) and the warning says "Stop moving" instead of "Stop walking" (includes wheelchair users).
- 100 tests pass (new `tests/hud.test.js`); the app and the online copy build.

**Works (desktop preview, simulated GPS on the 20-point route)**
- Handheld: pin at point 3 → Still there → back on the route with "Earlier record updated: still there"; Report → Lift → Preview "Accessible feature: Lift" → "Accessible feature saved" → summary "0 barriers reported, 1 accessible feature recorded, 1 earlier record checked".
- Cardboard: the pin opened after looking at it for 2 seconds (not at 1.5); looking at "Cleared" answered it; no "press" or "hold the button" text on any screen checked.
- Fixed on the way: answering an earlier record crashed the screen update (the answer has no position in the view to put a pin on).

**Please check**
- Points 3 and 13 kept their positions; if they are not at the real crossing and lift, drag them in the planner and save.
- The working copy of the participant workbook in Downloads was not touched; rename its codes (E→W, and L/P/R) by hand.
- GitHub Pages updates on this push only if the repository is public and Pages → Source is "GitHub Actions".

**Questions for the design conversation**
- For a feature (e.g. Lift), the optional Details screen still asks "How much does it affect the path?". Hide it for features, or keep it?
- UR4 / TR3 wording: "barrier or accessible feature" (D24); UR7 now covers the earlier-record check (D25).

---

## 5 Dec 2026 – Session 2 (continued): online copy on GitHub Pages

**Built (D23)**
- The app, planner and live view page are published on GitHub Pages (`https://pouya-khakbaz.github.io/hci-app/`) by `.github/workflows/pages.yml` on every push to `main`, after the tests pass.
- The online copy keeps observations on the phone and has no live view. The planner can't save there; **Send to phone** shows a QR code and a link with the route inside. The phone remembers the route from the link.
- The route in `data/route.json` is built into the app as the default.
- The planner on the computer also has Send to phone (its link opens the online copy).
- New `src/core/routeLink.js` with 5 tests (73 in total pass). Try the online copy locally with the `streetsmart-online-copy` preview (build first with `npm run build:pages`).

**Works (local preview of the online build):** the planner loaded the built-in 20-point route, made a link (627 characters) and QR code; opening the link started the app with the edited route ("Test walk", 19 points); after a reload the phone still had it; no requests went to the computer.

**Needs the project lead on GitHub (once):** make the repository public (Settings → General → Danger Zone → Change visibility), then Settings → Pages → Source: **GitHub Actions**. Then re-run the "Publish to GitHub Pages" workflow on the Actions tab (or push again).

**Not yet checked:** the published site itself, and scanning the QR code from a laptop screen with the iPhone.

**Questions for the design conversation**
- The report's ethics and privacy text can now describe two set-ups: the online copy (nothing leaves the phone) and evaluation sessions on the research computer (D14, D16, D17).

---

## 5 Dec 2026 – Session 2 (continued): walk the route, report anywhere

**Problem (from the first walk):** GPS directions didn't work well. The 20 planned points are mostly 10–25 metres apart and the iPhone's GPS was off by 5–39 metres, so "arrived" fired at the wrong moments, and each arrival stopped the guidance and opened the survey screens.

**Built (D22)**
- Survey points are now checkpoints: the arrow points to the next one and moves on by itself as you walk past. The card says "On track" or "Off the route" with the distance.
- "Report barrier" works anywhere along the route; after submitting you are back on the route. The Arrival and Survey screens are gone. "Next point" and "End mission" are in the options menu.
- Points passed count as "checked, no barrier found"; observations are filed under the nearest point with their GPS position.
- The live view (`http://localhost:5173/live.html`) shows the phone's GPS accuracy, compass reading, which way the camera faces and the distance to the next point, to find out on the next walk whether the GPS or the compass is the problem.
- New `src/core/tracking.js` with 13 tests; 68 tests in total pass; the app builds.

**Works (desktop preview, simulated GPS walk along the planned 20-point route):** points ticked off in order with the GPS wobbling 4 metres either side; standing 40 metres off the route showed "Off the route, 25 metres from the route"; a barrier reported near point 11 was filed under point 11 and the app returned to the route; the live view showed the GPS line.

**Not yet checked on the iPhone:** the whole thing outdoors, and whether the compass points the right way when the phone is sideways in the viewer. To check the compass: stand facing a direction you know (e.g. along a straight path), open the live view on the computer, and compare "camera faces …".

**Next:** walk the route with the live view open; tell Claude what the GPS and compass line says if the arrow is wrong.

**Questions for the design conversation**
- D22 merges HTA steps 2 and 3 into "walk the route and record barriers as you find them"; the `ARRIVAL`, `SURVEY` and `MARK_CLEAR` states are gone (passing a point = checked, no barrier). The HTA figure and Section 7 table in the report need updating.

---

## 5 Dec 2026 – Session 2 (continued): head pointer everywhere, data back to the team, route planner

**Built**
- **Head pointer on every screen (D13):** the gaze dot is always shown. Guidance, arrival and survey have a *look-down options menu* in Cardboard (look down about 40 degrees). Back buttons on the focus, mission and category menus.
- **Smaller in Cardboard (D13):** panels, text and icons about 25% smaller; the camera uses its full 4:3 picture so the view is less zoomed in.
- **Data comes back (D14):** every observation is sent automatically to this computer, into `data/received/` (one file per phone). Shown on the planner page.
- **Route planner (D15):** open `http://localhost:5173/planner.html` on the computer, click the map to add survey points, save. Phones follow that route the next time the app is opened.
- **Live view (D16, D17):** `http://localhost:5173/live.html` shows what the phone is showing right now (panels, gaze dot, ring), plus a small camera picture if "Show the camera picture…" is ticked on the phone.
- **Ultra-wide camera (D18):** the app switches to the iPhone's 0.5× camera when it has one.
- **Bigger guidance arrow (D19):** solid, thick, fully opaque, about twice as big and higher in the view, still below the gaze dot; then made about half see-through (D21).
- **Options menu out of the way (D20):** see-through, lower (52 degrees down), and only shown once you look down.
- **Coursework data support:** `docs/research-group-interview.md` (interview guide for student researchers, mapped to the mark scheme) and `docs/participant-data-guide.md` + `participant-data/` (codes, anonymisation rules, an Excel workbook with one sheet per section, and a double-click export that writes one file per participant, the ReadMe and the submission zip). Filled-in participant files are kept out of git.
- 16 new unit tests (51 in total); the app builds.

**Works (desktop preview):** a route planned on the map reached the app ("3 sections, about 11 minutes, 345 metres"); an observation recorded in the app arrived in `data/received/` and the screen said "Sent to the research team"; the options menu appears below the view and moves up as you look down. The test route and test data were removed afterwards.

**Not yet checked on the iPhone:** the look-down menu angle and sizes in the viewer, the 4:3 camera, and sending data over Wi-Fi from the phone.

**Next:** plan the real route on the planner; try a full mission in the viewer outdoors.

**Questions for the design conversation**
- D14 and D17 change the privacy rule in CLAUDE.md Section 11 (data, and optionally low-resolution camera pictures, now go to the research team's computer). How should the report's ethics section and consent form word this?
- The architecture diagram needs a "research computer" box: planner page, live view and received data.

---

## 5 Dec 2026 – Session 2: remote input and look-and-wait

**Built (D11):** a Bluetooth presentation clicker now works as the frame button on the iPhone. Forward = frame button (press or hold), back = Back (the screen's secondary action). A notice confirms "Clicker connected"; any key the app doesn't use is named once, to help set up an unusual clicker.

**Why not the volume buttons:** Safari on iPhone does not pass volume-button presses to web pages; only a native app could. A native app (Capacitor) was discussed but needs a Mac or a cloud build service and an Apple developer account, so it was not chosen.

**The team's remote (A/B/C/D buttons):** a new test page, `https://<computer-ip>:5174/remote-test.html`, showed the iPhone receives C as "volume up" and D as "volume down". C is now the frame button, D is Back. In the app, C and D only changed the volume, even with a silent sound playing, and a later test showed nothing from the remote at all. The remote was dropped for the iPhone.

**Look-and-wait (D12):** in Cardboard mode, look at a menu option for 1.5 seconds to choose it (a teal ring fills round the gaze dot). To select a barrier, hold it in the circle and keep still for 2 seconds. The Cardboard button still works. Nothing is chosen until the gaze has moved, so a menu never chooses itself when it opens. 8 new unit tests (43 in total).

**Works (desktop preview, Cardboard mode):** looking at "Start a mission" and then "Lighting" chose them after the ring filled; a menu that opened with an option under the gaze dot did not choose it. Not yet tried on the iPhone in the viewer.

**Next:** try look-and-wait on the iPhone in the Cardboard viewer and tune the waits (1.5 s / 2 s); then the outdoor GPS test (D10) and saving the real campus positions.

**Questions for the design conversation**
- The arrival prompt and survey buttons are head-locked at the edges, so they cannot be looked at and still need the Cardboard button. Should they become look-at-able (e.g. a small action bar you look down to)?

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

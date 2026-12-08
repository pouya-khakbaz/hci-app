# Design decision log

One entry per non-trivial design choice. Format: **date · decision · why · requirement IDs · evidence**.
These entries become report text for Sections 4.5 (hi-fi v1) and 4.6 (hi-fi v2).

---

### D1 · 3 Dec 2026 · Build the iPhone camera adapter first
- **Decision:** the first world adapter is the phone-camera one (live rear camera + HUD on top), not the 360° emulator or Android WebXR.
- **Why:** the only test device is an iPhone. iOS Safari has no WebXR `immersive-ar`, so the camera view is the only way to see StreetSmart over the real route.
- **Requirements:** UR1, UR3, TR2.
- **Evidence:** practical constraint from the project team (device availability).
- **Trade-off:** markers are placed by head direction (compass + tilt), not anchored to surfaces, so they drift if the volunteer walks. This is stated as a limitation.

### D2 · 3 Dec 2026 · Google Cardboard mode emulates the glasses
- **Decision:** the iPhone app has a *Cardboard* mode: landscape, the camera picture is shown twice side by side (one per eye), with the HUD drawn in each half. The Cardboard's single button is the glasses' **frame button**. Menus are chosen by **looking** at an option (a gaze dot in the centre) and pressing the button. Holding the button does the secondary action (for example *Back* or *Next section*). A handheld mode (one picture, tap the screen) is kept for desktop preview and quick testing.
- **Why:** StreetSmart is a head-mounted AR concept. Wearing the phone in Cardboard is much closer to wearing glasses than holding a phone: hands are free and the view moves with the head. Looking at an option to select it is the same "select by looking" idea used for features (UR3).
- **Requirements:** UR2, UR3, UR5.
- **Evidence:** project team request; this keeps the build within "head-mounted AR" for the coursework.
- **Trade-off:** this is video see-through AR, not optical see-through, and no lens distortion correction is applied, so the picture edges look curved. Menus that you look at are *world-locked* (they stay where they opened) so the gaze dot can move across them; guidance cards are *head-locked* in the corners.

### D3 · 3 Dec 2026 · HUD styling taken from the Figma mock-ups
- **Decision:** until `docs/design-spec.md` arrives, the HUD uses the look of the four Figma mock-ups: dark translucent panels with rounded corners and a thin light border, white sans-serif text, simple line icons. Colours, one per meaning: **teal = guidance** (arrows), **red = recording** (Report barrier), **yellow = the selected feature** (outline), **amber = warning**. All are CSS variables in `src/hud/hud.css`.
- **Why:** the brief asks for one colour per meaning and for variables that can be swapped in one place when the spec arrives.
- **Requirements:** UR2.
- **Evidence:** project lead's Figma sketches (mock-ups: "Turn left" guidance, "Crossing detected", "Pick your research area", "Your path" map).

### D4 · 3 Dec 2026 · Wording changes from the mock-ups
- **Decision:**
  - "Crossing **Detected** / Add" becomes "**Survey point:** crossing / Start survey". The app never claims to detect barriers.
  - "Add Research" becomes "**Report barrier**".
  - "Welcome Back! Pick your research area" is kept; the three options use the focus labels and subtitles from the brief.
- **Why:** feedback round 1 showed participants assumed the glasses detect everything; the brief says not to reintroduce auto-detection. "Report barrier" names the action and matches the control required from the survey view.
- **Requirements:** UR3, UR4.
- **Evidence:** feedback round 1 (P1–P4).

### D5 · 3 Dec 2026 · Report barrier only once stopped at a section
- **Decision:** the red *Report barrier* control appears in the survey view (after arriving at a section), not while being guided along the path, although one mock-up shows it during guidance.
- **Why:** entry only while stationary (UR5, TR6), and each observation must belong to a section so coverage can be counted.
- **Requirements:** UR5, TR6, TR1.
- **Evidence:** brief (Section 5, TR6).

### D6 · 3 Dec 2026 · Frame button: press and hold
- **Decision:** the frame button has two actions: a **press** does the main action of the screen (or chooses the option you are looking at) and a **hold** (more than about half a second) does the secondary one. Every screen shows both in hint chips. On desktop the spacebar is the frame button.
- **Why:** Cardboard (and most glasses frames) have a single button, so one button must cover "go on" and "go back / skip".
- **Requirements:** UR5.
- **Evidence:** brief (Section 8, input adapters).

### D8 · 3 Dec 2026 · Navigation uses the phone's GPS, not Google Maps
- **Decision:** guidance uses the iPhone's own GPS (`navigator.geolocation`) and compass. The card shows the live distance ("Bus stop crossing in 35 metres") and which way to turn. The teal arrow points at the section, and the arrival prompt appears automatically within about 12 metres (more if the GPS is poor, up to 25 metres). Section positions are recorded by a facilitator standing at each one (route setup screen, `?facilitator=1`). Sections with no saved position fall back to demo mode, and "I'm here" always works as a manual override.
- **Why:** Google Maps would send the volunteer's location to Google and needs a paid API key. The brief requires that nothing leaves the device (Section 11). Straight-line GPS guidance is enough for short legs of 40–80 metres between sections.
- **Requirements:** UR1, TR1, TR2, TR5.
- **Evidence:** project team request for "proper navigation"; brief Section 11.
- **Limitations:** the arrow points in a straight line (it does not follow paths around buildings), phone GPS is accurate to about 5–15 metres, and the iPhone compass in landscape needs checking on the device. Each observation also stores the volunteer's GPS position when it was made (location of the barrier, no identity).

### D9 · 3 Dec 2026 · Light bar for Lighting missions
- **Decision:** in Lighting missions a vertical **light bar** on the right edge shows how bright the camera picture is (Dark / Dim / Bright, with a percentage). It turns amber when the reading is in the Dark band. The reading is saved with each lighting observation. If the section has no suggestion, a dark reading suggests "Dark spot" (still editable).
- **Why:** gives the volunteer an objective cue alongside their own judgement, and gives researchers a number to compare across observations.
- **Requirements:** UR4, TR3, UR2 (kept to the side, hidden with the other overlays).
- **Evidence:** project team request.
- **Limitations (for the report):** a phone camera adjusts its exposure automatically, so the reading is a **relative** brightness, not a light meter in lux. The Dark/Dim thresholds (18% / 38%) are a first guess to be tuned after sunset. Only the number is kept; the camera picture is never stored (TR5).

### D10 · 3 Dec 2026 · Practice route when no section positions are saved
- **Decision:** if the mission's sections have no saved GPS positions, the app lays them out around the volunteer when the mission starts, using real GPS and compass. The legs follow `demoBearing` and `demoDistance` in `sections.json`: 40 m ahead, then 60 m to the left, then 80 m to the right. Guidance, distance and automatic arrival then use real GPS. The guidance card says "practice route laid out around you". Positions saved on campus with route setup always take priority. Demo mode (press "I'm here") is now only used when the GPS is off or not allowed. The map screen shows the GPS status ("GPS on, accurate to 7 metres" or why it is off).
- **Why:** on the first iPhone test the user saw "no GPS". The sections had no saved positions, so the app silently used demo mode. GPS should work out of the box, and a permission problem should be visible.
- **Requirements:** UR1, TR2.
- **Evidence:** project team test on iPhone, 3 Dec.
- **Use in evaluation:** the practice route lets evaluation sessions run on any open space (sports field, car park), not only on the real campus route.

### D7 · 3 Dec 2026 · Mock-up background photos are reference only
- **Decision:** the route photos used in the mock-ups (and in `hifi pictures`) are not put in the app.
- **Why:** they appear to be Google Street View imagery (licence forbids it, brief Section 11) and show unblurred faces.
- **Requirements:** TR5.
- **Evidence:** brief Section 11.

### D11 · 5 Dec 2026 · Bluetooth clicker as the frame button
- **Decision:** a Bluetooth presentation clicker can be used as the frame button in both handheld and Cardboard modes. The forward button (Page Down, or Right/Down arrow) acts as the frame button: a short press, or a hold for the secondary action. The back button (Page Up, or Left/Up arrow) does the screen's secondary action directly (what a hold does, usually Back). A notice says "Clicker connected" the first time it is used. Any other key shows its name once, so a clicker with unusual keys can be set up. On the desktop the arrow keys keep their job of looking around.
- **Why:** the user wanted to use the iPhone's volume buttons. Safari on iPhone does not give web pages the volume buttons (only a native app can read them), but a clicker connects as a keyboard, and Safari does pass keyboard keys to the page. A small clicker in the hand is closer to a button on the glasses frame than tapping the Cardboard, and the second button gives a real "Back".
- **Requirements:** UR5 (flexible input).
- **Evidence:** project team request, 5 Dec.
- **Update, 5 Dec:** the team's remote has A/B/C/D buttons. A test page (`/remote-test.html`, lists every key, mouse, gamepad and media event the page receives) showed that Safari receives its **C** button as the key "AudioVolumeUp" and **D** as "AudioVolumeDown". So **C = frame button** and **D = Back**. A notice says "Remote connected: C = frame button, D = Back". A and B send nothing the page can use.
- **Update 2, 5 Dec:** in the app, C and D only changed the phone's volume. On the test page they had worked, but there "Start" was also playing a silent sound. The likely cause: the iPhone only passes volume keys to a web page that is playing sound. The app was changed to play a silent sound on a loop, but on the iPhone C and D still only changed the volume, and a later test run showed nothing at all from the remote. The silent sound was removed again. **Outcome:** the remote is not reliable on the iPhone, so look-and-wait was built instead (D12). Keyboard-style clickers (Page Down/Up) are still supported.
- **Limitations:** C and D may also change the phone's volume, because the page cannot stop that. C's press and release arrive together, so C cannot do a "hold"; D gives Back instead. The test page can check any other remote before an evaluation session.

### D12 · 5 Dec 2026 · Look-and-wait selection in the Cardboard viewer
- **Decision:** in Cardboard mode, looking at a menu option and keeping the gaze dot on it for **1.5 seconds** chooses it. A teal ring fills around the gaze dot to show the wait. When choosing a feature (`TARGETING`), holding the barrier in the yellow circle and keeping the head still (within 3 degrees) for **2 seconds** selects it, and a yellow ring fills around the circle. The Cardboard button still works as before. A hint chip says "Look at an option and wait" or "Hold still 2 seconds to select". Handheld mode does not use it, because you can tap.
- **Safeguard against choosing by accident:** after a choice, or when a new screen opens, nothing fills until the gaze has moved (off the option, onto another one, or more than 3 degrees). A menu that opens with an option under the gaze dot does not choose it.
- **Why:** the team's Bluetooth remote did not work reliably on the iPhone (D11). Look-and-wait needs no extra hardware and is a common way to choose in Cardboard and headset apps. It also matches "select by looking" (UR3).
- **Requirements:** UR5 (flexible input), UR3 (select the feature in place).
- **Evidence:** project team request, 5 Dec.
- **Limitations:** only menus that stay in place in the world can be looked at. The head-locked panels at the edges (arrival prompt, survey buttons, guidance) move with your head, so they still need the Cardboard button. Holding still to select could trigger while a volunteer pauses to look; the 2-second wait and the "Select this?" confirmation reduce the cost of that. Dwell times are first guesses to tune in the evaluation.

### D13 · 5 Dec 2026 · Every screen works with the head pointer; smaller HUD in Cardboard
- **Decision:** the gaze dot is shown on every screen. Guidance, the arrival prompt ("Survey point: Bus stop crossing") and the survey screen keep their text in a corner, and in Cardboard their buttons move to a **look-down options menu**: a small panel 40 degrees below level that turns with you, so looking down puts the gaze dot on its buttons (choose with look-and-wait or the Cardboard button). In handheld mode the corner buttons stay, because you can tap them. Back buttons were added to the focus, mission and category menus. In Cardboard the panels, text, icons, marker and arrow are drawn about 25% smaller, and the camera asks for its full 4:3 picture instead of 16:9.
- **Why:** project team test in the viewer: on the bus stop (arrival) screen there was no pointer and no way to choose by looking, because corner panels move with the head; and everything looked too big and zoomed in through the Cardboard lenses (a 16:9 picture loses its top and bottom, so the view is cropped more).
- **Requirements:** UR2 (centre ahead kept clear: the options menu is out of sight until you look down), UR5, UR3.
- **Evidence:** project team test, 5 Dec.
- **Limitations:** while choosing a feature (`TARGETING`) there is no options menu, because looking down at a kerb would land on it; Back there is a hold of the Cardboard button. Looking down at the ground while surveying could rest the gaze on the options menu; the 1.5-second wait and "look away first" rule (D12) make an accidental choice unlikely. The menu's angle (`TRAY_PITCH` in `hud.js`) is a first guess.

### D14 · 5 Dec 2026 · Survey data is sent to the research team's computer
- **Decision:** whenever something is recorded, the phone sends all its survey data (observations, sections checked, finished missions) to the development server it was opened from, i.e. the research team's own computer. It is saved as `data/received/phone-<random id>.json`; the planner page lists it and shows observations as red dots on the map, with a "Download all (JSON)" link. If sending fails, the phone keeps the data and tries again every 30 seconds (TR7). The submitted and summary screens say "Sent to the research team" or "Saved on this phone, will send when connected". `data/received/` is kept out of git.
- **Why:** the project team asked for the recorded data to come back to them rather than stay on the phone.
- **What is sent:** category, suggested category, severity, "not sure", the direction looked, the GPS position where the observation was made, light reading, times, review status, and a random phone id. **Never** names, photos, camera pictures or sound.
- **Changes the brief:** CLAUDE.md Section 11 says nothing leaves the device. Data now leaves the phone, but only to the research team's computer on the same Wi-Fi, never to a third party. The start screen says so. To confirm with the design conversation (ethics wording in the report).
- **Requirements:** TR7 (syncs later), TR3, TR5 (no personal data).
- **Evidence:** project team request, 5 Dec.

### D15 · 5 Dec 2026 · Route planner on the research team's computer
- **Decision:** a planner page (`/planner.html`, opened on the computer) shows an OpenStreetMap map of campus. Click the map to add survey points, drag to move them, rename, reorder, add a note, then "Save route for the phones". The route is saved as `data/route.json`; when the app opens, the phone loads it and it becomes the mission (sections, order, GPS positions, estimated time). Points with the id of a built-in section keep its details, such as the lift entrance's suggested categories (hero example and error path). A planned position wins over one saved on a phone with route setup. "Remove planned route" returns phones to the built-in example route.
- **Why:** the project team wanted to choose the route on the computer instead of walking it with the phone's route setup screen.
- **Requirements:** TR1 (mission planner builds the route), UR1, TR2.
- **Evidence:** project team request, 5 Dec.
- **Limitations:** map tiles come from OpenStreetMap (loaded only on the computer, with attribution); the phone itself still loads nothing from the internet. New points have no suggested category. The phone follows straight lines between points, so add points at corners.

### D16 · 5 Dec 2026 · Live view of the phone's screen (no camera)
- **Decision:** while the app runs, the phone sends a copy of its screen to the research team's computer several times a second (only when it changes, plus a "still here" every 3 seconds). A live-view page on the computer (`/live.html`, linked from the planner) draws it at the phone's size: panels, gaze dot, look-and-wait ring, markers and arrow, in Cardboard or handheld sizes. The **camera picture is never sent**: a plain sky-and-ground background stands in for it. Nothing is saved: the server only passes each copy on. With several phones it follows the most recently active one, or you pick one. The start screen tells the volunteer the team can watch the panels but never the camera.
- **Why:** the project team wanted to see what the phone is doing, e.g. a facilitator following a participant during evaluation.
- **Options considered:** also sending a small camera picture (rejected: images of bystanders would leave the phone, against Section 11); iPhone screen recording / an AirPlay receiver (still useful for the 2-minute video, as they include the camera).
- **Requirements:** supports evaluation (CLAUDE.md Section 10); TR5 (no images leave the phone).
- **Evidence:** project team request, 5 Dec.

### D17 · 5 Dec 2026 · Camera picture in the live view (opt-in)
- **Decision:** the live view (D16) can also show the phone's camera picture behind the panels. It is **off unless "Show the camera picture in the research team's live view" is ticked** on the phone's start screen (the tick is remembered on that phone). When on, the phone sends a small, low-quality copy (320 pixels wide, JPEG) about 3 times a second and shows a red "Camera shared" badge at the top of the view. Pictures are never saved: the server keeps only the latest one in memory to pass on, and forgets a phone after a minute of silence. The live view's status bar says whether the camera is shared, and why there is no picture if the phone has none.
- **Why:** the project team wanted to see what the volunteer sees, not only the panels (they first chose screen only, then changed their mind).
- **Changes the brief:** CLAUDE.md Section 11 says no live camera frames leave the phone. With the box ticked, low-resolution pictures of the street, possibly including bystanders, go to the research team's computer (not stored). For the evaluation, participants and the ethics form should say so, or the box should stay unticked. To confirm with the design conversation.
- **Requirements:** supports evaluation (CLAUDE.md Section 10); TR5 is relaxed while sharing is ticked.
- **Evidence:** project team request, 5 Dec.

### D18 · 5 Dec 2026 · Use the iPhone's ultra-wide (0.5×) camera
- **Decision:** after camera permission is given, the app looks for the "Back Ultra Wide Camera" and switches to it; phones without one keep the normal back camera. Overlays are placed using a field of view of about 100 degrees for the ultra-wide camera (65 for the normal one; both in `camera.js`, to tune on the device). A short notice says which camera is in use.
- **Why:** the project team asked for the 0.5× camera: it shows much more of the street, so the view in the Cardboard viewer feels less zoomed in and closer to natural sight (D13).
- **Requirements:** UR2 (seeing the path and surroundings), TR2 (overlays line up with the real feature).
- **Evidence:** project team request, 5 Dec.
- **Limitations:** the ultra-wide picture is slightly less sharp and bends a little at the edges, so markers near the edges may sit a little off; the 100-degree value is a first guess to check by turning the head with a marker in view.

### D19 · 5 Dec 2026 · Guidance arrow: solid, bigger, higher
- **Decision:** the guidance arrow is now a solid teal arrow with a dark outline and shadow, fully opaque, instead of a thin line. It is about twice as big (22% of the screen's short side handheld, 18% in Cardboard) and sits higher (bottom edge at 22% / 26% of the view height), but still below the gaze dot so the path straight ahead stays clear.
- **Why:** the project team found the thin arrow too small, too faint and too low to notice through the Cardboard viewer. A filled shape with an outline stays visible against both bright sky and dark pavement. In Cardboard it is kept a little nearer the middle because the edges of the view are blurry through the lenses.
- **Requirements:** UR1 (guided to sections), UR2 (guidance does not block the path ahead; it can still be hidden).
- **Evidence:** project team request, 5 Dec (after trying it on the iPhone).

### D20 · 5 Dec 2026 · Options menu: see-through, lower, only when looking down
- **Decision:** the Cardboard look-down options menu (D13) is now placed 52 degrees below level (was 40) and only fades in once you look down more than 20 degrees. It is see-through: a faint dark panel with no blur, buttons that let the street show through, and a dark shadow on the text so it stays readable. The option under the gaze dot still turns solid while the look-and-wait ring fills.
- **Why:** after D19 made the guidance arrow bigger and higher, the project team found the options menu got in the way of the arrow. With the wider 0.5× camera (D18) the menu's top edge could peek into the bottom of the view even when looking ahead.
- **Requirements:** UR2 (prompts never block the view of the path; overlays can be hidden), UR1 (guidance stays visible), TR6 (fewer visible overlays while walking).
- **Evidence:** project team request, 5 Dec.
- **To tune on the iPhone:** `TRAY_PITCH` in `src/hud/hud.js` (how far down the menu is) and `LOOK_DOWN_DEG` in `src/world/camera.js` (when it appears).

### D21 · 5 Dec 2026 · Guidance arrow: translucent
- **Decision:** the guidance arrow (D19) keeps its size, position and solid shape with a dark outline, but is now about half see-through (opacity 0.55).
- **Why:** the project team wanted the street to show through the arrow, so it guides without hiding the path (they first asked for a fully opaque arrow, then for more translucency after seeing it).
- **Requirements:** UR2 (guidance never blocks the view of the path), UR1.
- **Evidence:** project team request, 5 Dec.

### D22 · 5 Dec 2026 · Survey points keep you on track; report a barrier anywhere
- **Decision:** the planned survey points are now **checkpoints along the route**, not places to stop. The arrow always points to the next point; when the volunteer walks past it, the next one is shown, with no screen in between. The guidance card says **"On track"**, or **"Off the route"** with the distance when they are more than 20 metres (or the GPS error, if larger) from the planned line. **"Report barrier"** is available the whole time (frame button press, the look-down menu, or a tap in handheld mode); after submitting, the volunteer goes straight back to the route. The old `ARRIVAL` and `SURVEY` screens are removed. "Next point" moves on by hand (no GPS, or a point that can't be reached), and "End mission" goes to the summary at any time; at the end of the route the card says so and the press becomes "Finish mission".
- **How "passing" works (`src/core/tracking.js`):** a point is passed when the volunteer is within 8–15 metres of it (wider when the GPS is less sure), or when they are already on the next stretch of the route and closer to the point after it. Several close points can be passed at once. GPS readings worse than 30 metres never move the volunteer on.
- **Coverage (UR6):** each point passed counts as "checked, no barrier found" for the researchers unless something was reported there. Each observation is filed under the route point nearest to where the volunteer stood (TR2), so the lift-entrance suggestion and the evaluation's error path still work.
- **Diagnostics:** the live view now shows GPS accuracy, the iPhone's compass reading, which way the camera faces, the screen angle, the distance and direction to the next point, and how far off the route the phone is. No position is sent for this.
- **Why:** on the first walk with the planned route, guidance did not work well. The 20 planned points are mostly 10–25 metres apart, while the iPhone's GPS was off by 5–39 metres in the test data, so the old 12–25 metre "arrived" circle stopped the volunteer at the wrong moments, and every arrival took the arrow away and opened the survey screens. The project team wanted the points only to check the volunteer is going the right way, and to be able to submit research wherever they are.
- **Changes the brief:** CLAUDE.md Sections 6 and 7 (HTA steps 2–3 and the `ARRIVAL`, `SURVEY` and `MARK_CLEAR` states). Steps 2 "Go to section" and 3 "Survey section" become one step: walk the route, following the arrow, and record a barrier (step 4) whenever one is seen. To take back to the design conversation for the report's HTA figure.
- **Requirements:** UR1, UR3, UR4, UR5, UR6, TR1, TR2.
- **Evidence:** project team walk test with the iPhone, 5 Dec.

### D23 · 5 Dec 2026 · An online copy on GitHub Pages; routes sent to phones in a link
- **Decision:** the app, the route planner and the live view page are also published on **GitHub Pages** at `https://pouya-khakbaz.github.io/hci-app/`, rebuilt automatically on every push to `main` (`.github/workflows/pages.yml`, which also runs the tests). This online copy is built with `VITE_HOSTED=1` (`src/config.js`): it has no research computer behind it, so observations **stay on the phone**, there is no live view, and the planner cannot save. Instead the planner's **"Send to phone"** button writes the route into a link (`#route=…`, `src/core/routeLink.js`) and shows it as a **QR code**; opening the link starts the app with that route, and the phone keeps it until it opens another route link. The planner keeps the route being edited in the browser. The route saved in the repository (`data/route.json`) is built into the app as the default.
- **Route order on a phone:** a route link just opened → the route on the team's computer (only when the app is loaded from the computer) → a route link opened earlier → the built-in route → the example route in `sections.json`.
- **Why:** the project team wanted the app available all the time, without the computer switched on and on the same Wi-Fi, and wanted to plan routes there too. A static host cannot store anything, so the route travels in the link rather than being saved to a server. Saving the route to GitHub from the planner was rejected: it would need a GitHub access key typed into the page.
- **Privacy:** the online copy sends nothing anywhere (closer to CLAUDE.md Section 11 than the computer setup, D14). The only things loaded from the internet are the app itself and, on the planner, OpenStreetMap map tiles. The repository has to be public for free GitHub Pages; participant data, `data/received/` and filled-in workbooks are never committed (`.gitignore`).
- **What stays on the computer:** evaluation sessions that need the live view (D16) or the data sent back (D14) still use `npm run dev` / `npm run phone`. The computer's planner also has "Send to phone"; its link opens the online copy.
- **Requirements:** TR1 (routes planned by the researchers), TR5 (no personal data leaves the phone), TR7 (works without a connection to the research computer).
- **Evidence:** project team request, 5 Dec.

### D24 · 8 Dec 2026 · Record accessible features as well as barriers
- **Decision:** each focus now also lists **accessible features** that are present, in their own group under an "Accessible features" label below the barriers. Step-free access: Lift; Ramp or dropped kerb present. Tactile & signage: Tactile paving present; Sign to the lift or step-free route. Lighting: Well-lit route. Every category in `src/data/focuses.json` has a `kind` ("barrier" or "feature"). The heading of the category list is now "What did you find?". The red "Report barrier" button stays as it is. Preview says "Accessible feature" (or "Barrier") beside the category, Submitted says "Accessible feature saved – awaiting review", and the summary counts barriers reported and accessible features recorded separately.
- **Data:** `kind` is saved with each observation, so it is included in what the phone sends to the research computer and in the planner's "Download all (JSON)"; the planner's received-data list shows "(accessible feature)" or "(barrier)".
- **Not changed:** the Details screen still asks "How much does it affect the path?" for a feature (it is optional and "Skip" is the default); the rules for this round were to change only what was listed.
- **Why:** researchers need to know where good access exists as well as where it fails (a lift or dropped kerb that is present is as useful for route planning as one that is missing).
- **Requirements:** UR4, TR3 (the report will say "barrier or accessible feature").
- **Evidence:** hi-fi v2 change list, 8 Dec (report 1.1, 2.2–2.4).

### D25 · 8 Dec 2026 · Earlier records shown on the feature
- **Decision:** two route points carry an earlier record (`pastRecord` in `src/data/sections.json`): an Obstruction, "Fencing across dropped kerb", at the bus-stop crossing, and a Lift, "Lift beside the steps – working", at the lift entrance, both reported 3 Dec. When the volunteer is within 30 metres (or the point is next, without GPS), a small world-locked pin shows the category and "Reported 3 Dec". Looking at the pin for 2 seconds (or tapping it in handheld mode) opens the new **`PAST_RECORD`** screen: "Still there / Cleared" for a barrier, "Still working / Not working" for a feature, and "Back to the route". The answer is saved as a new observation with today's date, the earlier record's category and kind, `recheckOf` (the earlier record's id) and `answer`; then the volunteer is back on the route, where the card says "Earlier record updated: …". Each record can be answered once per mission; the pin is hidden while recording is locked for walking (TR6) and when overlays are hidden (UR2). The summary counts "earlier records checked".
- **Route points:** in `data/route.json`, point 3 now has the id `bus-stop-crossing` and point 13 the id `lift-entrance`, so they pick up these records (and those sections' suggested categories, which keeps the evaluation's error path). Their positions were not changed; if they are not at the real crossing and lift, move them in the planner.
- **Why:** this is AR reason 2: comparing an earlier observation with the same feature on a later visit, in place. It answers round 1 feedback asking for "last seen / still there / cleared".
- **Requirements:** UR7 (see earlier observations and their status), UR4, TR3, TR4.
- **Evidence:** hi-fi v2 change list, 8 Dec (report 2.4, 4.6.3); feedback round 1 (L1–L4).

### D26 · 8 Dec 2026 · Route name: "Bus stop to the Library"
- **Decision:** the route is called "Bus stop to the Library" in `data/route.json`, the mission card and the `_about` text of `src/data/sections.json`. The mission's internal id (`bus-stop-to-parade`) and the lift-entrance section's name are unchanged.
- **Why:** the report names the route "the University of Bath bus stop to the Library".
- **Requirements:** TR1.
- **Evidence:** hi-fi v2 change list, 8 Dec (report 1.1, 2.2).

### D27 · 8 Dec 2026 · Participant codes R, L, P and W
- **Decision:** the data tools use the report's codes: requirements **R1–R12** (sheets A and B together), lo-fi feedback rounds 1 and 2 **L1–L4** (the same four people in both rounds, so sheet C has a Round column and the export puts both rounds in one file per person), hi-fi v1 feedback round 3 **P5–P7**, and the formal evaluation **W01–W10** (folder `W_evaluation/W01/`, files `W01_SUS.jpg`, `W01_log.json`). Changed in `docs/participant-data-guide.md`, `participant-data/build_workbook.py` and the blank workbook it makes, the templates (`W_evaluation-session.txt` replaces `E_…`), and `export_participant_data.py` (which checks the codes and lists what they mean in the ReadMe it writes). `Export to zip.bat` contains no codes, so it is unchanged.
- **Note:** the team's working copy of the workbook (in Downloads) was not opened or changed; its codes need renaming by the team.
- **Why:** the report (3.5) and the data zip use R, L, P and W codes.
- **Requirements:** TR5 (participant codes, no names).
- **Evidence:** hi-fi v2 change list, 8 Dec.

### D28 · 8 Dec 2026 · Cardboard mode: no button to press
- **Decision:** in Cardboard mode the screen never mentions pressing or holding a button. The "Press …" / "Hold …" hint chips are shown only in handheld mode; Cardboard shows look-and-wait chips instead ("Look and wait to select", "Hold still 2 seconds to select", "Look at the pin and wait to check it", "Look down for options"). Targeting says "Put it inside the circle and hold still 2 seconds to select. A yellow highlight marks it."; the category list ends "look at a category and wait.". Every action that was only on a button hold is reachable by looking: "Back to the route" is now in the look-down options menu while targeting, and "Hide guidance" was already there. Tap and keyboard still work in handheld mode and on the desktop.
- **Why:** the Cardboard viewer used for the evaluation has no button; every choice is made by looking (D12, D13).
- **Requirements:** UR5 (flexible input), UR2.
- **Evidence:** hi-fi v2 change list, 8 Dec (report 3.5, 4.6.1).

### D29 · 8 Dec 2026 · "Report survey" and "Stop moving"
- **Decision:** the red button on the route (and its hint chip) now says **"Report survey"** instead of "Report barrier" (same colour and position). The safety warning on the mission map and focus screens says **"Stop moving"** instead of "Stop walking".
- **Why:** since D24 the same button also records accessible features such as a lift, which is not a barrier. "Stop walking" assumes everyone walks; "Stop moving" includes wheelchair users and other volunteers who do not walk. Changes the D24 note that kept the "Report barrier" label.
- **Requirements:** UR4, UR5; inclusive wording for people with access needs (Section 3).
- **Evidence:** project team request, 8 Dec.

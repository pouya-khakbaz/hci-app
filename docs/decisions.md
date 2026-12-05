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
- **Limitations:** C and D may also change the phone's volume, because the page cannot stop that. C's press and release arrive together, so C cannot do a "hold"; D gives Back instead. The test page can check any other remote before an evaluation session.

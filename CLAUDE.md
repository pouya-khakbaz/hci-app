# StreetSmart – AR citizen-science survey tool

*Version 2 – 3 Dec 2026. Changes since v1: visual design source and placeholder-styling rule (Section 7), how the user works in the desktop app and phone testing steps (Section 9), `docs/design-spec.md`, `docs/design/`, `docs/screens/` and `docs/progress.md` added (Sections 9 and 13).*

*Repo changes, 3 Dec 2026 (agreed with the user in the build conversation, see `docs/decisions.md` D1–D3): testing is on an **iPhone, worn in a Google Cardboard viewer**. The **camera adapter** (live camera + HUD, with a side-by-side Cardboard mode) is now the **first** world adapter to build, ahead of the 360° emulator (Sections 8 and 12). HUD styling follows the user's four Figma mock-ups until `docs/design-spec.md` arrives (Section 7).*

*Repo change, 5 Dec 2026 (`docs/decisions.md` D22): survey points are now **checkpoints that keep the volunteer on the route**, passed automatically by GPS; a barrier can be reported **anywhere** along the route. The `ARRIVAL` and `SURVEY` states (and the planned `MARK_CLEAR`) are replaced by one walking state, `GUIDANCE`; passing a point counts as "checked, no barrier found". Sections 6 and 7 below still show the earlier design until the design conversation updates them.*

*Repo change, 5 Dec 2026 (D23): an **online copy** is published on GitHub Pages (`https://pouya-khakbaz.github.io/hci-app/`) on every push to `main`. It keeps all data on the phone; routes reach phones as a link / QR code from the planner. The computer set-up (`npm run dev` / `npm run phone`) is still used for evaluation sessions with the live view and data sent back.*

*Repo change, 8 Dec 2026 (D24–D28, hi-fi v2 before the formal evaluation): volunteers can record **accessible features** (e.g. Lift) as well as barriers; **earlier records** appear as pins on two route points and are answered on a new `PAST_RECORD` screen; the route is "Bus stop to the Library"; participant codes are R, L, P and W (W01–W10 for the evaluation); Cardboard mode uses look-and-wait wording only (no button).*

This file is the design brief for the StreetSmart app. Read it before doing anything in this repo. It captures decisions already made with the project lead in a separate design conversation; treat them as settled unless the user says otherwise. When you make a new design decision, record it in `docs/decisions.md` (see "Working conventions").

---

## 1. Context

- **What this is:** the working implementation for a model solution to the University of Bath CM22011 HCI 1 coursework ("Augmented Reality Design Challenge"). The project lead is the unit lecturer; the finished report, video and prototype will be shown to students as an exemplar, so **code, comments and docs should be clear enough for second-year students to read**.
- **Coursework rules that affect the build:**
  - Domain: citizen science and/or science communication. **StreetSmart is citizen science only.**
  - Must be mobile AR or head-mounted AR. StreetSmart is **head-mounted AR**; the phone build is an **emulation of the glasses** (phone held at eye level). Say so in UI copy and docs.
  - The spec allows "a high-fidelity prototype or a basic implementation". This app is the basic implementation and becomes hi-fi v1 / v2.
  - All participants must be University of Bath students. **No personal data is collected by the app**: no names, no raw audio, no photos of real people stored or sent anywhere.
  - Evaluation needs ≥ 10 participants doing a run-through + a validated questionnaire (SUS). The app must support this (see Logging).
- **Report structure it feeds:** Section 4.5 (hi-fi v1), 4.6 (hi-fi v2), 4.7 (requirements traceability table), Section 5 (evaluation), and the 2-minute video.

## 2. The concept in one paragraph

StreetSmart guides student volunteers on **survey missions** around campus (bus stop → the Parade on the Bath campus is the reference route). The glasses guide the volunteer to path **sections that have not been checked yet**. At each section the volunteer stops, scans for barriers, and either **records an observation** (selecting the real feature by looking at it, choosing a category, adding optional details, previewing and submitting) or **marks the section as clear** ("checked, no barrier"). Observations go to **independent review** before researchers use them. Accessible route planning for wheelchair users is the downstream use of the data and is **Future Work, not built**.

### Why AR (the two reasons the design must demonstrate)
1. **In-place selection:** the volunteer selects the actual kerb / entrance / obstruction by looking at it (crosshair), which is less ambiguous than dropping a map pin.
2. **Past records in place:** on repeat surveys, earlier observations appear on the feature itself with their date, so the volunteer can judge whether conditions changed ("still there" / "cleared").

### How the concept changed (important history)
Lo-fi v1 was **navigation-first** (glasses auto-detected barriers and rerouted the user; reporting was secondary). Feedback round 1 (P1–P4) showed people could not find reporting, assumed the glasses detect everything, found categories overlapping, did not know what happened to a report, and wanted "last seen / still there / cleared". So the concept was **refocused on survey missions**. Do **not** reintroduce automatic rerouting or auto-detection as primary features.

## 3. Stakeholders

| Group | Role | Needs the app must respect |
| --- | --- | --- |
| Student volunteers | Primary users / contributors | Short guided missions, quick correctable recording, no distraction while walking |
| People with access needs | Beneficiaries / advisers | Observations describe **conditions, not verdicts** ("steep slope", never "inaccessible"); they are not made to report while negotiating barriers |
| Researchers | Data users | Consistent categories, coverage ("checked, no barrier"), review status |
| Estates / council | Decision makers | Reviewed, location-tied evidence (export is Future Work) |

## 4. Three research focuses (mission types)

Shown as buttons when starting a mission. Labels name what is checked, not who it is for.

| Button | Subtitle | Category list in the record flow |
| --- | --- | --- |
| **Step-free access** | Kerbs, ramps, slopes, crossings | Missing dropped kerb · Steep slope · Damaged surface · Narrow path · Crossing problem · Obstruction |
| **Tactile & signage** | Tactile paving, signs, obstacles | Missing/damaged tactile paving · Unclear or missing sign · Head-height obstacle · Obstruction |
| **Lighting** | Dark spots, broken lights | Broken light · Dark spot (best surveyed after sunset) |

Every list also has **Other**. Categories come from Barczyszyn et al. (route factors: slope, surface, crossings, kerbs) and the requirements survey.

## 5. Requirements (survey-mission set — use these IDs everywhere)

**User requirements**

| ID | Requirement | Priority |
| --- | --- | --- |
| UR1 | See which nearby sections need surveying and get guided to them | Must |
| UR2 | Guidance and prompts never block the view of the path or traffic; overlays can be hidden | Must |
| UR3 | Select the exact feature in place and confirm before recording | Must |
| UR4 | Quick, correctable recording: category, details, uncertainty, preview, cancel | Must |
| UR5 | Flexible input (frame button, voice), pause and skip, entry only while stationary | Must |
| UR6 | Mark a section as checked with no barrier found | Should |
| UR7 | See the review status of observations and how they are used | Should |
| UR8 | Missions respect the volunteer's own mobility constraints | Could |

**Technical requirements**

| ID | Requirement | Priority |
| --- | --- | --- |
| TR1 | Mission planner ranks unchecked sections and builds a route within constraints | Must |
| TR2 | Positioning anchors each observation to a feature and location | Must |
| TR3 | Observation data model: category, location, time, severity, uncertainty, photo, status | Must |
| TR4 | Independent review workflow (pending → checked / disputed) before data is used | Must |
| TR5 | Privacy: faces and number plates blurred on device; no personal data; user can delete | Must |
| TR6 | Safety: entry locked while moving; limit on visible overlays | Should |
| TR7 | Works offline and syncs later | Could |

Every feature you build should map to at least one ID. Put the ID in a code comment where the requirement is implemented (e.g. `// UR6: mark section as clear`). The report's traceability table (Section 4.7) is built from this.

## 6. Hierarchical task analysis (the app's flow follows this exactly)

**0. Complete a survey mission**
*Plan 0: do 1; then 2–3 for each section in the mission, doing 4 for each barrier found; then 5. Pause or skip a section at any time.*

1. **Start mission** — 1.1 Put on glasses · 1.2 View map · 1.3 Choose focus · 1.4 Choose mission · 1.5 Review guide
   *Plan 1: 1.1–1.4 in order; 1.5 on a first mission or when the focus changes.*
2. **Go to section** — 2.1 Follow AR cues · 2.2 Toggle overlays · 2.3 Stop at prompt
   *Plan 2: 2.1 until arrival, 2.2 at any time, then 2.3.*
3. **Survey section** — 3.1 Scan section · 3.2 View past records · 3.3 Mark as clear
   *Plan 3: 3.1; 3.2 if earlier records exist; if a barrier is found do 4, otherwise 3.3.*
4. **Record barrier** — 4.1 Select feature · 4.2 Set category · 4.3 Add details · 4.4 Take photo · 4.5 Preview & correct · 4.6 Submit
   *Plan 4: 4.1–4.2 (categories depend on the focus chosen in 1.3); 4.3–4.4 optional; 4.5; then 4.6, or back to 4.2 to correct.*
5. **Finish mission** — 5.1 View summary · 5.2 Check status
   *Plan 5: 5.1; 5.2 now or later.*

## 7. Screen / state behaviour (what each step looks like)

UI rules for every screen:
- **Head-locked HUD** (HTML) stays in the **lower third and sides**; the centre-ahead area is kept clear (UR2).
- **World-locked** elements (path arrow, feature outline/marker, past-record pins) are drawn in 3D in the scene.
- Large text (readable outdoors), high contrast, translucent dark panels. One colour per meaning: guidance, recording, warning.
- Units written in full ("Crossing in 5 metres", never "5M").
- Every screen shows which **frame button / voice command** applies (hint chips).

| State | HTA | Shows |
| --- | --- | --- |
| `MISSION_MAP` | 1.2 | Nearby sections: unchecked vs checked |
| `CHOOSE_FOCUS` | 1.3 | Three focus buttons (Section 4) |
| `CHOOSE_MISSION` | 1.4 | Mission cards: sections, est. time, constraints (UR8, simulated) |
| `GUIDE` | 1.5 | "What to look for" card with category icons |
| `GUIDANCE` | 2.1–2.2 | Path arrow to next section; distance in metres; overlays toggle |
| `ARRIVAL` | 2.3 | "Stop here to survey [section]" |
| `MOVING_LOCK` | TR6 | "Recording paused while moving" (overlay, any recording state) |
| `SURVEY` | 3.1–3.2 | Checklist for the focus; past-record pins with date + "still there / cleared" |
| `MARK_CLEAR` | 3.3 | "No barrier found" confirmation (UR6) |
| `TARGETING` | 4.1 | Crosshair; on select, marker/outline at the feature + "Select this?" |
| `CATEGORY` | 4.2 | Short focus-specific list beside the feature; system suggestion highlighted, always editable |
| `DETAILS` | 4.3 | Severity labels "Minor / Passable with care / Path blocked", "Not sure" toggle, voice note (optional, "Skip" pre-selected) |
| `PHOTO` | 4.4 | Optional capture; thumbnail with faces blurred (TR5) |
| `PREVIEW` | 4.5 | All fields + location pin, each editable; Submit / Cancel |
| `SUBMITTED` | 4.6 | "Observation saved – awaiting review" + "Saved, will sync when online" icon (TR7) |
| `SUMMARY` | 5.1 | Sections checked, observations made, how they feed the study |
| `REVIEW_STATUS` | 5.2 | Each observation: pending / checked / disputed |

Also required: a **"Report barrier" control available from the main survey view** (feedback round 1), and an **error path** for evaluation: one section where the suggested category is deliberately wrong so participants must correct it at `PREVIEW`.

### Where the visual design comes from (updated 3 Dec)
- The interface's visual design is being produced **outside this repo**, in the design conversation: the project lead's Figma sketches are being turned into mock-up screens and a written spec.
- These will arrive as **`docs/design-spec.md`** (colours, type sizes, panel styles, hint chips, safe zones, world-locked vs head-locked elements) and **`docs/design/`** (PNG mock-ups per state, plus any Figma exports).
- **Until `docs/design-spec.md` exists:** use simple, neutral placeholder styling (translucent dark panels, white text, one accent colour, defined as CSS variables in `hud.css` so they can be swapped in one place). Do not spend time polishing visuals; focus on structure and flow.
- **When the spec arrives:** apply it through those CSS variables and the HUD components, and check every state against the mock-ups.
- **Figma exports** (HTML/CSS from plugins or "Copy as code") are **reference only**. They use fixed pixel positions for one screen size; rebuild them to fit any phone screen and the safe-zone rules. Background photos in mock-ups represent the live camera, so they are never part of the HUD.

## 8. Architecture

Build the core once; swap only the edges.

```
Input adapters  →  Core (platform-free)  →  HUD (head-locked HTML, same everywhere)
(button, voice,     command bus              +
 motion)            flow state machine       World adapter (swappable):
                    data store                 - Phone AR (Android, WebXR)
                    logger                     - Camera fallback (iPhone)
                                               - 360° emulator (desktop)
                                               - Headset (Quest AR/VR) – later
```

- **Input adapters** turn raw input into **commands** on the command bus. Nothing else listens to raw input.
  - Frame button: on-screen button on phone, spacebar on desktop.
  - Voice: Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`), small fixed grammar. Must be optional; if unsupported, hide voice hints.
  - Motion: `devicemotion` (phone) or a manual "walking / stopped" toggle (desktop and evaluation). Emits `MOVING` / `STOPPED`.
- **Commands** (initial set): `SELECT`, `REPORT`, `NEXT`, `BACK`, `MARK_CLEAR`, `SKIP`, `PAUSE`, `TOGGLE_OVERLAYS`, `CONFIRM`, `CANCEL`, `SET_CATEGORY:<id>`, `SET_SEVERITY:<id>`, `TOGGLE_UNSURE`, `STILL_THERE`, `CLEARED`, `MOVING`, `STOPPED`.
- **Flow state machine:** one state per row in Section 7. Pure JS, no DOM or Three.js imports, unit-testable. Guards enforce TR6 (no recording states while `MOVING`).
- **Data store:** in-memory + `localStorage` (wrap in try/catch). Seeded from `src/data/sections.json`. No backend. Review status is **simulated** (pending → checked after a delay; one seeded "disputed" example).
- **Logger:** anonymised event log for evaluation (see Section 10).
- **World adapter interface** (every adapter implements the same methods):
  - `start()`, `stop()`
  - `getTargetHit()` → the point under the crosshair (or `null`)
  - `placeMarker(id, pose, style)`, `removeMarker(id)`
  - `showArrow(toPose)`, `hideArrow()`
  - `showPins(records)`
  - `capabilities` → `{ realWorld: bool, hitTest: bool, headTracking: bool }`

### World adapters
1. **360° emulator (desktop) — build first.** Three.js scene with an equirectangular photo on an inverted sphere per section; mouse drag (and phone gyro if available) to look around; crosshair = raycast against invisible hit-zones defined in `sections.json` (each with a suggested category). Lets us develop and run evaluation sessions on a laptop. If no 360° photos are available yet, support flat photos with left/right pan.
2. **Phone AR (Android Chrome, WebXR) — build second.** `immersive-ar` session with `requiredFeatures: ['hit-test']`, `optionalFeatures: ['dom-overlay', 'anchors']`, `domOverlay: { root: <HUD element> }`. Crosshair = hit-test result from the viewer's centre; `SELECT` places an anchored marker at that point. The phone cannot *recognise* a kerb — it anchors the point the volunteer chooses; state this as a limitation.
   - Sections and guidance: GPS (`geolocation.watchPosition`) + compass heading for the arrow, plus a **demo mode** that places sections relative to the start position so it works indoors and in evaluation rooms.
3. **Camera fallback (iPhone).** iOS Safari does not support WebXR `immersive-ar`. Use `getUserMedia` rear camera as a video background + `DeviceOrientationEvent` (call `requestPermission()` on iOS) for head direction; markers are screen-space only (no anchoring). ~~Lower priority.~~ **Changed 3 Dec: built first** (D1). It has two display modes: *handheld* (one view) and *Cardboard* (two side-by-side views, one per eye, the Cardboard button acts as the frame button, menus are picked by looking at them) (D2).
4. **Headset (later).** Same WebXR AR code should run in the Meta Quest Browser in passthrough; a VR variant can reuse the 360° emulator scenes. Keep adapter code free of phone-only assumptions where easy.

## 9. Tech stack and project layout

- **Vite + plain JavaScript (ES modules) + Three.js.** No framework. Keep files small and well commented.
- **How the user works:** the user builds this with Claude Code in the **Claude desktop app (Code tab)**, not in an IDE. They are not comfortable running terminal commands, so:
  - Run installs, the dev server and tests yourself, and use the desktop app's Browser pane to preview changes.
  - Keep a `.claude/launch.json` so the preview starts with one request.
  - Explain each step in plain language and say what the user should look at in the preview.
- **Phone testing:** HTTPS is required for camera, WebXR and motion sensors on phones. Use `@vitejs/plugin-basic-ssl` and `vite --host`, then tell the user the exact address to open on their phone (`https://<computer-ip>:5173`). The phone must be on the same Wi-Fi, and the user taps through the certificate warning once. Alternatively deploy to GitHub Pages. Debug Android with `chrome://inspect`.
- Desktop WebXR testing can use the Immersive Web Emulator browser extension.

Suggested layout:
```
/src
  main.js                 – picks adapters from capabilities, wires everything
  core/
    commands.js           – command names + bus
    flow.js               – state machine (Section 7)
    store.js              – sections, observations, localStorage
    logger.js             – evaluation event log + JSON export
  input/
    button.js  voice.js  motion.js
  world/
    adapter.js            – interface / docs
    emulator360.js  webxrAR.js  cameraFallback.js
  hud/
    hud.js                – renders state → HTML panels
    hud.css
  data/
    sections.json  focuses.json
/public
  panoramas/              – campus 360° photos (faces blurred)
/docs
  decisions.md            – design decision log (see conventions)
  design-spec.md          – visual design spec (arrives from the design conversation)
  design/                 – mock-ups per state (PNG) and Figma exports (reference only)
  diagrams/               – exported diagrams (SVG + PNG)
  screens/                – screenshots of each built state, for the report and video
  evaluation.md           – tasks, SUS, logging notes
/tests
  flow.test.js            – Vitest unit tests for the state machine
```

## 10. Evaluation support (Section 5 of the report depends on this)

- **Tasks** (each gets a start point reachable from a facilitator menu, hidden behind a long-press or `?facilitator=1`):
  1. Start a Step-free access mission and reach the first section
  2. Mark a section as clear
  3. Record the lift-entrance barrier (temporary obstruction) end to end
  4. Correct a wrong category suggestion at the preview (the error path)
  5. Check the review status of your observations
- **Logger records:** participant code entered by the facilitator (P1, P2…; never names), task id, state transitions, commands with timestamps, task duration, errors (e.g. back-tracks, cancels, wrong category submitted). **No audio, no images.**
- **Export:** download the log as JSON per participant (`P05_log.json`) for the anonymised data zip.
- **SUS** is done on paper or a separate form, not in the app.

## 11. Privacy and ethics (non-negotiable)

- Nothing leaves the device; no analytics, no network calls except loading the app.
- Voice: use recognition results only as commands; never store audio.
- Photos (step 4.4): in the prototype, use **pre-prepared example images with faces already blurred**; do not save live camera frames. Show the blur as part of the design (TR5).
- Campus panoramas must have faces and number plates blurred before they go in `/public`.
- Google Street View imagery must **not** be used (licence).

## 12. Build plan

Work in this order. Each phase ends with something the user can run. *(Reordered 3 Dec, D1: the iPhone camera adapter with Cardboard mode is phase 4; the 360° emulator moves to phase 7.)*

1. **Scaffold:** Vite project, folders above, `sections.json` with 3 sections on the bus stop → Parade route (one of them the **lift entrance with a temporary orange barrier** – the hero example), focuses, empty `docs/decisions.md`.
2. **Core:** command bus, flow state machine for the core path (`MISSION_MAP → CHOOSE_FOCUS → CHOOSE_MISSION → GUIDANCE → ARRIVAL → SURVEY → TARGETING → CATEGORY → DETAILS → PREVIEW → SUBMITTED → SUMMARY`), store, unit tests.
3. **HUD:** HTML panels for each state, hint chips, safe-zone layout.
4. **iPhone camera adapter** (handheld + Google Cardboard modes) → full core path runnable on the iPhone; desktop preview uses the same adapter with drag-to-look.
5. **Remaining states:** `GUIDE`, `MARK_CLEAR`, `PHOTO`, past-record pins, `REVIEW_STATUS`, `MOVING_LOCK`, error path.
6. **Logger + facilitator menu + export.**
7. **360° emulator adapter** (desktop, for evaluation sessions indoors); a Cardboard VR variant can reuse its scenes.
8. **Voice adapter.**
9. **Android WebXR adapter** + demo mode (if time; no Android phone yet).
10. Hi-fi v2 changes from the heuristic review and feedback round 3 (record each in `docs/decisions.md` with the feedback that caused it).

## 13. Working conventions

- **Decision log:** for every non-trivial design choice, append to `docs/decisions.md`: date · decision · why · requirement IDs · evidence (participant / heuristic / paper). This becomes report text for 4.5 and 4.6.
- **Diagrams:** save every diagram you make to `docs/diagrams/` as SVG (and PNG if possible) and list it in `docs/diagrams/README.md`. The project lead wants all diagrams exportable later.
- **Requirement IDs in comments** where a requirement is implemented.
- **Screenshots** of each state (desktop emulator, 1920×1080) into `docs/screens/` when a phase is done — they become report figures and video material.
- Keep the core free of DOM/Three.js imports so it stays testable and portable to the headset.
- Explain what you are doing in plain language; the user is building this to teach students.
- **Keeping in sync with the design conversation:** this repo is the only shared context. When the user says a file such as `CLAUDE.md` or `docs/design-spec.md` has been updated, re-read it before continuing and say briefly what changed for the build.
- At the end of each working session, add a short entry to `docs/progress.md`: what was built, what works, what is next, and any questions for the design conversation. The user takes this back to the design conversation to update the report.

## 14. Open questions (ask the user when relevant)

- ~~Which phones are available for testing (Android, iPhone, both)?~~ Answered 3 Dec: iPhone, in a Google Cardboard viewer.
- Are campus 360° photos available yet? (Phone camera photo-sphere / panorama mode works.)
- Wearable concept render: is it being done separately (Blender) or should the app show a glasses frame overlay?
- Exact sections on the route beyond the three seed sections.
- Has `docs/design-spec.md` arrived yet? (If not, use placeholder styling; see Section 7.)

## 15. Related material (outside this repo)

The design conversation, report drafts and diagrams live in the user's claude.ai Project "hci cw":
- Section 4 report draft and step-by-step checklist (Claude doc "Section 4 – Step-by-Step Skeleton", Final tab)
- `claude/todo.md` (overall to-do), `claude/hta.md` (HTA + LaTeX figure), `claude/diagrams/` (architecture diagram + index)
- Requirements survey questions and lo-fi feedback (P1–P4) are in the team's working Word document.

# Participant data guide: recording our anonymised data sets

This is our working guide for collecting, anonymising and submitting participant data. Work through it **section by section**: before each data-collection session, read the rules (Part 1) and that section's checklist (Part 3); afterwards, fill in the template and update the participant log (Part 4).

**Where the data goes:** one Excel workbook, `StreetSmart participant data.xlsx`, with one sheet per section (A–F) and one row per participant. The working copy is in `Downloads\StreetSmart participant data\`; a blank copy and the tools are in [`participant-data/`](../participant-data/). When we're ready to submit, **double-click `Export to zip.bat`**: it turns every row into its own file (the spec requires one file or folder per participant), writes the `ReadMe.txt`, adds SUS scans and app logs from the `Scans and logs` folder, and makes the zip. Rows without consent and University of Bath confirmation are left out, and it warns about email addresses, bad or repeated codes. The workbook's *Summary* sheet counts participants and works out SUS scores.

The `.txt` forms in `participant-data/_templates/` are **printable paper sheets** for use during a session; type the answers into the workbook afterwards.

---

## Part 1. Rules (from the coursework spec)

| Rule | What it means for us | Spec |
| --- | --- | --- |
| **Only University of Bath students** take part | Check before every session. Staff, friends from other universities and family can't take part. Breaking this could count as academic misconduct. | Section 2, FAQ |
| **No personally identifiable information** | No names, emails, usernames, audio, video or images of participants. Replace names with codes (R2, L1, W03…). Also remove things that identify someone indirectly: their course plus year, their society, their research group's name, where they live. | 3.3 |
| **Keep the data unmodified** | Don't tidy, summarise or "improve" what participants said. The only changes allowed are redactions, marked like `[REDACTED: name]` or `[REDACTED: course]`. If an interview wasn't recorded word for word, say so in the notes ("notes, not a transcript"). | 3.3, Evaluation |
| **No GenAI on participant data** | Don't paste notes or answers into Claude, ChatGPT or any AI tool to transcribe, summarise, code or anonymise them. Do it by hand. (Using AI to make *this guide and the blank templates* is ideation and is acknowledged in our report.) | Section 5 |
| **Data not in the zip doesn't count** | Any engagement without its unmodified data in the zip is treated as though it never happened. Record every session, including short pilot or feedback sessions. | 3.3 |
| **No incentives** | Participants can't be paid. | FAQ |
| **Report it in a balanced way** | Report negative findings as well as positive ones; the markers will compare the report with the zip. | 3.3 |

### Consent (say before every session)

> "We're running a study for a University of Bath HCI coursework project. Taking part is voluntary, you can skip any question or stop at any time, and you can ask us to remove what you said. We won't record your name, voice or face. Our notes will be anonymised and submitted with our coursework. Are you a current University of Bath student, and are you happy to take part?"

Tick "consent given" and "UoB student confirmed" in the template. Never write the participant's name on the template.

### The name key (who is who)

If we need to know which code belongs to whom (e.g. someone asks to withdraw), keep **one** list of names and codes **separately**: on paper, or in a private file **outside this repo and outside the zip**. Delete it after the coursework is marked. Never put it in this folder.

---

## Part 2. Participant codes

Every participant gets **one code per section**, and each code has its own file in the zip. If the same person takes part in two sections, give them two codes and **don't link them** (linking makes people easier to identify).

| Section | Who | Code | Example file |
| --- | --- | --- | --- |
| A. Requirements survey | Students answering our requirements questionnaire | **R1, R2…** (requirements: one sequence **R1–R12** across A and B) | `A_requirements-survey/R1.txt` |
| B. Research group interviews | Student researchers (data users) | **R…** carrying on from the survey | `B_research-interviews/R8.txt` |
| C. Lo-fi feedback (rounds 1 and 2) | Students trying the lo-fi prototype | **L1–L4**, the same four codes in both rounds (one row per round in the workbook; one file per participant in the zip) | `C_lofi-feedback/L1.txt` |
| D. Hi-fi feedback (round 3, hi-fi v1) | Students trying the hi-fi prototype | **P5–P7** | `D_hifi-feedback/P5.txt` |
| E. Formal evaluation | ≥ 10 students: run-through + SUS | **W01–W10** | `W_evaluation/W01/` (folder: notes + SUS scan + app log) |
| F. Heuristic review | Our own group members, as expert reviewers | **X1–X4** | `F_heuristic-review/X1.txt` |

Section F isn't participant data (the reviewers are us), but including it shows how the heuristic review was done. Keep it, but leave it out of the participant count.

---

## Part 3. Section-by-section checklist

For each section: **before** (prepare), **during** (collect), **after** (record in the template, then update the log).

### A. Requirements survey (R1…)
- **Template:** `_templates/A_survey-response.txt`
- **Before:** the survey's first page states that it's voluntary and anonymous and that only UoB students can take part. Don't ask for names or emails. If the form tool records emails, turn that off.
- **After:** export the responses. Make **one file per respondent** (R1.txt…), copying their answers exactly. Delete any free-text answer content that identifies someone, marked `[REDACTED: …]`. Keep the original export **outside** the zip if it contains timestamps or IDs from the form tool.

### B. Research group interviews (R…, carrying on from the survey)
- **Template:** `_templates/B_research-interview.txt` (contains the 15 questions and the card sort from `docs/research-group-interview.md`)
- **Before:** print the template, or open it on a laptop; prepare the 11 card-sort cards.
- **During:** one person asks, one person writes. Write the participant's own words where possible, using quotation marks for exact quotes.
- **After:** type up the notes the same day. Fill in the card-sort table. Write the "three key points" box from the notes only (no interpretation).

### C. Lo-fi feedback rounds 1 and 2 (L1–L4)
- **Template:** `_templates/C-D_prototype-feedback.txt`
- Both rounds have already happened (the same four participants, L1–L4, in both rounds; the notes are in the team's Word document). **Copy the existing notes into the workbook, one row per participant per round** (the export puts both rounds in one file per participant), unchanged except for redactions. If any photo of a sketch or storyboard has a participant's face or handwriting with their name in it, crop or blur it.

### D. Hi-fi feedback round 3 (P5–P7)
- **Template:** `_templates/C-D_prototype-feedback.txt`
- **Before:** note the prototype version used (e.g. app commit or "hi-fi v1, 5 Dec").
- **After:** as for C. Record which decision in `docs/decisions.md` each comment led to, if any (D-number) — this is what turns feedback into report evidence for hi-fi v2.

### E. Formal evaluation (W01–W10, at least 10)
- **Template:** `_templates/W_evaluation-session.txt`, plus the **paper SUS form** (standard 10 items, 1–5 scale).
- **Before:** facilitator script and task list ready (tasks 1–5 in CLAUDE.md Section 10). Each participant uses the same prototype version and the same order of tasks.
- **During:** time each task, note errors and where they needed help. Never photograph the participant.
- **After:** fill in the template; scan or photograph the **SUS sheet only** (no name on it; crop anything else out) as `W01_SUS.jpg`; work out the SUS score (method in the template). If the app's evaluation log is used, enter the same code (W01) so its export matches (`W01_log.json`). The export puts all of them in the folder `W_evaluation/W01/`.

### F. Heuristic review (X1–X4)
- **Template:** `_templates/F_heuristic-review.txt` (Nielsen's 10 heuristics, with space to say if one doesn't apply and why)
- Each reviewer works alone first, then the group merges the findings in the report.

---

## Part 4. Participant log

Update this table after every session. It's our count for the report ("we interviewed 4 researchers and evaluated with 12 students") and our check that every session has its file. **No names in this table.**

| Code | Section | Date | Prototype / material | Consent ✓ | UoB student ✓ | File done ✓ | Notes (no names) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| L1 | C | | Lo-fi, rounds 1 and 2 | | | | |
| L2 | C | | Lo-fi, rounds 1 and 2 | | | | |
| L3 | C | | Lo-fi, rounds 1 and 2 | | | | |
| L4 | C | | Lo-fi, rounds 1 and 2 | | | | |
| R1 | A or B | | Survey / interview guide | | | | |
| P5 | D | | Hi-fi v1 (round 3) | | | | |
| W01 | E | | Hi-fi v… | | | | |

**Totals (fill in before writing Section 5 of the report):**
- Requirements survey: __ respondents
- Research interviews: __
- Lo-fi feedback: 4 (L1–L4, rounds 1 and 2)
- Hi-fi feedback: __ (P5–P7)
- Formal evaluation: __ (must be **≥ 10**)

---

## Part 5. Before submitting the zip

- [ ] Zip name: **`Participant data {Group Number}`**. The spec also asks for the group number *and project title* in the name, so use `Participant data {Group Number} StreetSmart` to cover both.
- [ ] Made with `Export to zip.bat` (group number typed on the workbook's *Start here* sheet first), so it has `ReadMe.txt` and one file or folder per participant. Upload the zip, **not** the workbook.
- [ ] The export printed no warnings (or every warning has been fixed and exported again).
- [ ] Search every file for names, emails, usernames, `@bath.ac.uk`, course + year, society names. Replace them with `[REDACTED: …]`.
- [ ] No audio, video, or photos of participants. SUS scans and sketches show no faces or names.
- [ ] Each participant in the log has a file, and each file is in the log.
- [ ] Numbers in the report match the zip (participant counts, SUS scores, quotes).
- [ ] Every quote used in the report appears in the matching participant's file.
- [ ] Under **300 MB** (compress scans if needed; they must still be readable).
- [ ] The name key (Part 1) is **not** in the zip.

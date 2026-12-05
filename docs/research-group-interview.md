# Interview guide: research group (citizen science data users)

**Purpose:** requirements elicitation with the **researchers** stakeholder group (CLAUDE.md Section 3): the people who would design survey missions and use the volunteers' observations. This is the citizen science side of StreetSmart: how volunteers' data becomes usable research data.

**Format:** semi-structured interview (one researcher at a time, about 30 minutes) or a small focus group (2–4 researchers, about 45 minutes). Questions in **bold** are the core set; *probes* are follow-ups to use if the answer is short. Ask the core questions in order; skip probes if time is short.

---

## Before the session (ethics, required by the spec)

- **Who can take part:** only **University of Bath students** (spec Section 2). A "research group" here means student researchers, e.g. PhD or MRes students working on accessibility, urban planning, geography or citizen science. **Staff researchers cannot be participants.** Check this when recruiting.
- **Consent script (read out):** "We are designing an AR app for a university coursework project. We'd like your views as someone who does research with collected data. Taking part is voluntary, you can skip any question or stop at any time, and we won't record your name. We will take written notes only, which will be anonymised and submitted with our coursework. Is that OK?"
- **Identifiers:** call participants **R1, R2, …** (researchers), separate from P1, P2… used for volunteers. Redact names, the names of their research groups and anything else that identifies them.
- **Data to keep:** the unmodified anonymised notes, one file per participant (e.g. `R1_notes.txt`), for the participant-data zip (spec 3.3). No audio or video.
- **No GenAI on participant data:** the spec forbids using GenAI to collect or process participant data. Type up and code the notes yourselves.
- **Show, don't sell:** describe the concept neutrally (one paragraph, below). Don't show the hi-fi prototype until Part G, so the earlier answers aren't anchored to our design.

> **Concept paragraph to read out (Part G only):** "StreetSmart sends student volunteers on short survey missions around campus wearing AR glasses. The glasses guide them to path sections that haven't been checked yet. At each section the volunteer either records a barrier, by looking at the actual feature, choosing a category and adding optional details, or marks the section as checked with no barrier found. Observations are reviewed before researchers use them."

---

## Part A. Your research and its context  *(feeds: Introduction, stakeholder context and goals)*

1. **Can you describe the research you do, and where data collected by members of the public or volunteers fits into it?**
   - *Probe:* What question would a dataset of campus path barriers help you answer?
2. **How do you or your field currently collect data about the built environment (paths, kerbs, crossings, lighting)?**
   - *Probe:* Audits by researchers, existing maps, council records, volunteers, sensors? What do they miss?
3. **What is the biggest problem with the data you can get today?**
   - *Probe:* Coverage, accuracy, consistency, being out of date, or something else?

## Part B. What the data must contain  *(feeds: TR2, TR3; complex requirements)*

4. **If a volunteer reports a barrier, what information must it include for you to use it?**
   - *Probe:* Category, exact location, time, severity, photo, measurements, the volunteer's confidence?
5. **How precise does the location need to be?** For example, "somewhere on this path" versus "this exact kerb".
   - *Probe:* Have you had problems with reports where you couldn't tell which feature was meant?
6. **How should barriers be categorised?** Would you prefer a short fixed list, a longer detailed one, or free text?
   - *Probe:* We found volunteers confused overlapping categories (for example obstruction vs. narrow path). How would you resolve that?
   - *Probe:* Should categories describe conditions ("steep slope") or judgements ("inaccessible")? Why?
7. **How should volunteers express uncertainty or severity?**
   - *Probe:* Is a "not sure" option useful to you, or does it make data harder to use?
8. **Are photos useful? What would make a photo usable, and what would make it a problem?**
   - *Probe:* Bystanders' faces, number plates, storage.

## Part C. Coverage and survey design  *(feeds: UR1, UR6, TR1)*

9. **Is it useful to know that a section was checked and no barrier was found? How would you use that?**
   - *Probe:* How do you currently tell "no barrier" apart from "nobody looked"?
10. **How would you decide which places volunteers should survey first?**
    - *Probe:* Busy routes, places never checked, places checked long ago, specific times of day (e.g. lighting after dark)?
11. **How often should the same place be re-surveyed, and what should happen to older records?**
    - *Probe:* Would you want volunteers to confirm "still there" or "cleared" for earlier records?
12. **Would you want missions focused on one theme (e.g. only step-free access, only lighting), or volunteers recording anything they notice? Why?**

## Part D. Volunteers and participation  *(feeds: UR4, UR5, UR7, UR8; citizen science engagement)*

13. **In your experience, what makes volunteers stop contributing to citizen science projects?**
    - *Probe:* Effort, not knowing what happens to their data, unclear instructions, safety?
14. **How much training or guidance should volunteers get before a survey?**
    - *Probe:* What mistakes do new volunteers typically make?
15. **What feedback should volunteers get after they submit something?**
    - *Probe:* Review status, how their data was used, a summary of their mission?
16. **How long can a survey mission reasonably be?**
17. **Should volunteers with their own mobility or sensory constraints be given different missions? How would you handle that fairly?**

## Part E. Data quality and review  *(feeds: TR4, UR7)*

18. **How would you check that a volunteer's observation is correct before using it?**
    - *Probe:* A second volunteer, a researcher, photos, agreement between several reports?
19. **What should happen when two observations of the same place disagree?**
20. **What would make you trust or distrust a dataset collected this way?**
    - *Probe:* What would you need to report about the data in a paper (e.g. how many were reviewed)?

## Part F. Ethics, privacy and safety  *(feeds: TR5, TR6, UR2; spec ethics requirement)*

21. **What privacy risks do you see in volunteers recording the street, and how should they be handled?**
    - *Probe:* Bystanders, the volunteer's own location history, who owns the data, deleting a contribution.
22. **How should people with access needs be involved, given that the data is about them?**
    - *Probe:* Should they advise on categories or wording? Should they be asked to report while dealing with barriers themselves?
23. **What safety risks do you see in volunteers recording while out on paths and roads?**
    - *Probe:* Should recording be blocked while walking?
24. **Is there anything about this data that should never be collected?**

## Part G. AR and our concept  *(feeds: Proposed Vision, the two reasons for AR; requirements validation)*

*Read the concept paragraph above, then:*

25. **Compared with a phone app where volunteers drop a pin on a map, would selecting the actual feature by looking at it make the data more useful to you? Why or why not?**
26. **Would showing earlier observations on the feature itself (with their date) help volunteers judge whether conditions changed? Could it bias them?**
27. **What worries you about collecting research data with AR glasses?**
    - *Probe:* Accuracy of positions, the glasses missing things, volunteers assuming the glasses detect barriers automatically.
28. **Is there anything you'd need from this system that we haven't asked about?**

## Part H. Prioritisation exercise (5 minutes)  *(feeds: requirement priorities)*

Give the participant these cards (one requirement each, in plain words, **no IDs shown**) and ask them to sort each into **Must / Should / Could / Not needed**, thinking aloud. Note the reasons, not just the pile.

| Card | Maps to |
| --- | --- |
| Volunteers are guided to places that haven't been checked yet | UR1, TR1 |
| Volunteers select the exact feature they are reporting | UR3, TR2 |
| Each report has a category, location, time, severity and uncertainty | TR3 |
| Volunteers can mark a place as "checked, no barrier" | UR6 |
| Reports are reviewed before they are used | TR4 |
| Volunteers can see what happened to their reports | UR7 |
| Faces and number plates are blurred; no personal data is kept | TR5 |
| Recording is blocked while the volunteer is walking | TR6 |
| Missions respect the volunteer's own mobility constraints | UR8 |
| Works without signal and sends data later | TR7 |
| Earlier reports are shown on the feature on repeat visits | UR3 (past records) |
| (Blank card: anything the participant thinks is missing) | new |

**Closing:** "Thank you. Is there anything you'd like to add, or anything you said that you'd like us to remove from our notes?"

---

## How this meets the mark scheme

| Mark scheme point (spec Section 3.1) | Where it's covered |
| --- | --- |
| Requirements: *describe how requirements were elicited, engaging with participants outside the group* | The whole guide: semi-structured interview + card sort with student researchers (R1…). In the report, state the method, the number of participants, why researchers were chosen (data users), and how notes were analysed (e.g. thematic coding by hand). |
| Requirements: *at least 5 user and 5 technical requirements, named and prioritised* | Parts B–F produce evidence for UR1–UR8 and TR1–TR7. Part H gives priorities (MoSCoW) from the stakeholders themselves, not only from the team. |
| Requirements: *complicated requirements explained* | Q5–Q8 (location precision, categories, uncertainty), Q18–Q19 (review workflow), Q21 (privacy) give the detail and the quotes needed to explain TR2, TR3, TR4 and TR5. |
| Introduction: *context stakeholders operate in, their overall goals* | Part A (Q1–Q3). |
| Proposed Vision: *at least two reasons why AR suits this solution* | Q25 (in-place selection) and Q26 (past records in place) test the two AR reasons directly; Q27 gives the limitations. |
| Domain: *citizen science and/or science communication made clear* | Parts C–E are about volunteers producing research data (citizen science). Q15 touches on feedback to volunteers but stays within citizen science. |
| Ethics: *consider the ethical implications of your design process and how you engage with users* | "Before the session" (UoB students only, consent, anonymisation, no GenAI on data) and Part F (privacy, people with access needs, safety). |
| Participant data zip: *one file per participant, anonymised* | Notes as `R1_notes.txt` etc.; card-sort results recorded in the same file. |

## Tips for running it

- Ask open questions first; only use the probes if needed. Avoid leading wording such as "Wouldn't it be useful if…".
- If a participant uses a judgement word ("inaccessible", "dangerous"), ask what condition they mean. This supports the "conditions, not verdicts" rule.
- After each interview, note the **three most important things said**, with a short quote, while it's fresh.
- For the report: a small table linking each requirement to the participant evidence (format: "TR4 · R2 · <their actual words>"; only ever real quotes from the notes) is a strong way to show elicitation, and it feeds the traceability table in Section 4.7.

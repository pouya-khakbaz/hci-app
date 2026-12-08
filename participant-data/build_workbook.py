"""Builds the blank participant-data workbook (docs/participant-data-guide.md).

One sheet per data-collection section, one row per participant. The
column headers are the questions, so the export script can turn each row
into a readable file. Run:  python build_workbook.py
"""

from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

OUT = "StreetSmart participant data (blank).xlsx"
FIRST_DATA_ROW = 3  # row 1 = headers, row 2 = example (skipped by the export)
LAST_ROW = 500

FONT = "Arial"
HEADER_FILL = PatternFill("solid", fgColor="1F4E5A")
INPUT_FILL = PatternFill("solid", fgColor="FFF2B3")  # yellow = you fill this in
EXAMPLE_FILL = PatternFill("solid", fgColor="EDEDED")
THIN = Side(style="thin", color="BFBFBF")
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)

YES_NO = "Yes,No"

# ---- shared columns ---------------------------------------------------------------------
# (header, width, dropdown or None, example value)
CODE = lambda prefix, ex: ("Code", 10, None, ex)
COMMON = [
    ("Date", 12, None, "(example) 12/11/2026"),
    ("Consent given (verbal or form)", 12, YES_NO, "Yes"),
    ("University of Bath student confirmed", 12, YES_NO, "Yes"),
]

RESEARCH_QUESTIONS = [
    "Q1. Can you describe the research you do, and where data collected by volunteers fits into it?",
    "Q2. What is the biggest problem with the data about paths, kerbs, crossings and lighting that you can get today?",
    "Q3. If a volunteer reports a barrier, what information must it include for you to use it?",
    "Q4. How precise does the location need to be? For example, \"somewhere on this path\" versus \"this exact kerb\".",
    "Q5. How should barriers be categorised: a short fixed list, a longer detailed list, or free text?",
    "Q6. How should volunteers say how severe a barrier is, or that they aren't sure?",
    "Q7. Is it useful to know that a section was checked and no barrier was found? How would you use that?",
    "Q8. How would you decide which places volunteers should survey first?",
    "Q9. In your experience, what makes volunteers stop contributing to citizen science projects?",
    "Q10. What feedback should volunteers get after they submit something?",
    "Q11. How would you check that a volunteer's observation is correct before using it?",
    "Q12. What privacy risks do you see in volunteers recording the street, and how should they be handled?",
    "Q13. How should people with access needs be involved, given that the data is about them?",
    "Q14. Compared with a phone app where volunteers drop a pin on a map, would selecting the actual feature by looking at it make the data more useful to you? Why or why not?",
    "Q15. Would showing earlier observations on the feature itself, with their date, help volunteers judge whether conditions have changed? Could it bias them?",
]

CARDS = [
    "Guided to places that haven't been checked yet",
    "Select the exact feature they are reporting",
    "Category, location, time, severity, uncertainty",
    "Mark a place as \"checked, no barrier\"",
    "Reports are reviewed before they are used",
    "Volunteers see what happened to their reports",
    "Faces/number plates blurred, no personal data",
    "Recording blocked while walking",
    "Missions respect volunteer's mobility constraints",
    "Works without signal, sends data later",
    "Earlier reports shown on the feature",
    "Blank card (their own idea)",
]
CARD_CHOICES = "Must,Should,Could,Not needed"

SUS_ITEMS = [
    "I think that I would like to use this system frequently.",
    "I found the system unnecessarily complex.",
    "I thought the system was easy to use.",
    "I think that I would need the support of a technical person to be able to use this system.",
    "I found the various functions in this system were well integrated.",
    "I thought there was too much inconsistency in this system.",
    "I would imagine that most people would learn to use this system very quickly.",
    "I found the system very cumbersome to use.",
    "I felt very confident using the system.",
    "I needed to learn a lot of things before I could get going with this system.",
]

TASKS = [
    "Task 1: start a Step-free mission and reach section 1",
    "Task 2: mark a section as clear",
    "Task 3: record the lift-entrance barrier",
    "Task 4: correct the wrong category at the preview",
    "Task 5: check the review status of observations",
]

HEURISTICS = [
    "H1 Visibility of system status",
    "H2 Match between system and the real world",
    "H3 User control and freedom",
    "H4 Consistency and standards",
    "H5 Error prevention",
    "H6 Recognition rather than recall",
    "H7 Flexibility and efficiency of use",
    "H8 Aesthetic and minimalist design",
    "H9 Help users recognise, diagnose and recover from errors",
    "H10 Help and documentation",
    "AR-specific (not covered above)",
]

FEEDBACK_COLUMNS = [
    ("Facilitator(s) (group codes, e.g. X1)", 14, None, "X1, X3"),
    ("Recording type", 14, "Notes,Transcript", "Notes"),
    ("Prototype and version", 22, None, "(example) Paper storyboard v1"),
    ("Shown as", 14, "Paper,Video,App handheld,App in Cardboard,Desktop,Other", "Paper"),
    ("Task or scenario given", 36, None, "(example) Record the barrier at the lift entrance"),
    ("What happened (observations, in order)", 50, None, "(example) Looked for a report button on the first screen; did not find it."),
    ("Where they got stuck or needed help", 40, None, "(example) Asked where reporting was."),
    ("Q: What did you expect to happen?", 40, None, ""),
    ("Q: What was easy / what was hard?", 40, None, ""),
    ("Q: Was anything confusing or missing?", 40, None, ""),
    ("Other questions and answers", 40, None, ""),
    ("Their suggestions", 40, None, ""),
    ("Key point 1 (quote where possible)", 36, None, ""),
    ("Key point 2", 36, None, ""),
    ("Key point 3", 36, None, ""),
    ("Design changes this led to (D-numbers from docs/decisions.md)", 22, None, ""),
]

SHEETS = {
    "A Survey": {
        "about": "Requirements survey. Codes R1, R2... (requirements codes R1-R12 run on from here into sheet B, never reused). One row per respondent. Replace the yellow question headers with your survey's questions; copy answers exactly.",
        "columns": [CODE("R", "EXAMPLE"), *COMMON]
        + [(f"Q{i} (type the question here)", 36, None, "(example) answer copied exactly" if i == 1 else "") for i in range(1, 16)],
        "input_headers": True,
    },
    "B Research interviews": {
        "about": "Interviews with student researchers (data users). Codes R.. carry on from sheet A (requirements R1-R12). One row per researcher. Write their words; exact quotes in \"quotation marks\".",
        "columns": [
            CODE("R", "EXAMPLE"),
            *COMMON,
            ("Interviewer(s) (group codes, e.g. X1 asks, X2 notes)", 14, None, "X1 asks, X2 notes"),
            ("Format", 14, "One-to-one,Focus group", "One-to-one"),
            ("Length (minutes)", 10, None, 30),
            ("Recording type", 14, "Notes,Transcript", "Notes"),
            ("Research area (general only, never the group or supervisor's name)", 24, None, "(example) Transport geography PhD"),
            *[(q, 40, None, "(example) \"Coverage is the big gap.\"" if i == 1 else "") for i, q in enumerate(RESEARCH_QUESTIONS, 1)],
            ("Concept paragraph read out before Q14", 12, YES_NO, "Yes"),
            *[(f"Card sort: {c}", 14, CARD_CHOICES, "Must" if i == 0 else "") for i, c in enumerate(CARDS)],
            ("Blank card: their own idea", 24, None, ""),
            ("Card sort: their reasons (their words)", 40, None, ""),
            ("Anything to add?", 36, None, ""),
            ("Asked us to remove anything? (removed if yes)", 12, YES_NO, "No"),
            ("Key point 1 (quote where possible)", 36, None, ""),
            ("Key point 2", 36, None, ""),
            ("Key point 3", 36, None, ""),
        ],
    },
    "C Lo-fi feedback": {
        "about": "Feedback rounds 1 and 2 on the low-fidelity prototype (L1-L4: the same four codes in both rounds). One row per participant per round; the export puts both rounds in one file per participant. Copy the existing notes unchanged except for redactions.",
        "columns": [CODE("L", "EXAMPLE"), ("Round", 10, "1,2", "1"), *COMMON, *FEEDBACK_COLUMNS],
    },
    "D Hi-fi feedback": {
        "about": "Feedback round 3 on the high-fidelity prototype v1 (P5-P7). One row per participant.",
        "columns": [
            CODE("P", "EXAMPLE"),
            ("Round", 10, "3 (hi-fi v1)", "3 (hi-fi v1)"),
            *COMMON,
            *FEEDBACK_COLUMNS,
        ],
    },
    "E Evaluation": {
        "about": "Formal evaluation: run-through of tasks 1-5 + SUS. Codes W01-W10. At least 10 participants. One row per participant. SUS answers are 1 (strongly disagree) to 5 (strongly agree); the score is worked out for you.",
        "columns": [
            CODE("W", "EXAMPLE"),
            *COMMON,
            ("Facilitator(s) (group codes)", 14, None, "X2"),
            ("Prototype and version", 20, None, "(example) App, hi-fi v1"),
            ("Set-up", 14, "Cardboard,Handheld,Desktop emulator", "Cardboard"),
            ("Location", 16, "Outdoors on the route,Indoors (demo mode)", "Indoors (demo mode)"),
            ("Used AR headset or Cardboard before?", 14, "Never,Once or twice,Often", "Never"),
            *[
                col
                for i, t in enumerate(TASKS, 1)
                for col in (
                    (f"{t}: time (seconds)", 11, None, 95 if i == 1 else ""),
                    (f"{t}: completed", 13, "Alone,With help,Not completed", "Alone" if i == 1 else ""),
                    (f"{t}: errors / help given", 30, None, "(example) Went back once from the focus menu" if i == 1 else ""),
                )
            ],
            ("Task 4: noticed the wrong suggested category?", 12, YES_NO, ""),
            ("App log saved (W__ _log.json in 'Scans and logs')", 12, YES_NO, "No"),
            ("Observations during the tasks", 44, None, ""),
            ("Q: What was the hardest part?", 36, None, ""),
            ("Q: Was anything on screen in the way of seeing the path?", 36, None, ""),
            ("Q: How did you feel about selecting the barrier by looking at it?", 36, None, ""),
            ("Q: Did you understand what happens to your observation after you submit it?", 36, None, ""),
            ("Q: Anything you'd change?", 36, None, ""),
            *[(f"SUS {i}. {item}", 11, "sus", [4, 2, 4, 1, 4, 2, 4, 2, 3, 2][i - 1]) for i, item in enumerate(SUS_ITEMS, 1)],
            ("SUS score (0-100, worked out)", 12, "formula", None),
            ("SUS paper form scanned (W__ _SUS.jpg in 'Scans and logs')", 12, YES_NO, "Yes"),
        ],
    },
    "F Heuristic review": {
        "about": "Heuristic review by our own group members (X1-X4), not counted as participants. One row per problem found (several rows per reviewer). Severity 0 = not a problem ... 4 = catastrophe.",
        "columns": [
            ("Reviewer code", 10, None, "EXAMPLE"),
            ("Date", 12, None, "(example) 20/11/2026"),
            ("Prototype and version", 20, None, "(example) App, hi-fi v1"),
            ("Heuristic", 30, ",".join(HEURISTICS), HEURISTICS[0]),
            ("Does it apply to this AR prototype?", 12, YES_NO, "Yes"),
            ("If not, why not", 30, None, ""),
            ("Screen / state", 18, None, "(example) GUIDANCE"),
            ("Problem found", 44, None, "(example) No sign that GPS is still searching"),
            ("Severity (0-4)", 10, "0,1,2,3,4", "2"),
        ],
    },
}


def style_header(cell, input_header=False):
    cell.font = Font(name=FONT, bold=True, color="000000" if input_header else "FFFFFF", size=10)
    cell.fill = INPUT_FILL if input_header else HEADER_FILL
    cell.alignment = Alignment(wrap_text=True, vertical="top")
    cell.border = BOX


def build_data_sheet(wb, name, spec):
    ws = wb.create_sheet(name)
    ws.sheet_properties.tabColor = "1F4E5A"
    sus_cols = []
    for col, (header, width, choices, example) in enumerate(spec["columns"], 1):
        letter = get_column_letter(col)
        ws.column_dimensions[letter].width = width
        is_question_slot = spec.get("input_headers") and header.startswith("Q")
        h = ws.cell(row=1, column=col, value=header)
        style_header(h, input_header=is_question_slot)

        # Example row (grey, italic): shows the expected format; the export skips it.
        ex = ws.cell(row=2, column=col)
        if choices == "formula":
            ex.value = None
        else:
            ex.value = example if example != "" else None
        ex.font = Font(name=FONT, italic=True, color="7F7F7F", size=10)
        ex.fill = EXAMPLE_FILL
        ex.alignment = Alignment(wrap_text=True, vertical="top")

        # Input cells
        for r in range(FIRST_DATA_ROW, LAST_ROW + 1):
            c = ws.cell(row=r, column=col)
            c.font = Font(name=FONT, size=10)
            c.alignment = Alignment(wrap_text=True, vertical="top")

        rng = f"{letter}2:{letter}{LAST_ROW}"
        if choices == "sus":
            sus_cols.append(letter)
            dv = DataValidation(type="whole", operator="between", formula1="1", formula2="5", allow_blank=True)
            dv.error, dv.errorTitle = "SUS answers are whole numbers from 1 to 5.", "SUS answer"
            ws.add_data_validation(dv)
            dv.add(rng)
        elif choices == "formula":
            # SUS score: odd items (answer - 1), even items (5 - answer), sum x 2.5.
            # Only shown once all ten answers are filled in.
            for r in range(2, LAST_ROW + 1):
                cells = [f"{L}{r}" for L in sus_cols]
                parts = [f"({c}-1)" if i % 2 == 0 else f"(5-{c})" for i, c in enumerate(cells)]
                ws.cell(row=r, column=col, value=f'=IF(COUNT({cells[0]}:{cells[-1]})=10,({"+".join(parts)})*2.5,"")')
                ws.cell(row=r, column=col).number_format = "0.0"
            ws.cell(row=1, column=col).comment = Comment(
                "Worked out from the ten SUS answers: odd items (answer - 1), even items (5 - answer), "
                "total x 2.5 (Brooke 1996). Don't type here.", "StreetSmart")
        elif choices:
            dv = DataValidation(type="list", formula1=f'"{choices}"', allow_blank=True)
            ws.add_data_validation(dv)
            dv.add(rng)

    ws.row_dimensions[1].height = 90
    ws.freeze_panes = "B3"
    # Note above the table (as a comment on A1, so the table stays a clean grid)
    ws["A1"].comment = Comment(spec["about"] + "\n\nRow 2 (grey) is an example and is never exported.", "StreetSmart")
    return ws


def build_start_sheet(wb):
    ws = wb.active
    ws.title = "Start here"
    ws.column_dimensions["A"].width = 30
    ws.column_dimensions["B"].width = 90
    bold = Font(name=FONT, bold=True, size=11)
    normal = Font(name=FONT, size=10)
    wrap = Alignment(wrap_text=True, vertical="top")

    ws["A1"] = "StreetSmart: anonymised participant data"
    ws["A1"].font = Font(name=FONT, bold=True, size=16)

    ws["A3"], ws["B3"] = "Group number", None
    ws["A4"], ws["B4"] = "Project title", "StreetSmart"
    for ref in ("B3", "B4"):
        ws[ref].fill = INPUT_FILL
        ws[ref].font = normal
        ws[ref].border = BOX
    ws["A3"].font = ws["A4"].font = bold
    ws["B3"].comment = Comment("Type your group number. It goes in the zip's name.", "StreetSmart")

    rows = [
        ("Legend", ""),
        ("Yellow cells", "You fill these in (also the survey question headers on sheet A)."),
        ("Grey italic row 2", "An example on each sheet showing the format. It is never exported; leave it or clear it."),
        ("Dropdowns", "Many columns only accept set answers (Yes/No, Must/Should/...). Pick from the list."),
        ("", ""),
        ("How it works", ""),
        ("1. One sheet per section", "A Survey and B Research interviews (requirements: R1-R12, one sequence across both), C Lo-fi feedback rounds 1 and 2 (L1-L4, same codes in both rounds), D Hi-fi feedback round 3 (P5-P7), E Evaluation (W01-W10, at least 10), F Heuristic review (X1-X4, our group)."),
        ("2. One row per participant", "Start each row with the participant's code (on sheet C, one row per participant per round). Codes are separate per section; never link two codes of the same person."),
        ("3. Scans and app logs", "Put SUS scans and app logs in the 'Scans and logs' folder next to this file, named with the code: W01_SUS.jpg, W01_log.json."),
        ("4. Export", "Save and close this file, then double-click 'Export to zip.bat'. It makes one file per participant (as the spec requires), a ReadMe.txt, and the zip to upload."),
        ("5. Check", "Open the exported folder and read a few files before uploading. Fix anything in this workbook and export again."),
        ("", ""),
        ("Rules (coursework spec)", ""),
        ("University of Bath students only", "Check before every session. Rows without 'Yes' for consent and UoB student are NOT exported."),
        ("No identifying details", "No names, emails, usernames, course + year, society or research-group names. Replace with [REDACTED: what kind]. The export warns if it sees an email address."),
        ("Unmodified", "Don't tidy or summarise what participants said; only redact. Write 'Notes' as recording type if it isn't word for word."),
        ("No GenAI on this data", "Don't paste this workbook, or anything in it, into Claude, ChatGPT or any other AI tool. Type, anonymise and analyse it yourselves."),
        ("No names list here", "If you need to know who is who, keep that list on paper or outside this folder, and delete it after marking."),
        ("Balanced reporting", "Report negative findings too; the markers compare the report with the zip."),
        ("", ""),
        ("More detail", "docs/participant-data-guide.md in the project, and docs/research-group-interview.md for the interview questions."),
    ]
    r = 6
    for a, b in rows:
        ca = ws.cell(row=r, column=1, value=a or None)
        ca.font = bold if not b else Font(name=FONT, bold=True, size=10)
        ca.alignment = wrap
        if a and not b:  # a heading row
            ca.fill = PatternFill("solid", fgColor="D9E7EA")
        cb = ws.cell(row=r, column=2, value=b or None)
        cb.font, cb.alignment = normal, wrap
        r += 1


def build_summary_sheet(wb):
    ws = wb.create_sheet("Summary")
    ws.column_dimensions["A"].width = 34
    for L in "BCDE":
        ws.column_dimensions[L].width = 18
    hdr = ["Section", "Participants", "Missing consent", "Not confirmed UoB", "Check"]
    for c, h in enumerate(hdr, 1):
        style_header(ws.cell(row=1, column=c, value=h))
    rng = f"{FIRST_DATA_ROW}:{LAST_ROW}"

    def col(sheet, header):
        cols = SHEETS[sheet]["columns"]
        idx = next(i for i, c in enumerate(cols, 1) if c[0].startswith(header))
        L = get_column_letter(idx)
        return f"'{sheet}'!{L}{FIRST_DATA_ROW}:{L}{LAST_ROW}"

    r = 2
    for sheet in ["A Survey", "B Research interviews", "C Lo-fi feedback", "D Hi-fi feedback", "E Evaluation"]:
        code = col(sheet, "Code")
        consent = col(sheet, "Consent given")
        uob = col(sheet, "University of Bath student")
        ws.cell(row=r, column=1, value=sheet)
        # Distinct codes: on sheet C each participant has a row per round.
        ws.cell(row=r, column=2, value=f'=SUMPRODUCT(({code}<>"")/COUNTIF({code},{code}&""))')
        ws.cell(row=r, column=3, value=f'=COUNTIFS({code},"<>",{consent},"<>Yes")')
        ws.cell(row=r, column=4, value=f'=COUNTIFS({code},"<>",{uob},"<>Yes")')
        need = 10 if sheet == "E Evaluation" else 1
        msg_short = "Need at least 10" if need == 10 else "None yet"
        ws.cell(row=r, column=5, value=f'=IF(C{r}+D{r}>0,"Fix consent / UoB",IF(B{r}<{need},"{msg_short}","OK"))')
        r += 1
    ws.cell(row=r, column=1, value="Total participants (A-E)")
    ws.cell(row=r, column=2, value=f"=SUM(B2:B{r-1})")
    ws.cell(row=r, column=1).font = Font(name=FONT, bold=True, size=10)
    r += 2

    reviewers = col("F Heuristic review", "Reviewer code")
    sus = col("E Evaluation", "SUS score")
    stats = [
        ("Heuristic review: problems logged", f"=COUNTA({reviewers})"),
        ("SUS: participants with a full score", f"=COUNT({sus})"),
        ("SUS: mean score", f'=IF(COUNT({sus})=0,"-",AVERAGE({sus}))'),
        ("SUS: lowest", f'=IF(COUNT({sus})=0,"-",MIN({sus}))'),
        ("SUS: highest", f'=IF(COUNT({sus})=0,"-",MAX({sus}))'),
    ]
    for label, f in stats:
        ws.cell(row=r, column=1, value=label)
        c = ws.cell(row=r, column=2, value=f)
        c.number_format = "0.0" if "score" in label or "lowest" in label or "highest" in label else "0"
        r += 1
    r += 1
    ws.cell(row=r, column=1, value="Counts start at row 3 of each sheet, so the grey example row is never counted. "
            "SUS average of 68 is the commonly quoted benchmark (Sauro 2011).")
    ws.cell(row=r, column=1).alignment = Alignment(wrap_text=False)
    for row in ws.iter_rows(min_row=2, max_row=r):
        for c in row:
            if c.font is None or not c.font.bold:
                c.font = Font(name=FONT, size=10, bold=bool(c.font and c.font.bold))


def main():
    wb = Workbook()
    build_start_sheet(wb)
    for name, spec in SHEETS.items():
        build_data_sheet(wb, name, spec)
    build_summary_sheet(wb)
    wb.calculation.fullCalcOnLoad = True  # Excel works out the formulas when the file opens
    wb.save(OUT)
    print("Saved", OUT)


if __name__ == "__main__":
    main()

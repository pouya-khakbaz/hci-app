"""Export the participant-data workbook to the zip we submit (spec section 3.3).

The spec asks for one file or folder per participant, plus a ReadMe.txt.
This script reads "StreetSmart participant data.xlsx" (next to this file)
and writes:

    Participant data <group> StreetSmart/
        ReadMe.txt
        A_requirements-survey/R1.txt ...      (requirements: R1-R12 across A and B)
        B_research-interviews/R7.txt ...
        C_lofi-feedback/L1.txt ...            (rounds 1 and 2 in one file per participant)
        D_hifi-feedback/P5.txt ...            (round 3, hi-fi v1: P5-P7)
        W_evaluation/W01/W01.txt (+ W01_SUS.jpg, W01_log.json from "Scans and logs")
        F_heuristic-review/X1.txt ...
    Participant data <group> StreetSmart.zip

It copies the text exactly as typed; it never changes or summarises it.
Rows without "Yes" for consent and University of Bath student are left
out, and the script warns about anything that looks like an email address.

Run it by double-clicking "Export to zip.bat", or:  python export_participant_data.py
"""

import datetime as dt
import re
import shutil
import sys
from pathlib import Path

try:
    from openpyxl import load_workbook
except ImportError:
    sys.exit("This needs the openpyxl library. Install it once with:\n    python -m pip install --user openpyxl")

HERE = Path(__file__).resolve().parent
WORKBOOK_NAMES = ["StreetSmart participant data.xlsx", "StreetSmart participant data (blank).xlsx"]
SCANS = HERE / "Scans and logs"
FIRST_DATA_ROW = 3  # row 2 is the grey example

SECTIONS = [
    # sheet, folder, code pattern, description for the ReadMe, one folder per participant?
    # Codes (D27): R = requirements (survey and interviews, one sequence R1-R12),
    # L = lo-fi feedback rounds 1 and 2 (L1-L4 in both rounds),
    # P = hi-fi v1 feedback round 3 (P5-P7), W = formal evaluation (W01-W10).
    ("A Survey", "A_requirements-survey", r"R\d+", "Requirements survey responses (requirements elicitation). Codes R1, R2...; requirements codes run on into B_research-interviews.", False),
    ("B Research interviews", "B_research-interviews", r"R\d+", "Interviews with student researchers (data users), incl. a card sort of requirements (requirements elicitation). Codes carry on from the survey (R1-R12 in total).", False),
    ("C Lo-fi feedback", "C_lofi-feedback", r"L\d+", "Feedback on the low-fidelity prototype, rounds 1 and 2 (L1-L4: the same participants in both rounds; both rounds are in one file per participant).", False),
    ("D Hi-fi feedback", "D_hifi-feedback", r"P\d+", "Feedback on the high-fidelity prototype v1 (feedback round 3, P5-P7).", False),
    ("E Evaluation", "W_evaluation", r"W\d+", "Formal evaluation (W01-W10): task run-through, short interview and SUS questionnaire. One folder per participant with the notes, a scan of the paper SUS form and, if recorded, the app's event log (no audio or images).", True),
]
# Sections where one participant has several rows (one per round), joined into one file.
ROUNDS = {"C Lo-fi feedback"}
HEURISTIC = ("F Heuristic review", "F_heuristic-review", r"X\d+", "Heuristic review by our own group members as expert reviewers (not counted as participants). One file per reviewer.")

EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
warnings = []


def text(value):
    """Cell value as text, exactly as typed (dates as dd/mm/yyyy)."""
    if value is None:
        return ""
    if isinstance(value, (dt.datetime, dt.date)):
        return value.strftime("%d/%m/%Y")
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


def rows_of(ws):
    headers = [text(c.value) for c in ws[1]]
    for r in range(FIRST_DATA_ROW, ws.max_row + 1):
        values = [text(ws.cell(row=r, column=c).value) for c in range(1, len(headers) + 1)]
        if values and values[0]:
            yield r, dict(zip(headers, values))


def find(row, start):
    return next((v for k, v in row.items() if k.startswith(start)), "")


def sus_score(row):
    """Brooke (1996): odd items (answer - 1), even items (5 - answer), sum x 2.5."""
    answers = []
    for i in range(1, 11):
        v = find(row, f"SUS {i}.")
        if not v.isdigit() or not 1 <= int(v) <= 5:
            return ""
        answers.append(int(v))
    total = sum((a - 1) if i % 2 == 0 else (5 - a) for i, a in enumerate(answers))
    return f"{total * 2.5:.1f}"


def as_file(title, row, skip=()):
    lines = [title, "=" * len(title), ""]
    for header, value in row.items():
        if header in skip or header.startswith("SUS score"):
            continue
        if not value:
            value = "(blank)"
        lines += [header, f"    {value}".replace("\n", "\n    "), ""]
    return "\n".join(lines)


def check_privacy(where, row):
    for header, value in row.items():
        if EMAIL.search(value):
            warnings.append(f"{where}, column '{header[:40]}': looks like an email address. Redact it.")


def main():
    workbook = next((HERE / n for n in WORKBOOK_NAMES if (HERE / n).exists()), None)
    if not workbook:
        sys.exit(f"Couldn't find '{WORKBOOK_NAMES[0]}' in {HERE}.")
    wb = load_workbook(workbook, data_only=True)

    group = text(wb["Start here"]["B3"].value)
    title = text(wb["Start here"]["B4"].value) or "StreetSmart"
    if not group:
        sys.exit("Type your group number on the 'Start here' sheet (cell B3), save, and run this again.")
    name = f"Participant data {group} {title}"
    out = HERE / name
    if out.exists():
        shutil.rmtree(out)
    out.mkdir()

    counts, seen = {}, set()
    for sheet, folder, pattern, _, own_folder in SECTIONS:
        ws = wb[sheet]
        counts[sheet] = 0
        rows_by_code = {}  # code -> rows (several on sheets with rounds)
        for r, row in rows_of(ws):
            code = row["Code"].upper()
            where = f"{sheet}, row {r} ({code})"
            if not re.fullmatch(pattern, code):
                warnings.append(f"{where}: code should look like {pattern[0]}1, {pattern[0]}2... Not exported.")
                continue
            again = code in rows_by_code
            if (code in seen and not again) or (again and sheet not in ROUNDS):
                warnings.append(f"{where}: the code {code} is used twice. Not exported.")
                continue
            if again and find(row, "Round") in [find(x, "Round") for x in rows_by_code[code]]:
                warnings.append(f"{where}: the code {code} has two rows for the same round. Not exported.")
                continue
            if find(row, "Consent given") != "Yes" or find(row, "University of Bath student") != "Yes":
                warnings.append(f"{where}: consent or University of Bath student is not 'Yes'. Not exported.")
                continue
            seen.add(code)
            check_privacy(where, row)
            rows_by_code.setdefault(code, []).append(row)

        for code, rows in rows_by_code.items():
            if sheet in ROUNDS:
                rows.sort(key=lambda x: find(x, "Round"))
                body = "\n\n".join(as_file(f"{code} - {sheet[2:]}, round {find(x, 'Round') or '?'}", x) for x in rows)
            else:
                body = as_file(f"{code} - {sheet[2:]}", rows[0])
            if sheet == "E Evaluation":
                score = sus_score(rows[0])
                body += f"\nSUS score (worked out from the ten answers above)\n    {score or '(not all ten answers filled in)'}\n"
            target = out / folder / code if own_folder else out / folder
            target.mkdir(parents=True, exist_ok=True)
            (target / f"{code}.txt").write_text(body, encoding="utf-8")

            # Scans and app logs named with the code, e.g. W01_SUS.jpg, W01_log.json
            if own_folder and SCANS.exists():
                for f in SCANS.iterdir():
                    if f.is_file() and f.name.upper().startswith(code + "_"):
                        shutil.copy2(f, target / f.name)
            counts[sheet] += 1

    # Heuristic review: one file per reviewer, all their problems in it.
    sheet, folder, pattern, _ = HEURISTIC
    by_reviewer = {}
    for r, row in rows_of(wb[sheet]):
        code = row["Reviewer code"].upper()
        if not re.fullmatch(pattern, code):
            warnings.append(f"{sheet}, row {r}: reviewer code should be X1-X4. Not exported.")
            continue
        by_reviewer.setdefault(code, []).append(row)
    for code, rows in by_reviewer.items():
        (out / folder).mkdir(parents=True, exist_ok=True)
        parts = [as_file(f"{code} - heuristic review, problem {i}", row) for i, row in enumerate(rows, 1)]
        (out / folder / f"{code}.txt").write_text("\n\n".join(parts), encoding="utf-8")

    write_readme(out, group, title, counts, len(by_reviewer))
    zip_path = shutil.make_archive(str(HERE / name), "zip", root_dir=HERE, base_dir=name)

    print(f"\nExported to:  {out}")
    print(f"Zip to upload: {zip_path}  ({Path(zip_path).stat().st_size / 1e6:.1f} MB, limit 300 MB)\n")
    for sheet, n in counts.items():
        print(f"  {sheet:<24} {n} participant(s)")
    print(f"  {'F Heuristic review':<24} {len(by_reviewer)} reviewer(s)")
    if counts["E Evaluation"] < 10:
        print("\n  Note: the spec expects at least 10 evaluation participants.")
    if warnings:
        print("\nPLEASE CHECK:")
        for w in warnings:
            print("  - " + w)
    else:
        print("\nNo problems found. Still read a few files before uploading.")


def write_readme(out, group, title, counts, reviewers):
    lines = [
        f"Participant data - Group {group} - {title}",
        "",
        "Anonymised data from every participant in our CM22011 HCI 1 project.",
        "All participants were University of Bath students and gave consent.",
        "Names and other identifying details were removed and replaced with",
        "codes; removed text is marked [REDACTED: what kind of detail]. Nothing",
        "else was changed. Where the recording type is 'Notes', the interviewer",
        "wrote answers down during the session; exact quotes are in quotation",
        "marks. No audio, video or images of participants were collected.",
        "",
        "Codes are separate for each section. The same person may appear under",
        "two codes; they are not linked on purpose.",
        "  R1-R12   requirements (survey and research interviews, one sequence)",
        "  L1-L4    lo-fi prototype feedback, rounds 1 and 2 (same codes in both)",
        "  P5-P7    hi-fi prototype v1 feedback, round 3",
        "  W01-W10  formal evaluation",
        "  X1-X4    our own heuristic review (not participants)",
        "",
        "Folders",
        "-------",
    ]
    for sheet, folder, _, about, _ in SECTIONS:
        if counts[sheet]:  # only folders that are in the zip
            lines += [f"{folder}/  (participants: {counts[sheet]})", f"    {about}", ""]
    if reviewers:
        lines += [f"{HEURISTIC[1]}/  (reviewers: {reviewers})", f"    {HEURISTIC[3]}", ""]
    lines += [f"Total participants (excluding our own heuristic review): {sum(counts.values())}"]
    (out / "ReadMe.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()

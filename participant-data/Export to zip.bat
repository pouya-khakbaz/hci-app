@echo off
rem Double-click to export "StreetSmart participant data.xlsx" to the zip we submit.
rem Save and close the workbook in Excel first.
cd /d "%~dp0"
python export_participant_data.py
echo.
pause

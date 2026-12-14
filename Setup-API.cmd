@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
 py -3 -m venv .venv || python -m venv .venv
)
.venv\Scripts\python.exe -m pip install -r apps\api\requirements.txt
if errorlevel 1 (echo Setup failed. Use Start.cmd for V12.) else (echo Ready. Run Start-API.cmd.)
pause

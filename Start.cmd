@echo off
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (python scripts\run_v12.py) else (py scripts\run_v12.py)
pause

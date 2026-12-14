@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Run Setup-API.cmd once, then retry.
  exit /b 1
)
if not exist "research\training\datasets\pilot\image.jsonl" (
  echo Install the separate TrustLayer research data pack first.
  exit /b 1
)
.venv\Scripts\python.exe -m research.training.fit_pilot
if errorlevel 1 exit /b 1
echo Verifying the bundled models on the same test samples.
.venv\Scripts\python.exe -m research.training.evaluation.evaluate

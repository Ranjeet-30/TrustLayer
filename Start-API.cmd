@echo off
cd /d "%~dp0"
if not exist apps\api\.env copy apps\api\.env.example apps\api\.env
echo Open http://127.0.0.1:8013/ when startup completes.
.venv\Scripts\python.exe -m uvicorn apps.api.app.main:app --host 127.0.0.1 --port 8013 --no-access-log --env-file apps/api/.env
pause

@echo off
setlocal

rem Always run the API from this checkout so relative SQLite paths resolve to backend/.
cd /d "%~dp0"

set "PYTHON=%~dp0venv\Scripts\python.exe"
if not exist "%PYTHON%" (
  echo CivicLink's backend Python environment was not found at:
  echo   %PYTHON%
  echo Create backend\venv and install backend\requirements.txt before starting the API.
  exit /b 1
)

"%PYTHON%" -m uvicorn app.main:app --host 0.0.0.0 --port 8000
endlocal

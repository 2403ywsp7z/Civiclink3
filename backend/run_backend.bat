@echo off
call "C:\Users\Khushi Yadav\.gemini\antigravity\scratch\civiclink\backend\venv\Scripts\activate.bat"
uvicorn app.main:app --host 0.0.0.0 --port 8000
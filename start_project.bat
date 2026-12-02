@echo off
chcp 65001 > nul
cd /d "%~dp0"
if not exist backend\venv (
  python -m venv backend\venv
  call backend\venv\Scripts\activate.bat
  pip install -r backend\requirements.txt
)
if not exist frontend\node_modules (cd frontend && npm install && cd ..)
start "AI Sales - Backend" cmd /k "call backend\venv\Scripts\activate.bat && python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload"
start "AI Sales - Frontend" cmd /k "cd frontend && npm run dev"
echo Backend: http://localhost:8000/docs  ^|  Frontend: http://localhost:5173
pause

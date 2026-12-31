@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
if exist ".venv\Scripts\python.exe" goto check
python -B -c "import playwright.sync_api" >nul 2>&1
if not errorlevel 1 (
  python -B run.py
  if errorlevel 1 goto fail
  exit /b 0
)
python -V || goto fail
choice /M "Create a local Python environment and install Playwright from PyPI"
if errorlevel 2 exit /b 1
python -m venv .venv || goto fail
:check
".venv\Scripts\python.exe" -B -c "import playwright.sync_api" >nul 2>&1
if errorlevel 1 ".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto fail
".venv\Scripts\python.exe" -B run.py
if not errorlevel 1 exit /b 0
:fail
echo Check Python, Google Chrome and README.md.
pause
exit /b 1

@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title AkarHub - Development Server

cls
echo ===========================================
echo          AkarHub - Project Startup
echo ===========================================
echo.

REM Find an installed Python 3.12+ interpreter.
set "PYTHON_CMD="
where py >nul 2>&1
if not errorlevel 1 (
    py -3 -c "import sys; raise SystemExit(0 if sys.version_info >= (3,12) else 1)" >nul 2>&1
    if not errorlevel 1 set "PYTHON_CMD=py -3"
)

if not defined PYTHON_CMD (
    where python >nul 2>&1
    if not errorlevel 1 (
        python -c "import sys; raise SystemExit(0 if sys.version_info >= (3,12) else 1)" >nul 2>&1
        if not errorlevel 1 set "PYTHON_CMD=python"
    )
)

if not defined PYTHON_CMD (
    echo [ERROR] Python 3.12 or newer was not found.
    echo Install Python 3.12+ and enable the Python PATH option, then run this file again.
    goto :failed
)

echo [1/5] Creating/checking Python virtual environment...
if not exist "backend\venv\Scripts\python.exe" (
    %PYTHON_CMD% -m venv "backend\venv"
    if errorlevel 1 (
        echo [ERROR] Could not create the Python virtual environment.
        goto :failed
    )
)

set "VENV_PYTHON=%~dp0backend\venv\Scripts\python.exe"
if not exist "%VENV_PYTHON%" (
    echo [ERROR] Virtual environment Python executable was not created.
    goto :failed
)

echo [2/5] Installing Python requirements...
"%VENV_PYTHON%" -m pip install --upgrade pip
if errorlevel 1 (
    echo [ERROR] Could not upgrade pip. Check your internet connection and Python installation.
    goto :failed
)
"%VENV_PYTHON%" -m pip install -r "backend\requirements.txt"
if errorlevel 1 (
    echo [ERROR] Python package installation failed. The error is shown above.
    goto :failed
)

if not exist "backend\.env" copy "backend\.env.example" "backend\.env" >nul
if not exist "frontend\.env" copy "frontend\.env.example" "frontend\.env" >nul

echo [3/5] Preparing the database...
"%VENV_PYTHON%" "backend\manage.py" migrate
if errorlevel 1 (
    echo [ERROR] Database migration failed. The error is shown above.
    goto :failed
)

echo [4/5] Checking Node.js and npm...
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js was not found. Install a current Node.js LTS version and run this file again.
    goto :failed
)
where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm was not found. Reinstall Node.js with npm included, then run this file again.
    goto :failed
)
node --version
npm --version

if not exist "frontend\node_modules\.bin\vite.cmd" (
    echo [5/5] Installing or repairing frontend packages...
    pushd "frontend"
    call npm install
    if errorlevel 1 (
        popd
        echo [ERROR] Frontend package installation failed. The error is shown above.
        goto :failed
    )
    popd
) else (
    echo [5/5] Frontend packages are already installed.
)

echo.
echo Starting the backend and frontend servers...
start "AkarHub API" /D "%~dp0backend" cmd /k "call venv\Scripts\activate.bat ^&^& python manage.py runserver"
start "AkarHub Frontend" /D "%~dp0frontend" cmd /k "npm run dev"

echo.
echo ===========================================
echo Frontend: http://localhost:5173
echo Backend:  http://127.0.0.1:8000
echo Django Admin: http://127.0.0.1:8000/admin/
echo ===========================================
echo.
echo The two server windows should remain open while the project is running.
pause
endlocal
exit /b 0

:failed
echo.
echo Startup stopped because of the error shown above.
echo Copy the error message and send it for troubleshooting.
echo.
pause
endlocal
exit /b 1

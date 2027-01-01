@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo Installing dependencies...
  call npm install
)
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3737"
node server.js
pause

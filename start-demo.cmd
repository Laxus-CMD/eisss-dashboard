@echo off
rem Builds the prototype and opens it in the browser at http://localhost:4173. Close this window to stop it.
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. Get it from https://nodejs.org and run this again. & pause & exit /b 1)
if not exist node_modules (echo Installing packages, this takes a minute the first time... & call npm install || (pause & exit /b 1))
call npm run demo
pause

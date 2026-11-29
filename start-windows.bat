@echo off
title Jasmine C. Store
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Download the LTS version from https://nodejs.org and run this file again.
  start https://nodejs.org
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing dependencies, please wait...
  call npm install
)
start "" http://localhost:3000
echo Jasmine C. is starting. Keep this window open while using the website.
call npm start
pause

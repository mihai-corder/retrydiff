@echo off
setlocal
cd /d "%~dp0"
node "%~dp0scripts\open-preview.mjs"
if errorlevel 1 (
  echo Could not open RetryDiff. Check Node and run npm run build.
  pause
  exit /b 1
)
start "" http://127.0.0.1:4173/

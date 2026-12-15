@echo off
setlocal
cd /d "%~dp0"
if not exist "Ghayl-Pilot.html" (
  echo Extract all files from the ZIP first.
  pause
  exit /b 1
)
start "" "%~dp0Ghayl-Pilot.html"

@echo off
cd /d "%~dp0"
node pilot.mjs
if errorlevel 1 pause

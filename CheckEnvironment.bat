@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0scripts\Control.ps1" CheckEnvironment %*
if errorlevel 1 pause

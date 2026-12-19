@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0scripts\Control.ps1" Start %*
if errorlevel 1 pause

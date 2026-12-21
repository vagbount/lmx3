@echo off
chcp 65001 >nul
cd /d "%~dp0.."
title ΛΜΧ4
if exist "ΣΥΣΤΗΜΑ\node.exe" (
  "ΣΥΣΤΗΜΑ\node.exe" "ΣΥΣΤΗΜΑ\server.js"
) else (
  node "ΣΥΣΤΗΜΑ\server.js"
)
pause

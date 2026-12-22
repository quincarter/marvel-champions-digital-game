@echo off
title Marvel Champions Room Server
rem Set for another program, it could stop this one from starting.
set "NODE_OPTIONS="
if not exist "%~dp0runtime\node.exe" (
  echo Extract the whole zip first: right-click it, choose Extract All, then start the server from that folder.
  echo Extrae antes todo el zip: haz clic derecho, elige Extraer todo e inicia el servidor desde esa carpeta.
  pause
  exit /b 1
)
"%~dp0runtime\node.exe" "%~dp0room-server.mjs" %*
if errorlevel 1 pause

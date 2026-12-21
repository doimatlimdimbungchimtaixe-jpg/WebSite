@echo off
setlocal
cd /d "%~dp0"
title ChimChimSkid - Local Development
echo.
echo  SCRIPT VAULT - Local development
echo  --------------------------------
where node >nul 2>nul
if errorlevel 1 (echo [ERROR] Install Node.js 20 or newer from https://nodejs.org/ & pause & exit /b 1)
where npm >nul 2>nul
if errorlevel 1 (echo [ERROR] npm is missing. Reinstall Node.js with npm included. & pause & exit /b 1)
for /f %%v in ('node -p "process.versions.node.split('.')[0]"') do set NODE_MAJOR=%%v
if %NODE_MAJOR% LSS 20 (echo [ERROR] Node.js 20+ is required. & pause & exit /b 1)
if not exist node_modules (echo [SETUP] Installing dependencies... & call npm install & if errorlevel 1 (echo [ERROR] npm install failed. & pause & exit /b 1))
echo.
echo Starting ChimChimSkid at http://localhost:3000
echo Keep this window open while using the website.
echo.
call npm run dev
echo.
echo Development server stopped.
pause
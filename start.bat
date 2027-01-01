@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "NODE_EXE="
where node >nul 2>nul && set "NODE_EXE=node"

if not defined NODE_EXE (
  set "PORTABLE=C:\Users\a\AppData\Local\Telega\runtime\node-v26.15.1-win-x64\node.exe"
  if exist "%PORTABLE%" set "NODE_EXE=%PORTABLE%"
)

if not defined NODE_EXE (
  echo Node.js 22+ not found. Install Node.js LTS from https://nodejs.org
  pause
  exit /b 1
)

if not exist "node_modules\express" (
  echo Installing dependencies...
  where npm >nul 2>nul
  if %ERRORLEVEL%==0 (
    call npm install --no-audit --no-fund
  ) else (
    for %%N in ("%NODE_EXE%") do set "NODE_DIR=%%~dpN"
    "%NODE_EXE%" "%NODE_DIR%node_modules\npm\bin\npm-cli.js" install --no-audit --no-fund
  )
)

"%NODE_EXE%" server\index.js
pause

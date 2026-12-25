@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"
title Rentora - Local demo
echo Rentora  /  Windows x64 local demo
echo First launch may download portable Node.js, MongoDB Community and npm dependencies.
echo Local files stay in this folder. Keep this window open while testing.
if not exist ".runtime" mkdir ".runtime"
if exist ".runtime\node-v24.11.1-win-x64\node.exe" goto portable
where node.exe >nul 2>&1 || goto getnode
where npm.cmd >nul 2>&1 || goto getnode
node -e "const [major,minor]=process.versions.node.split('.').map(Number);if(major<22||major===22&&minor<14)process.exit(1)" || goto getnode
goto mongo

:getnode
echo Downloading portable Node.js from nodejs.org ...
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; $file='.runtime\node.zip'; Invoke-WebRequest -UseBasicParsing -Uri 'https://nodejs.org/dist/v24.11.1/node-v24.11.1-win-x64.zip' -OutFile $file; if((Get-FileHash -Algorithm SHA256 $file).Hash -ne '5355ae6d7c49eddcfde7d34ac3486820600a831bf81dc3bdca5c8db6a9bb0e76'){throw 'Node.js archive check failed'}; Expand-Archive -LiteralPath $file -DestinationPath .runtime -Force; Remove-Item -LiteralPath $file"
if errorlevel 1 goto failed
:portable
set "PATH=%CD%\.runtime\node-v24.11.1-win-x64;%PATH%"

:mongo
if defined MONGOD_BIN goto packages
for /d %%d in (".runtime\mongodb*") do if exist "%%d\bin\mongod.exe" set "MONGOD_BIN=%%d\bin\mongod.exe"
if defined MONGOD_BIN goto packages
where mongod.exe >nul 2>&1 && goto packages
for /d %%d in ("%ProgramFiles%\MongoDB\Server\*") do if exist "%%d\bin\mongod.exe" set "MONGOD_BIN=%%d\bin\mongod.exe"
if defined MONGOD_BIN goto packages
echo Downloading portable MongoDB Community from fastdl.mongodb.org ...
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; $file='.runtime\mongo.zip'; Invoke-WebRequest -UseBasicParsing -Uri 'https://fastdl.mongodb.org/windows/mongodb-windows-x86_64-7.0.24.zip' -OutFile $file; if((Get-FileHash -Algorithm SHA256 $file).Hash -ne '81bedaca4b31d88f19550cbe95af2c14a050bf14b42862c5be8edd00217db696'){throw 'MongoDB archive check failed'}; Expand-Archive -LiteralPath $file -DestinationPath .runtime -Force; Remove-Item -LiteralPath $file"
if errorlevel 1 goto failed
:useportable
for /r ".runtime" %%d in (mongod.exe) do if exist "%%d" set "MONGOD_BIN=%%d"
if not defined MONGOD_BIN goto failed

:packages
if exist "node_modules\.bin\vite.cmd" if exist "node_modules\.bin\tsc.cmd" if exist "node_modules\mongoose\package.json" goto build
echo Installing dependencies ...
call npm.cmd ci --include=dev --no-audit --no-fund
if errorlevel 1 goto failed
:build
echo Building Rentora ...
call npm.cmd run build
if errorlevel 1 goto failed
node launch.mjs
if errorlevel 1 goto failed
exit /b 0
:failed
echo.
echo Could not start Rentora. See the error above or read README.md.
pause
exit /b 1

@echo off
REM NIGHTFALL - inicializacao no Windows (duplo clique)
REM 1a opcao: PowerShell (ja vem no Windows 10/11). 2a opcao: Python, se instalado.
cd /d "%~dp0"
title NIGHTFALL - servidor local
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ferramentas\servidor-windows.ps1" -Port 8080
if %errorlevel%==0 goto :eof
if %errorlevel%==2 goto fim
echo.
echo PowerShell nao conseguiu iniciar o servidor. Tentando com Python...
where py >nul 2>nul && (start "" http://localhost:8080 & py -m http.server 8080 --bind 127.0.0.1 & goto fim)
where python >nul 2>nul && (start "" http://localhost:8080 & python -m http.server 8080 --bind 127.0.0.1 & goto fim)
echo Nao foi possivel iniciar. Veja o LEIA-ME.md, secao "Executar no computador".
:fim
pause

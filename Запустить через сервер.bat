@echo off
chcp 65001 >nul
rem Запасной способ запуска: локальный сервер на Python + открытие в браузере.
rem Окно не закрывайте, пока работаете в приложении.
cd /d "%~dp0"
start "" "http://localhost:8765/"
py -m http.server 8765 --bind 127.0.0.1
if errorlevel 1 python -m http.server 8765 --bind 127.0.0.1
pause

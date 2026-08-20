@echo off
chcp 65001 >nul
title L-TRPG 游戏启动器

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [错误] 未检测到 Node.js，请先前往官网下载安装 Node.js (v18+): https://nodejs.org/
    pause
    exit /b 1
)

cd /d "%~dp0"
node start.mjs
pause

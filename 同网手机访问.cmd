@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
title JiangAnTong V4.3 - 127.0.0.1:18766
set "RT=python"
if exist ".venv\Scripts\python.exe" set "RT=.venv\Scripts\python.exe"
"%RT%" -c "import fastapi, uvicorn, sys; assert sys.version_info[:2]>=(3,10)" >nul 2>nul
if errorlevel 1 (
 echo 请安装 Python 3.11 并在本目录执行 python -m pip install -r requirements.txt
 pause
 exit /b 1
)
"%RT%" -X utf8 -B server.py --lan
if errorlevel 1 (
 echo 服务未能启动，请确认没有重复打开，或查看使用说明。
 pause
)

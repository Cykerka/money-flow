@echo off
rem MONEY FLOW — APK build launcher (double-click me)
chcp 65001 >nul
title MONEY FLOW — APK
powershell -ExecutionPolicy Bypass -File "%~dp0scripts\build-apk.ps1"

@echo off
cd /d "%~dp0server"
echo Killing old node processes...
taskkill /f /im node.exe >nul 2>&1
timeout /t 2 /nobreak >nul
echo.
echo ^<^<^<🌿 تشغيل مزرعة الذكاء الاصطناعي ^>^>^>
echo.
echo افتح المتصفح على: http://localhost:3000
echo.
node index.js
pause

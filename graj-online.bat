@echo off
cd /d "%~dp0"
where cloudflared >nul 2>nul || winget install --id Cloudflare.cloudflared
if not exist node_modules call npm install
call npm run build
start "Kaptury - serwer" cmd /k node server/index.ts
echo.
echo Za chwile pojawi sie adres https://....trycloudflare.com - otworzcie go oboje.
echo.
cloudflared tunnel --url http://localhost:3000
pause

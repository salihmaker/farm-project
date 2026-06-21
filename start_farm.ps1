$serverDir = Join-Path $PSScriptRoot "server"
Set-Location $serverDir
Get-Process -Name node -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 1
Write-Host "🌿 تشغيل مزرعة الذكاء الاصطناعي..."
node index.js

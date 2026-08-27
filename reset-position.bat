@echo off
set "STATE=%APPDATA%\desk-pet\state.json"
if exist "%STATE%" powershell -NoProfile -Command "$p='%STATE%'; $s=Get-Content $p -Raw | ConvertFrom-Json; $s.position = [pscustomobject]@{x=100;y=100}; $s | ConvertTo-Json -Depth 10 | Set-Content $p"
echo Desk Pet position reset to x: 100, y: 100.

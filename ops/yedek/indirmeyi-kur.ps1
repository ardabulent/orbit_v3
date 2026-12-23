# "ORBIT yedek indirme" zamanlanmis gorevini kurar ya da gunceller (M1, 2026-12-13).
# Tarif: ops/yedek/README.md - "Bilgisayara indirme".
#
# indir.ps1'i Belgeler\ORBIT-yedek klasorune kopyalar ve gorevi o kopyaya baglar:
# depoda dal degistirmek gorevi bozmasin. Gorev her gun 10:00'da ve oturum
# acildiginda calisir; bilgisayar o saatte kapaliysa ilk firsatta calisir.
#
# Kaldirmak: Unregister-ScheduledTask -TaskName 'ORBIT yedek indirme' -Confirm:$false

$ErrorActionPreference = 'Stop'
$hedef = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'ORBIT-yedek'
New-Item -ItemType Directory -Force -Path $hedef | Out-Null
$betik = Join-Path $hedef 'indir.ps1'
Copy-Item -Path (Join-Path $PSScriptRoot 'indir.ps1') -Destination $betik -Force

$eylem = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$betik`""
$tetik = @(
  (New-ScheduledTaskTrigger -Daily -At 10:00),
  (New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME")
)
$ayar = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable `
  -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 30) -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName 'ORBIT yedek indirme' -Action $eylem -Trigger $tetik -Settings $ayar `
  -Description 'ORBIT gece yedeklerini Belgeler\ORBIT-yedek klasorune indirir (ops/yedek/README.md).' -Force | Out-Null

Write-Output "Kuruldu: 'ORBIT yedek indirme' -> $betik"

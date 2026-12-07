# Installs Driftboard (desktop app) for the current user. Run again to update; your work is kept.
$ErrorActionPreference = 'Stop'
$src  = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'app'
$dest = Join-Path $env:LOCALAPPDATA 'Programs\Driftboard'
Get-Process Driftboard -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 500
if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item -Path (Join-Path $src '*') -Destination $dest -Recurse -Force
$exe  = Join-Path $dest 'Driftboard.exe'
$icon = Join-Path $dest 'driftboard.ico'
$shell = New-Object -ComObject WScript.Shell
$startMenu = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
foreach ($dir in [Environment]::GetFolderPath('Desktop'), $startMenu) {
  $lnk = $shell.CreateShortcut((Join-Path $dir 'Driftboard.lnk'))
  $lnk.TargetPath = $exe; $lnk.WorkingDirectory = $dest; $lnk.IconLocation = $icon
  $lnk.Description = 'Driftboard: Jam, Design and Present'; $lnk.Save()
}
# Uninstaller entry (Settings > Apps)
$un = Join-Path $dest 'uninstall.ps1'
@"
Get-Process Driftboard -ErrorAction SilentlyContinue | Stop-Process -Force
Remove-Item (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Driftboard.lnk') -ErrorAction SilentlyContinue
Remove-Item (Join-Path `$env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Driftboard.lnk') -ErrorAction SilentlyContinue
Remove-Item 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Driftboard' -Recurse -ErrorAction SilentlyContinue
Start-Process cmd -ArgumentList '/c timeout 2 & rmdir /s /q "$dest"' -WindowStyle Hidden
"@ | Set-Content -Path $un -Encoding UTF8
$k = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Driftboard'
New-Item -Path $k -Force | Out-Null
Set-ItemProperty $k DisplayName 'Driftboard'
Set-ItemProperty $k DisplayVersion '1.4.0'
Set-ItemProperty $k Publisher 'Molly'
Set-ItemProperty $k DisplayIcon $icon
Set-ItemProperty $k InstallLocation $dest
Set-ItemProperty $k UninstallString "powershell -NoProfile -ExecutionPolicy Bypass -File `"$un`""
Write-Host 'Driftboard is installed. Opening it now...'
Start-Process $exe

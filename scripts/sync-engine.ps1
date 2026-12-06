# Copy the shared engine into the Expo app so EAS can build this app-only archive.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$source = Join-Path $root 'packages\engine'
$target = Join-Path $root 'apps\mobile\vendor\moneyflow-engine'

if (Test-Path $target) { Remove-Item $target -Recurse -Force }
New-Item -ItemType Directory -Path (Join-Path $target 'src') -Force | Out-Null
Copy-Item (Join-Path $source 'src\*') (Join-Path $target 'src') -Recurse -Force
Copy-Item (Join-Path $source 'package.json') $target -Force
Write-Host 'Shared calculation engine copied into the Android app build context.' -ForegroundColor Green

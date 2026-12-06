# MONEY FLOW — APK build for a real Android device.
# Double-click build-apk.cmd (wrapper) or run: powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host ''
Write-Host '=== MONEY FLOW — сборка APK для телефона ===' -ForegroundColor Yellow
Write-Host ''

# 1. Node
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
    Write-Host 'ERROR: Node.js не найден. Установите LTS с https://nodejs.org и перезапустите этот скрипт.' -ForegroundColor Red
    Read-Host 'Enter — выход'
    exit 1
}
Write-Host ("Node: " + (node -v))

# 2. Иконки приложения
Write-Host 'Генерация иконок приложения...' -ForegroundColor Cyan
& powershell -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'make-icon.ps1')
if (-not (Test-Path (Join-Path $root 'apps\mobile\assets\icon.png'))) {
    Write-Host 'WARN: icon.png не создан — EAS может отклонить сборку. Проверьте scripts/make-icon.ps1.' -ForegroundColor Yellow
}

# 3. Зависимости
Write-Host 'npm install (это может занять несколько минут)...' -ForegroundColor Cyan
npm install
if ($LASTEXITCODE -ne 0) { Write-Host 'ERROR: npm install' -ForegroundColor Red; Read-Host 'Enter — выход'; exit 1 }

# 4. Тесты движка
Write-Host 'Тесты движка...' -ForegroundColor Cyan
npm run engine:test
if ($LASTEXITCODE -ne 0) { Write-Host 'ERROR: тесты движка не прошли' -ForegroundColor Red; Read-Host 'Enter — выход'; exit 1 }

# 5. TypeScript
Write-Host 'Проверка TypeScript...' -ForegroundColor Cyan
npm run mobile:typecheck
if ($LASTEXITCODE -ne 0) { Write-Host 'ERROR: TypeScript — сборка отменена' -ForegroundColor Red; Read-Host 'Enter — выход'; exit 1 }

# 6. EAS CLI
$eas = Get-Command eas -ErrorAction SilentlyContinue
if (-not $eas) {
    Write-Host 'Установка eas-cli...' -ForegroundColor Cyan
    npm install -g eas-cli
    if ($LASTEXITCODE -ne 0) { Write-Host 'ERROR: npm install -g eas-cli' -ForegroundColor Red; Read-Host 'Enter — выход'; exit 1 }
}

# 7. Логин Expo
eas whoami 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host 'Войдите в Expo (бесплатный аккаунт https://expo.dev):' -ForegroundColor Cyan
    eas login
    if ($LASTEXITCODE -ne 0) { Write-Host 'ERROR: eas login' -ForegroundColor Red; Read-Host 'Enter — выход'; exit 1 }
}

# 8. APK (preview profile)
Write-Host 'Сборка APK (EAS). Это 10–25 минут в облаке Expo...' -ForegroundColor Yellow
Set-Location (Join-Path $root 'apps\mobile')
eas build -p android --profile preview --non-interactive
if ($LASTEXITCODE -ne 0) {
    Write-Host 'ERROR: eas build. Попробуйте без --non-interactive: eas build -p android --profile preview' -ForegroundColor Red
    Read-Host 'Enter — выход'
    exit 1
}

Write-Host ''
Write-Host '=== ГОТОВО ===' -ForegroundColor Green
Write-Host 'Ссылка на .apk появится в консоли выше и на https://expo.dev → Projects → MONEY FLOW.'
Write-Host 'Скачайте APK на телефон → разрешите установку из неизвестных источников → установите.'
Write-Host ''
Read-Host 'Enter — выход'

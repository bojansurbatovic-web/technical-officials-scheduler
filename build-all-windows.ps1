# Builds all Windows apps and their installers on this PC (GitHub is only a backup).
# The same script is in triofficial-windows, tricarbon-windows and technical-officials-scheduler;
# run any copy, it builds every one of the three folders it finds next to it.
#
#   .\build-all-windows.ps1                  build everything
#   .\build-all-windows.ps1 -Only tricarbon  only folders whose name contains "tricarbon"
#   .\build-all-windows.ps1 -Arm64           TO Scheduler also for ARM PCs (x64 is always built)
#   .\build-all-windows.ps1 -Pull            git pull each repo first
#   .\build-all-windows.ps1 -Store           TO Scheduler: x64 + ARM64 installers and Microsoft Store packages (MSIX)
#
# If Windows blocks the script: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
param([string]$Only = "", [switch]$Arm64, [switch]$Pull, [switch]$Store)
if ($Store) { $Arm64 = $true }

$ErrorActionPreference = "Continue"
$Root = Split-Path $PSScriptRoot -Parent
$Ok = @(); $Bad = @()

function Say($t) { Write-Host ""; Write-Host "=== $t" -ForegroundColor Cyan }
function Pass($t) { $script:Ok += $t; Write-Host "  OK   $t" -ForegroundColor Green }
function Fail($t) { $script:Bad += $t; Write-Host "  FAIL $t" -ForegroundColor Red }
function Want($name) { ($Only -eq "") -or ($name -like "*$Only*") }
function Run([string]$what, [scriptblock]$cmd) {
    $global:LASTEXITCODE = 0
    & $cmd | Out-Host
    if ($LASTEXITCODE -ne 0) { Fail "$what (exit $LASTEXITCODE)"; return $false }
    return $true
}

# --- Tools ---
Say "Tools"
$Iscc = Get-ChildItem "$env:LOCALAPPDATA\Programs", "${env:ProgramFiles(x86)}", "$env:ProgramFiles" -Filter ISCC.exe -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
if (-not $Iscc) { Write-Host "Inno Setup not found. Install it: winget install -e --id JRSoftware.InnoSetup" -ForegroundColor Red; exit 1 }
Write-Host "Inno Setup: $Iscc"
$Py = "py"; $PyArgs = @("-3.12")
& $Py @PyArgs --version
if ($LASTEXITCODE -ne 0) { Write-Host "Python 3.12 not found. Install it: winget install -e --id Python.Python.3.12 --architecture x64" -ForegroundColor Red; exit 1 }
$HasDotnet = [bool](Get-Command dotnet -ErrorAction SilentlyContinue)
if ($HasDotnet) { Write-Host "dotnet: $(dotnet --version)" } else { Write-Host "dotnet not found - TO Scheduler will be skipped (winget install -e --id Microsoft.DotNet.SDK.8)" -ForegroundColor Yellow }
& $Py @PyArgs -m pip install --upgrade --quiet pip pyinstaller fpdf2 reportlab openpyxl

if ($Pull) {
    foreach ($r in "triofficial-windows", "tricarbon-windows", "technical-officials-scheduler") {
        if (Test-Path "$Root\$r\.git") { Write-Host "git pull $r"; git -C "$Root\$r" pull --ff-only }
    }
}

# --- TriOfficial (Python + Inno Setup) ---
$d = "$Root\triofficial-windows"
if ((Want "triofficial") -and (Test-Path $d)) {
    Say "TriOfficial"
    Push-Location $d
    $v = (Select-String -Path windows\TriOfficial.iss -Pattern '#define AppVersion "([^"]+)"').Matches[0].Groups[1].Value
    Push-Location app
    $okStep = Run "TriOfficial engine check" { & $Py @PyArgs -c "import engine as E, loc_engine as L; d=E.Data(); L.LocData(); print(len(E.duties_for(d,E.default_selection())), 'duties')" }
    Pop-Location
    if ($okStep) {
        $okStep = Run "TriOfficial app (PyInstaller)" {
            & $Py @PyArgs -m PyInstaller --noconfirm --clean --windowed --log-level WARN --name TriOfficial --icon windows\icon.ico `
              --add-data "app\data.json;." --add-data "app\loc.json;." --add-data "app\wada_2026.json;." --add-data "app\icon.png;." --add-data "app\LICENSES.md;." `
              --collect-all fpdf --hidden-import fontTools.subset --hidden-import export_extra --hidden-import wbgt_gui --hidden-import wbgt_engine `
              --paths app app\triofficial.py }
    }
    if ($okStep) {
        $env:APP_VERSION = $v
        if (Run "TriOfficial installer" { & $Iscc /Q windows\TriOfficial.iss }) { Pass "TriOfficial $v -> $d\out\TriOfficial-Setup-$v.exe" }
        Remove-Item Env:APP_VERSION
    }
    Pop-Location
}

# --- TriCarbon (Python + Inno Setup) ---
$d = "$Root\tricarbon-windows"
if ((Want "tricarbon") -and (Test-Path $d)) {
    Say "TriCarbon"
    Push-Location $d
    $v = (Select-String -Path desktop\tricarbon\core.py -Pattern 'APP_VERSION = "([^"]+)"').Matches[0].Groups[1].Value
    Push-Location desktop
    $tmp = Join-Path $env:TEMP "tricarbon-factors.json"
    $okStep = Run "TriCarbon calculation check" { & $Py @PyArgs -c "from tricarbon import core; lib=core.FactorLibrary(path=r'$tmp'); t=core.calculate(core.sample_event(lib))['total_t']; assert abs(t-76.15)<0.01, t; print('sample total', round(t,2), 't')" }
    Pop-Location
    if ($okStep) {
        $okStep = Run "TriCarbon app (PyInstaller)" {
            & $Py @PyArgs -m PyInstaller --noconfirm --clean --windowed --log-level WARN --name TriCarbon --icon desktop\tricarbon\assets\tricarbon.ico `
              --paths desktop --add-data "desktop\tricarbon\assets;tricarbon\assets" `
              --collect-all reportlab --collect-submodules openpyxl --hidden-import tricarbon.app `
              windows\tricarbon_win.py }
    }
    if ($okStep) {
        New-Item -ItemType Directory -Force out | Out-Null
        if (Run "TriCarbon installer" { & $Iscc /Q "/DAppVersion=$v" windows\TriCarbon.iss }) { Pass "TriCarbon $v -> $d\out\TriCarbon-$v-setup.exe" }
    }
    Pop-Location
}

# --- TO Scheduler (.NET 8 + WebView2 + Inno Setup) ---
$d = "$Root\technical-officials-scheduler"
if ((Want "scheduler") -and (Test-Path $d) -and $HasDotnet) {
    Say "TO Scheduler"
    Push-Location $d
    $v = ([xml](Get-Content windows\TOScheduler.Windows.csproj)).Project.PropertyGroup.Version | Where-Object { $_ } | Select-Object -First 1
    $wv = "windows\installer\MicrosoftEdgeWebview2Setup.exe"
    if (-not (Test-Path $wv)) { Invoke-WebRequest -Uri "https://go.microsoft.com/fwlink/p/?LinkId=2124703" -OutFile $wv }
    $archs = @("x64"); if ($Arm64) { $archs += "arm64" }
    foreach ($a in $archs) {
        $okStep = Run "TO Scheduler $a app (dotnet publish)" { dotnet publish windows\TOScheduler.Windows.csproj -c Release -r "win-$a" --self-contained true "-p:Version=$v" -o "windows\publish\$a" --nologo -v quiet }
        if ($okStep -and -not (Test-Path "windows\publish\$a\web\index.html")) { Fail "TO Scheduler ${a} - web folder missing in publish output"; $okStep = $false }
        if ($okStep) {
            if (Run "TO Scheduler $a installer" { & $Iscc /Q "/DAppVersion=$v" "/DArch=$a" windows\installer\TOScheduler.iss }) {
                Pass "TO Scheduler $v ($a) -> $d\windows\dist\TechnicalOfficialsScheduler-Setup-$v-$a.exe"
            }
            if ($Store) {
                if (Run "TO Scheduler $a Store package (MSIX)" { powershell -NoProfile -ExecutionPolicy Bypass -File windows\store\make-msix.ps1 -Arch $a -Version $v -PublishDir "windows\publish\$a" -OutDir windows\dist-store }) {
                    Pass "TO Scheduler $v ($a) Store package -> $d\windows\dist-store"
                }
            }
        }
    }
    Pop-Location
}

Write-Host ""
Write-Host "Done: $($Ok.Count) OK, $($Bad.Count) failed." -ForegroundColor $(if ($Bad.Count) { "Red" } else { "Green" })
foreach ($b in $Bad) { Write-Host "  failed: $b" -ForegroundColor Red }
if ($Bad.Count) { exit 1 }

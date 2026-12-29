param(
    [string]$Version = "0.1.0",
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

if (-not $SkipBuild) {
    Write-Host "Building Zeit $Version (NSIS + MSI)..."
    & npx tauri build --bundles nsis,msi
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

$releaseDir = Join-Path $root "src-tauri\target\release"
$sources = [ordered]@{
    "Zeit-$Version-windows-portable-x64.exe" = Join-Path $releaseDir "zeit.exe"
    "Zeit-$Version-windows-setup-x64.exe"    = Join-Path $releaseDir "bundle\nsis\Zeit_${Version}_x64-setup.exe"
    "Zeit-$Version-windows-x64.msi"          = Join-Path $releaseDir "bundle\msi\Zeit_${Version}_x64_en-US.msi"
}

foreach ($entry in $sources.GetEnumerator()) {
    if (-not (Test-Path $entry.Value)) {
        throw "Missing build artifact for $($entry.Key): $($entry.Value). Run without -SkipBuild first."
    }
}

$distDir = Join-Path $root "dist"
New-Item -ItemType Directory -Force -Path $distDir | Out-Null

$sums = @()
foreach ($entry in $sources.GetEnumerator()) {
    $destination = Join-Path $distDir $entry.Key
    Copy-Item -Force $entry.Value $destination
    $hash = (Get-FileHash -Algorithm SHA256 -Path $destination).Hash.ToLowerInvariant()
    $sums += "$hash  $($entry.Key)"
    Write-Host "Packaged $($entry.Key)"
}

$sumsPath = Join-Path $distDir "SHA256SUMS.txt"
Set-Content -Path $sumsPath -Value ($sums -join "`n") -Encoding ascii

Write-Host ""
Write-Host "Packaged files in dist/:"
$sources.Keys | ForEach-Object { Write-Host "  $_" }
Write-Host "  SHA256SUMS.txt"

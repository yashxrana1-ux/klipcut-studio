param(
  [string]$Message = "Update KlipCut Studio"
)

$ErrorActionPreference = "Stop"

# Read current version from package.json and bump patch (e.g. 1.0.0 -> 1.0.1)
$pkgPath = Join-Path $PSScriptRoot "..\package.json"
$pkg = Get-Content $pkgPath -Raw | ConvertFrom-Json
$parts = $pkg.version.Split(".")
$nextVersion = "$($parts[0]).$($parts[1]).$([int]$parts[2] + 1)"

$rawPkg = Get-Content $pkgPath -Raw
$updatedPkg = $rawPkg -replace """version"":\s*""$($pkg.version)""", """version"": ""$nextVersion"""
Set-Content -Path $pkgPath -Value $updatedPkg -NoNewline

Write-Host "Releasing v$nextVersion to GitHub..." -ForegroundColor Cyan
git add -A
git commit -m "$Message (v$nextVersion)"
git tag "v$nextVersion"
git push origin main --tags

Write-Host "Done! GitHub Actions is building v$nextVersion and all installed apps will show Update v$nextVersion." -ForegroundColor Green

param(
  [int]$IntervalSeconds = 15
)

Write-Host "KlipCut Auto-Push Watcher active (checking every ${IntervalSeconds}s). Press Ctrl+C to stop." -ForegroundColor Cyan

while ($true) {
  $status = git status --porcelain
  if ($status) {
    $ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    Write-Host "[$ts] Changes detected — committing and pushing to GitHub..." -ForegroundColor Yellow
    git add -A
    git commit -m "Auto-sync changes ($ts)" | Out-Null
    git push origin main
    Write-Host "[$ts] Pushed to GitHub." -ForegroundColor Green
  }
  Start-Sleep -Seconds $IntervalSeconds
}

# Lena View bot loop: 3 smokers → builder → repeat until clean or max rounds.
param(
  [int]$MaxRounds = 5,
  [switch]$SkipUi
)

$ErrorActionPreference = "Continue"
$Bots = $PSScriptRoot
$Root = Split-Path -Parent $Bots

Set-Location $Root
Write-Host "LENA BOT LOOP root=$Root max=$MaxRounds (3 smokers + builder)"

$smoke = Get-NetTCPConnection -LocalPort 5191 -ErrorAction SilentlyContinue
if (-not $smoke) {
  Start-Process -FilePath "node" -ArgumentList "bots/smoke-server.mjs" -WorkingDirectory $Root -WindowStyle Hidden
  Start-Sleep -Seconds 1
}

for ($r = 1; $r -le $MaxRounds; $r++) {
  Write-Host "`n=== ROUND $r ==="

  node bots/smoke-logic.mjs
  $logic = $LASTEXITCODE

  if (-not $SkipUi) {
    node bots/smoke-ui.mjs
    $ui = $LASTEXITCODE
  } else {
    $ui = 0
  }

  node bots/smoke-tools.mjs
  $tools = $LASTEXITCODE

  node bots/builder.mjs
  $build = $LASTEXITCODE

  if ($logic -eq 0 -and $ui -eq 0 -and $tools -eq 0 -and $build -eq 0) {
    Write-Host "PERFECT — queue clean on round $r"
    exit 0
  }

  Write-Host "Round $r: logic=$logic ui=$ui tools=$tools builder=$build — patch bots/BUILD-NEXT.json then re-run"
}

Write-Host "STOPPED after $MaxRounds rounds with open items — see bots/queue.json"
exit 1

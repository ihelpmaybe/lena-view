# Mint starters/open from todos/*.md leaf checkboxes (not 00-NOW / FOREVER).
param(
  [string]$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path,
  [int]$MaxNew = 0
)

$RepoRoot = (Resolve-Path $RepoRoot).Path
$todos = Join-Path $RepoRoot "todos"
$outDir = Join-Path $RepoRoot "starters\open"
$doneDir = Join-Path $RepoRoot "starters\_done"
New-Item -ItemType Directory -Force -Path $outDir, $doneDir | Out-Null

$rankMap = @{
  "04-bots.md" = 1; "01-chart.md" = 1
  "06-data.md" = 2; "05-package.md" = 2; "02-tools.md" = 2
  "03-indicators.md" = 3; "08-docs-eval.md" = 3
  "09-multisymbol.md" = 4; "07-ux-polish.md" = 4
  "02-tools-fib-patterns.md" = 5; "11-measure-profile.md" = 5; "10-replay-alerts.md" = 5
  "12-performance.md" = 6; "13-release-hardening.md" = 6; "15-recipes.md" = 6
  "14-pulse-optional.md" = 7
}

$existing = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
Get-ChildItem $outDir, $doneDir -Filter "ST-*.md" -File -EA SilentlyContinue | ForEach-Object {
  if ($_.BaseName -match '^(ST-[a-f0-9]+)') { [void]$existing.Add($matches[1]) }
}

$n = 0
Get-ChildItem $todos -Filter "*.md" -File | Where-Object {
  $_.Name -notin @("00-NOW.md", "FOREVER.md")
} | Sort-Object Name | ForEach-Object {
  $leaf = $_.Name
  $rank = 9
  if ($rankMap.ContainsKey($leaf)) { $rank = $rankMap[$leaf] }
  $sev = if ($rank -le 2) { "P0" } elseif ($rank -le 3) { "P1" } elseif ($rank -le 5) { "P2" } else { "P3" }

  Get-Content $_.FullName -Encoding UTF8 | ForEach-Object {
    if ($_ -notmatch '^- \[ \] (.+)$') { return }
    $title = $matches[1].Trim()
    if ($title.Length -lt 6) { return }

    $key = "$leaf|$title".ToLowerInvariant()
    $hash = [BitConverter]::ToString(
      [Security.Cryptography.SHA256]::Create().ComputeHash(
        [Text.Encoding]::UTF8.GetBytes($key)
      )
    ).Replace("-", "").Substring(0, 10).ToLowerInvariant()
    $fid = "ST-$hash"
    if ($existing.Contains($fid)) { return }
    if (Get-ChildItem $doneDir -Filter "$fid-*.md" -EA SilentlyContinue) { return }

    $safe = ($title -replace '[^\w\-]+', '-').Trim('-')
    if ($safe.Length -gt 40) { $safe = $safe.Substring(0, 40).TrimEnd('-') }
    $path = Join-Path $outDir ("{0}-r{1}-{2}.md" -f $fid, $rank, $safe)
    if (Test-Path $path) { return }

    $body = @"
---
id: $fid
sev: $sev
rank: $rank
lane: $leaf
hours: 1-4
source: todos/$leaf
---

# JOB
$title

# DONE WHEN
- Observable ship in paths owned by ``todos/$leaf``
- ``npm run typecheck`` / relevant smoke green when code touched

# TOUCH
- See ``todos/$leaf`` for owner paths and neighboring leaves
- Rank order: finish lower ``rank`` starters before promoting higher ranks

# BANS
- No external cloud charting / accounts / brokers
- No homemade chart engine
- No Cursor Origin / secrets in commits
- One starter per turn — move this file to ``starters/_done/``
"@
    Set-Content -LiteralPath $path -Value $body -Encoding UTF8
    [void]$existing.Add($fid)
    $n++
    if ($MaxNew -gt 0 -and $n -ge $MaxNew) { break }
  }
}

$open = (Get-ChildItem $outDir -Filter "*.md" -File).Count
$done = @(Get-ChildItem $doneDir -Filter "*.md" -File -EA SilentlyContinue).Count
Write-Output "repo=lena-view minted=$n open=$open done=$done"

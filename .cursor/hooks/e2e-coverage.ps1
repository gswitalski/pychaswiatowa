# Rejestr pokrycia E2E: docs/results/e2e/e2e-coverage.md.
#   (bez przełączników)  podsumowanie pokrycia wg priorytetu
#   -Update              dopisuje brakujące historyjki (P2/brak) i odświeża Status/Spec z tagów @PS-N / @PRD-N
#   -Next                wypisuje kolejne pozycje do pokrycia (Status = brak); filtry -Priority, -Area, -Count
#   -Id PS-123           wiersz rejestru, specy i ścieżki historyjki
param(
    [switch]$Update,
    [switch]$Next,
    [string]$Id,
    [ValidateSet('', 'P0', 'P1', 'P2')]
    [string]$Priority = '',
    [string]$Area = '',
    [int]$Count = 1
)

$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..\..')

$registryPath = 'docs/results/e2e/e2e-coverage.md'
$specsRoot = 'e2e/specs'
$storiesRoot = 'docs/results/new-features/user-stories'
$summaryPath = 'docs/results/project-summary.md'
$manualStatuses = @('ręcznie', 'nie dotyczy', 'częściowo')

if (-not (Test-Path $registryPath)) {
    Write-Output "Brak rejestru: $registryPath"
    exit 1
}

function ConvertFrom-Row {
    param([string]$Line)
    $cells = ($Line.Trim().Trim('|') -split '\|') | ForEach-Object { $_.Trim() }
    if ($cells.Count -lt 6) { return $null }
    [pscustomobject]@{
        Id = $cells[0]; Area = $cells[1]; Feature = $cells[2]
        Priority = $cells[3]; Status = $cells[4]; Spec = $cells[5]
    }
}

function ConvertTo-Row {
    param($Row)
    "| $($Row.Id) | $($Row.Area) | $($Row.Feature) | $($Row.Priority) | $($Row.Status) | $($Row.Spec) |"
}

$lines = @(Get-Content $registryPath -Encoding UTF8)
$headerIndex = ($lines | Select-String -Pattern '^\| ID \|' | Select-Object -First 1).LineNumber - 1
if ($headerIndex -lt 0) {
    Write-Output "Rejestr nie ma tabeli z nagłówkiem '| ID |'."
    exit 1
}
$firstRow = $headerIndex + 2
$lastRow = $firstRow - 1
while (($lastRow + 1) -lt $lines.Count -and $lines[$lastRow + 1] -match '^\|') { $lastRow++ }

$rows = [System.Collections.Generic.List[object]]::new()
for ($i = $firstRow; $i -le $lastRow; $i++) {
    $row = ConvertFrom-Row $lines[$i]
    if ($row) { $rows.Add($row) }
}

# --- Pokrycie z kodu testów: tag @PS-N / @PRD-N w tytule test() lub test.fixme() ---
$coverage = @{}
$specFiles = @(Get-ChildItem -Path $specsRoot -Recurse -Filter '*.spec.ts' -ErrorAction SilentlyContinue)
foreach ($file in $specFiles) {
    $relative = ($file.FullName.Substring((Get-Location).Path.Length + 1)) -replace '\\', '/'
    $text = Get-Content $file.FullName -Raw -Encoding UTF8
    $pattern = '(?s)test(\.fixme)?\(\s*([''"`])((?:(?!\2).)*?)\2'
    foreach ($m in [regex]::Matches($text, $pattern)) {
        $isFixme = $m.Groups[1].Success
        foreach ($tag in [regex]::Matches($m.Groups[3].Value, '@((?:PS|PRD)-\d+)')) {
            $key = $tag.Groups[1].Value
            if (-not $coverage.ContainsKey($key)) {
                $coverage[$key] = @{ Files = [System.Collections.Generic.List[string]]::new(); Active = 0; Fixme = 0 }
            }
            if ($coverage[$key].Files -notcontains $relative) { $coverage[$key].Files.Add($relative) }
            if ($isFixme) { $coverage[$key].Fixme++ } else { $coverage[$key].Active++ }
        }
    }
}

if ($Update) {
    $known = @{}
    foreach ($row in $rows) { $known[$row.Id] = $true }

    $summary = @{}
    if (Test-Path $summaryPath) {
        foreach ($line in (Get-Content $summaryPath -Encoding UTF8)) {
            if ($line -match '^\| (PS-\d+) \| (.+?) \|') {
                $text = $Matches[2]
                $summary[$Matches[1]] = if ($text.Length -gt 90) { $text.Substring(0, 87) + '...' } else { $text }
            }
        }
    }

    $added = 0
    $storyDirs = @(Get-ChildItem -Path $storiesRoot -Directory -Filter 'PS-*' -ErrorAction SilentlyContinue |
        Sort-Object { [int]($_.Name -replace '\D', '') })
    foreach ($dir in $storyDirs) {
        if ($known.ContainsKey($dir.Name)) { continue }
        $story = Get-ChildItem -Path $dir.FullName -Filter "$($dir.Name)-*-user-story.md" -ErrorAction SilentlyContinue | Select-Object -First 1
        if (-not $story) { continue }
        $slug = $story.Name -replace "^$($dir.Name)-", '' -replace '-user-story\.md$', ''
        $feature = if ($summary.ContainsKey($dir.Name)) { $summary[$dir.Name] } else { $slug }
        $rows.Add([pscustomobject]@{
            Id = $dir.Name; Area = '?'; Feature = ($feature -replace '\|', '/'); Priority = 'P2'; Status = 'brak'; Spec = '—'
        })
        $added++
    }

    foreach ($row in $rows) {
        $hit = $coverage[$row.Id]
        if ($manualStatuses -contains $row.Status) {
            if ($hit) { $row.Spec = ($hit.Files -join ', ') }
            continue
        }
        if ($hit -and $hit.Active -gt 0) {
            $row.Status = 'pokryte'
            $row.Spec = ($hit.Files -join ', ')
        } elseif ($hit -and $hit.Fixme -gt 0) {
            $row.Status = 'fixme'
            $row.Spec = ($hit.Files -join ', ')
        } else {
            $row.Status = 'brak'
            $row.Spec = '—'
        }
    }

    $output = [System.Collections.Generic.List[string]]::new()
    for ($i = 0; $i -lt $firstRow; $i++) { $output.Add($lines[$i]) }
    foreach ($row in $rows) { $output.Add((ConvertTo-Row $row)) }
    for ($i = $lastRow + 1; $i -lt $lines.Count; $i++) { $output.Add($lines[$i]) }
    [System.IO.File]::WriteAllLines((Resolve-Path $registryPath), $output, (New-Object System.Text.UTF8Encoding($false)))
    Write-Output "Rejestr zaktualizowany: dopisano $added wierszy; specy z tagami: $($specFiles.Count) plików."
}

if ($Id) {
    $row = $rows | Where-Object { $_.Id -eq $Id } | Select-Object -First 1
    if (-not $row) { Write-Output "Brak wiersza $Id w rejestrze (uruchom z -Update)."; exit 0 }
    Write-Output (ConvertTo-Row $row)
    $storyDir = Join-Path $storiesRoot $Id
    if (Test-Path $storyDir) {
        Get-ChildItem -Path $storyDir -Filter "$Id-*.md" | ForEach-Object { Write-Output "  $($_.FullName.Substring((Get-Location).Path.Length + 1) -replace '\\', '/')" }
    }
    $viewPlan = Get-ChildItem -Path 'docs/results/impl-plans/views' -Filter "$Id-*.md" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($viewPlan) { Write-Output "  docs/results/impl-plans/views/$($viewPlan.Name)" }
    exit 0
}

if ($Next) {
    $order = @{ 'P0' = 0; 'P1' = 1; 'P2' = 2 }
    $candidates = @($rows | Where-Object {
        $_.Status -eq 'brak' -and
        ($Priority -eq '' -or $_.Priority -eq $Priority) -and
        ($Area -eq '' -or $_.Area -eq $Area)
    } | Sort-Object { $order[$_.Priority] }, { $rows.IndexOf($_) } | Select-Object -First $Count)
    if ($candidates.Count -eq 0) { Write-Output 'Brak niepokrytych pozycji dla podanych filtrów.'; exit 0 }
    foreach ($row in $candidates) { Write-Output "$($row.Id) | $($row.Area) | $($row.Priority) | $($row.Feature)" }
    exit 0
}

Write-Output 'Pokrycie E2E (pokryte / do pokrycia; ręcznie, nie dotyczy i częściowo osobno):'
foreach ($p in 'P0', 'P1', 'P2') {
    $group = @($rows | Where-Object { $_.Priority -eq $p })
    $covered = @($group | Where-Object { $_.Status -eq 'pokryte' }).Count
    $manual = @($group | Where-Object { $_.Status -in @('ręcznie', 'nie dotyczy') }).Count
    $partial = @($group | Where-Object { $_.Status -in @('częściowo', 'fixme') }).Count
    $todo = $group.Count - $manual
    Write-Output "  ${p}: $covered / $todo  (częściowo/fixme: $partial, ręcznie/nie dotyczy: $manual)"
}
$drift = @($rows | Where-Object { $_.Status -eq 'brak' -and $coverage.ContainsKey($_.Id) -and $coverage[$_.Id].Active -gt 0 })
if ($drift.Count -gt 0) {
    Write-Output "Rozjazd: testy istnieją, a status to 'brak' dla: $($drift.Id -join ', ') (uruchom -Update)."
}
$unknownTags = @($coverage.Keys | Where-Object { $tagId = $_; -not ($rows | Where-Object { $_.Id -eq $tagId }) })
if ($unknownTags.Count -gt 0) {
    Write-Output "Tagi bez wiersza w rejestrze: $($unknownTags -join ', ')."
}
exit 0

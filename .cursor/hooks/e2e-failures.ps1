# Zwięzła lista błędów z raportu JSON Playwright dla skilla ps-e2e-triage.
# Kopiuje raport i artefakty do test-results/triage/source (ponowne uruchomienie testów je
# nadpisuje) i zapisuje test-results/triage/failures.json. Niczego nie uruchamia.
#   -ResultsPath   raport JSON (domyślnie test-results/results.json)
param(
    [string]$ResultsPath = 'test-results/results.json'
)

$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..\..')
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

if (-not (Test-Path -LiteralPath $ResultsPath)) {
    Write-Output "Status: NIE_WYKONANO (brak raportu: $ResultsPath)"
    exit 1
}

$root = (Get-Location).Path
$triageDir = Join-Path $root 'test-results\triage'
$sourceDir = Join-Path $triageDir 'source'
$report = (Resolve-Path -LiteralPath $ResultsPath).Path

if (-not $report.StartsWith($sourceDir, [System.StringComparison]::OrdinalIgnoreCase)) {
    if (Test-Path -LiteralPath $sourceDir) { Remove-Item -LiteralPath $sourceDir -Recurse -Force }
    New-Item -ItemType Directory -Path $sourceDir -Force | Out-Null
    Copy-Item -LiteralPath $report -Destination (Join-Path $sourceDir 'results.json')
    $artifacts = Join-Path (Split-Path $report -Parent) 'artifacts'
    if (Test-Path -LiteralPath $artifacts) {
        Copy-Item -LiteralPath $artifacts -Destination $sourceDir -Recurse
    }
}

try {
    $json = Get-Content -LiteralPath (Join-Path $sourceDir 'results.json') -Raw -Encoding UTF8 | ConvertFrom-Json
} catch {
    Write-Output "Status: NIE_WYKONANO (raport nie jest poprawnym JSON: $ResultsPath)"
    exit 1
}
if (-not $json.stats) {
    Write-Output "Status: NIE_WYKONANO (to nie jest raport JSON Playwright: $ResultsPath)"
    exit 1
}

function Format-Message {
    param([string]$Text)
    $clean = $Text -replace "$([char]27)\[[0-9;]*m", ''
    $joined = ($clean -split "`r?`n" | Where-Object { $_.Trim() } | Select-Object -First 14) -join "`n"
    if ($joined.Length -gt 1500) { return $joined.Substring(0, 1500) }
    return $joined
}

# Ścieżki z CI wskazują runner; przemapowujemy je na lokalną kopię artefaktów.
function Resolve-Attachment {
    param([string]$Path)
    $match = [regex]::Match($Path, '[\\/]test-results[\\/](?:.*?[\\/])?(artifacts[\\/].+)$')
    if (-not $match.Success) { return $Path }
    $local = Join-Path $sourceDir $match.Groups[1].Value
    if (-not (Test-Path -LiteralPath $local)) { return $Path }
    return ($local.Substring($root.Length + 1) -replace '\\', '/')
}

$failures = [ordered]@{}
$script:skippedWithoutFixme = 0
$script:total = 0

function Add-Suite {
    param($Suite, [string[]]$Titles)
    foreach ($spec in $Suite.specs) {
        foreach ($test in $spec.tests) {
            $script:total++
            if ($test.status -eq 'skipped') {
                $types = @($test.annotations | ForEach-Object { $_.type })
                if ($types -notcontains 'fixme') { $script:skippedWithoutFixme++ }
                continue
            }
            if ($test.status -notin @('unexpected', 'flaky')) { continue }

            $file = 'e2e/' + ($spec.file -replace '\\', '/')
            $fullTitle = (@($Titles) + $spec.title | Where-Object { $_ }) -join ' › '
            $plainTitle = (($fullTitle -replace '@[\w-]+', '') -replace '\s+', ' ').Trim()
            $id = "$file › $plainTitle"
            $status = if ($test.status -eq 'flaky') { 'FLAKY' } else { 'FAIL' }

            $attempt = @($test.results | Where-Object { $_.status -notin @('passed', 'skipped') }) | Select-Object -Last 1
            $messages = @($attempt.errors | ForEach-Object { $_.message } | Where-Object { $_ })
            if (-not $messages -and $attempt.error.message) { $messages = @($attempt.error.message) }
            $attachments = @($attempt.attachments | Where-Object { $_.path } | ForEach-Object { Resolve-Attachment $_.path })

            $run = [ordered]@{
                project = $test.projectName
                status = $status
                errors = @($messages | Select-Object -First 3 | ForEach-Object { Format-Message $_ })
                attachments = $attachments
            }

            if (-not $failures.Contains($id)) {
                $failures[$id] = [ordered]@{
                    id = $id
                    status = $status
                    file = $file
                    line = $spec.line
                    rerunTarget = "${file}:$($spec.line)"
                    tags = @([regex]::Matches($fullTitle, '@[\w-]+') | ForEach-Object { $_.Value } | Sort-Object -Unique)
                    runs = [System.Collections.Generic.List[object]]::new()
                }
            }
            if ($status -eq 'FAIL') { $failures[$id].status = 'FAIL' }
            $failures[$id].runs.Add($run)
        }
    }
    foreach ($child in $Suite.suites) { Add-Suite $child (@($Titles) + $child.title) }
}

foreach ($suite in $json.suites) { Add-Suite $suite @() }

$items = @($failures.Values)
$globalErrors = @($json.errors | ForEach-Object { $_.message } | Where-Object { $_ } | ForEach-Object { Format-Message $_ })

$output = [ordered]@{
    startTime = "$($json.stats.startTime)"
    total = $script:total
    skippedWithoutFixme = $script:skippedWithoutFixme
    globalErrors = $globalErrors
    failures = $items
}
$outputPath = Join-Path $triageDir 'failures.json'
[System.IO.File]::WriteAllText($outputPath, ($output | ConvertTo-Json -Depth 8), (New-Object System.Text.UTF8Encoding($false)))

$failed = @($items | Where-Object { $_.status -eq 'FAIL' }).Count
$flaky = @($items | Where-Object { $_.status -eq 'FLAKY' }).Count
Write-Output "Raport z $($output.startTime): testów $($output.total), FAIL $failed, FLAKY $flaky, pominięte bez fixme $($output.skippedWithoutFixme), błędy globalne $($globalErrors.Count)"
foreach ($item in $items) {
    $projects = @($item.runs | ForEach-Object { $_.project }) -join ','
    Write-Output "$($item.status) | $projects | $($item.rerunTarget) | $($item.id)"
}
foreach ($message in $globalErrors) { Write-Output "BŁĄD GLOBALNY: $(($message -split "`n")[0])" }
Write-Output 'Szczegóły: test-results/triage/failures.json'
exit 0

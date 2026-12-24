# Weryfikacja testów E2E po ps-e2e-implementer: typecheck + dotknięte specy (Playwright).
# Nie uruchamia całego zestawu: zmiany tylko w e2e/specs/** odpalają te pliki, zmiany
# w pages/fixtures/support/setup odpalają testy @smoke. Brak środowiska = NIE_WYKONANO.
# Znaczniki w zleceniu: `E2E-STORY: PS-N` wskazuje historyjkę dla weryfikacji; razem z
# `E2E-EPIC: PS-N` (seria epiku) uruchamiane są tylko specy z tagiem tej historyjki.
$ErrorActionPreference = 'Continue'
$payloadText = [Console]::In.ReadToEnd()
Set-Location (Join-Path $PSScriptRoot '..\..')

$files = @(git diff --name-only HEAD) + @(git ls-files --others --exclude-standard) |
    Where-Object { $_ -and $_ -match '^(e2e/|playwright\.config\.ts)' } | Sort-Object -Unique
if (-not $files) { '{}'; exit 0 }

$results = [System.Collections.Generic.List[object]]::new()
$messages = [System.Collections.Generic.List[string]]::new()
$details = [System.Collections.Generic.List[string]]::new()

function Get-Tail {
    param([string]$Text, [int]$Count = 15)
    (($Text -split "`r?`n" | Where-Object { $_.Trim() } | Select-Object -Last $Count) -join "`n")
}

# 1. Typecheck
$global:LASTEXITCODE = 0
$tsOutput = npm run test:e2e:typecheck 2>&1 | Out-String
if ($LASTEXITCODE -eq 0) {
    $results.Add([pscustomobject]@{ Name = 'npm run test:e2e:typecheck'; Status = 'PASS' })
} else {
    $results.Add([pscustomobject]@{ Name = 'npm run test:e2e:typecheck'; Status = 'FAIL' })
    $messages.Add("Typecheck E2E nie przeszedł:`n$(Get-Tail $tsOutput)")
    $details.Add("Ostatnie linie wyjścia — typecheck E2E:`n`n$(Get-Tail $tsOutput 10)")
}

# 2. Środowisko
$preflight = powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'preflight.ps1') -Stage e2e 2>&1 | Out-String
$envReady = $preflight -match 'Status: PASS'

$specs = @($files | Where-Object { $_ -match '^e2e/specs/.+\.spec\.ts$' -and (Test-Path $_) })
$storyMarker = [regex]::Match($payloadText, 'E2E-STORY:\s*(PS-\d+)')
if ($storyMarker.Success -and $payloadText -match 'E2E-EPIC:\s*PS-\d+') {
    # Seria epiku: bez specy poprzednich historyjek (przebieg końcowy robi orkiestrator).
    $tag = "@$($storyMarker.Groups[1].Value)(?!\d)"
    $specs = @(Get-ChildItem -Path 'e2e/specs' -Recurse -Filter '*.spec.ts' |
        Where-Object { Select-String -LiteralPath $_.FullName -Pattern $tag -Quiet } |
        ForEach-Object { ($_.FullName.Substring((Get-Location).Path.Length + 1)) -replace '\\', '/' })
}
$supportChanged = [bool]($files | Where-Object { $_ -match '^(e2e/(pages|fixtures|support|setup)/|playwright\.config\.ts)' })

if (-not $specs -and -not $supportChanged) {
    # Zmieniono tylko dokumentację/konfigurację bez wpływu na testy.
} elseif (-not $envReady) {
    $reason = (($preflight -split "`r?`n" | Where-Object { $_ -match 'Status:' }) -join ' ').Trim()
    $results.Add([pscustomobject]@{ Name = 'playwright test'; Status = 'NIE_WYKONANO' })
    $details.Add("Środowisko E2E niegotowe: $reason")
} else {
    $arguments = if ($specs) { @($specs) } else { @('--project=chromium-desktop', '--grep', '@smoke') }
    $resultsFile = 'test-results/results.json'
    if (Test-Path $resultsFile) { Remove-Item $resultsFile -Force }
    $global:LASTEXITCODE = 0
    $pwOutput = npx playwright test @arguments 2>&1 | Out-String
    $exit = $LASTEXITCODE

    $failed = $exit -ne 0
    $skippedWithoutFixme = 0
    $stats = $null
    if (Test-Path $resultsFile) {
        try {
            $json = Get-Content $resultsFile -Raw -Encoding UTF8 | ConvertFrom-Json
            $stats = $json.stats
            $collect = {
                param($suite)
                foreach ($spec in $suite.specs) {
                    foreach ($test in $spec.tests) {
                        if ($test.status -eq 'skipped') {
                            $types = @($test.annotations | ForEach-Object { $_.type })
                            if ($types -notcontains 'fixme') { $script:skippedWithoutFixme++ }
                        }
                    }
                }
                foreach ($child in $suite.suites) { & $collect $child }
            }
            foreach ($suite in $json.suites) { & $collect $suite }
        } catch { }
    }

    $name = "playwright test ($(if ($specs) { $specs.Count.ToString() + ' spec' } else { '@smoke' }))"
    if ($failed) {
        $results.Add([pscustomobject]@{ Name = $name; Status = 'FAIL' })
        $messages.Add("Playwright nie przeszedł:`n$(Get-Tail $pwOutput 25)")
        $details.Add("Ostatnie linie wyjścia — Playwright:`n`n$(Get-Tail $pwOutput 12)")
    } elseif ($skippedWithoutFixme -gt 0) {
        $results.Add([pscustomobject]@{ Name = $name; Status = 'NIE_WYKONANO' })
        $details.Add("Pominięte testy bez fixme: $skippedWithoutFixme (np. brak konta roli w .env.local). Pominięcie nie jest PASS.")
    } else {
        $results.Add([pscustomobject]@{ Name = $name; Status = 'PASS' })
    }
    if ($stats) {
        $details.Add("Statystyki: oczekiwane=$($stats.expected), nieoczekiwane=$($stats.unexpected), niestabilne=$($stats.flaky), pominięte=$($stats.skipped)")
    }
}

# 3. Zapis w artefakcie weryfikacji historyjki (jeśli znamy PS-N)
$storyId = if ($storyMarker.Success) { $storyMarker.Groups[1].Value } else { [regex]::Match($payloadText, 'PS-\d+').Value }
if ($storyId -and $results.Count -gt 0) {
    $storyDir = "docs/results/new-features/user-stories/$storyId"
    $story = Get-ChildItem -Path $storyDir -Filter "$storyId-*-user-story.md" -ErrorAction SilentlyContinue |
        Select-Object -First 1
    if ($story) {
        $prefix = $story.Name -replace '-user-story\.md$', ''
        $out = @('', "## $(Get-Date -Format 'yyyy-MM-dd HH:mm') ps-e2e-implementer", '', '| Weryfikacja | Wynik |', '|---|---|')
        $out += $results | ForEach-Object { "| $($_.Name) | $($_.Status) |" }
        foreach ($detail in $details) { $out += @('', '```text', $detail, '```') }
        Add-Content -Path (Join-Path $storyDir "$prefix-verification.md") -Value $out -Encoding utf8
    }
}

if ($messages.Count -gt 0) {
    @{ followup_message = "Weryfikacja E2E nie przeszła:`n$($messages -join "`n`n")`nPopraw błędy (najpierw lokatory i oczekiwanie, potem produkt: test.fixme z opisem) i zakończ ponownie." } | ConvertTo-Json -Compress
    exit 0
}
'{}'

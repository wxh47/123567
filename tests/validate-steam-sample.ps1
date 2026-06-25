$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$dataDir = Join-Path $root "data\steam_sample_10"
$jsonPath = Join-Path $dataDir "games.json"
$dataJsPath = Join-Path $root "steam_sample_data.js"
$htmlPath = Join-Path $root "steam_sample_showcase.html"
$cssPath = Join-Path $root "steam_sample_showcase.css"
$jsPath = Join-Path $root "steam_sample_showcase.js"
$detailHtmlPath = Join-Path $root "steam_game_detail.html"
$detailJsPath = Join-Path $root "steam_game_detail.js"

foreach ($path in @($jsonPath, $dataJsPath, $htmlPath, $cssPath, $jsPath, $detailHtmlPath, $detailJsPath)) {
    if (-not (Test-Path -LiteralPath $path)) {
        throw "Missing required file: $path"
    }
}

$games = Get-Content -Raw -Encoding UTF8 $jsonPath | ConvertFrom-Json
if ($games.Count -ne 10) {
    throw "Expected 10 games, got $($games.Count)"
}

foreach ($game in $games) {
    foreach ($field in @("appid", "name", "cover_path", "short_description", "tags", "price", "rating", "reviews", "developers", "publishers", "release_date", "steam_url")) {
        if (-not $game.PSObject.Properties.Name.Contains($field)) {
            throw "$($game.name) is missing field: $field"
        }
    }

    if ($game.tags.Count -lt 3) {
        throw "$($game.name) has fewer than 3 tags"
    }

    if ($game.reviews.Count -ne 10) {
        throw "$($game.name) expected 10 reviews, got $($game.reviews.Count)"
    }

    $coverPath = Join-Path $root $game.cover_path
    if (-not (Test-Path -LiteralPath $coverPath)) {
        throw "$($game.name) cover missing: $coverPath"
    }
}

$html = Get-Content -Raw -Encoding UTF8 $htmlPath
$css = Get-Content -Raw -Encoding UTF8 $cssPath
$js = Get-Content -Raw -Encoding UTF8 $jsPath
$detailHtml = Get-Content -Raw -Encoding UTF8 $detailHtmlPath
$detailJs = Get-Content -Raw -Encoding UTF8 $detailJsPath
$dataJs = Get-Content -Raw -Encoding UTF8 $dataJsPath

foreach ($needle in @("steam_sample_showcase.css", "steam_sample_data.js", "steam_sample_showcase.js", "id=""gameGrid""")) {
    if ($html -notmatch [regex]::Escape($needle)) {
        throw "HTML missing $needle"
    }
}

if ($html -match "id=""gameDialog""") {
    throw "List page should link to a detail page instead of using a dialog"
}

foreach ($needle in @(".hero", ".game-card", ".detail-layout", ".tag-list", ".review-list")) {
    if ($css -notmatch [regex]::Escape($needle)) {
        throw "CSS missing $needle"
    }
}

foreach ($needle in @("window.STEAM_SAMPLE_GAMES", "renderGames", "steam_game_detail.html?appid=", "applyFilters")) {
    if (($js + $dataJs) -notmatch [regex]::Escape($needle)) {
        throw "JS missing $needle"
    }
}

foreach ($needle in @("steam_sample_data.js", "steam_game_detail.js", "id=""detailRoot""")) {
    if ($detailHtml -notmatch [regex]::Escape($needle)) {
        throw "Detail HTML missing $needle"
    }
}

foreach ($needle in @("URLSearchParams", "appid", "renderDetail", "review-list", "steam_sample_showcase.html")) {
    if ($detailJs -notmatch [regex]::Escape($needle)) {
        throw "Detail JS missing $needle"
    }
}

Write-Host "Steam sample validation passed."

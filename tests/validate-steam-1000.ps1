$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$dataDir = Join-Path $root "data\steam_1000"
$jsonPath = Join-Path $dataDir "games.json"
$dataJsPath = Join-Path $root "steam_1000_data.js"
$showcaseHtmlPath = Join-Path $root "steam_1000_showcase.html"
$showcaseJsPath = Join-Path $root "steam_1000_showcase.js"
$detailHtmlPath = Join-Path $root "steam_game_detail.html"
$detailJsPath = Join-Path $root "steam_game_detail.js"

foreach ($path in @($jsonPath, $dataJsPath, $showcaseHtmlPath, $showcaseJsPath, $detailHtmlPath, $detailJsPath)) {
    if (-not (Test-Path -LiteralPath $path)) {
        throw "Missing required file: $path"
    }
}

$games = Get-Content -Raw -Encoding UTF8 $jsonPath | ConvertFrom-Json
if ($games.Count -ne 1000) {
    throw "Expected 1000 games, got $($games.Count)"
}

$requiredFields = @("appid", "name", "cover_path", "short_description", "tags", "price", "rating", "reviews", "developers", "publishers", "release_date", "steam_url")

foreach ($game in $games) {
    foreach ($field in $requiredFields) {
        if (-not $game.PSObject.Properties.Name.Contains($field)) {
            throw "$($game.name) is missing field: $field"
        }
    }

    if ($game.reviews.Count -ne 10) {
        throw "$($game.name) expected 10 reviews, got $($game.reviews.Count)"
    }

    if ($game.tags.Count -lt 1) {
        throw "$($game.name) has no tags"
    }

    if (-not $game.cover_path) {
        throw "$($game.name) has no cover_path"
    }

    $coverPath = Join-Path $root $game.cover_path
    if (-not (Test-Path -LiteralPath $coverPath)) {
        throw "$($game.name) cover missing: $coverPath"
    }
}

$dataJs = Get-Content -Raw -Encoding UTF8 $dataJsPath
if ($dataJs -notmatch "window.STEAM_1000_GAMES") {
    throw "steam_1000_data.js missing window.STEAM_1000_GAMES"
}

$showcaseHtml = Get-Content -Raw -Encoding UTF8 $showcaseHtmlPath
$showcaseJs = Get-Content -Raw -Encoding UTF8 $showcaseJsPath
$detailHtml = Get-Content -Raw -Encoding UTF8 $detailHtmlPath
$detailJs = Get-Content -Raw -Encoding UTF8 $detailJsPath

foreach ($needle in @("steam_1000_data.js", "steam_1000_showcase.js", "steam_sample_showcase.js", "id=""gameGrid""")) {
    if ($showcaseHtml -notmatch [regex]::Escape($needle)) {
        throw "1000 showcase HTML missing $needle"
    }
}

foreach ($needle in @("window.STEAM_1000_GAMES", "window.STEAM_DETAIL_SOURCE")) {
    if ($showcaseJs -notmatch [regex]::Escape($needle)) {
        throw "1000 showcase JS missing $needle"
    }
}

foreach ($needle in @("steam_1000_data.js", "id=""backLink""")) {
    if ($detailHtml -notmatch [regex]::Escape($needle)) {
        throw "Detail HTML missing $needle"
    }
}

foreach ($needle in @("STEAM_1000_GAMES", "source", "steam_1000_showcase.html")) {
    if ($detailJs -notmatch [regex]::Escape($needle)) {
        throw "Detail JS missing $needle"
    }
}

Write-Host "Steam 1000 validation passed."

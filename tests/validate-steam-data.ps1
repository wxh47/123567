$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$jsonPath = Join-Path $root "data\steam_games\steam_games.json"
$htmlPath = Join-Path $root "steam_games.html"

if (-not (Test-Path $jsonPath)) {
    throw "Missing Steam data JSON: $jsonPath"
}

if (-not (Test-Path $htmlPath)) {
    throw "Missing Steam HTML page: $htmlPath"
}

$games = Get-Content -Raw -Encoding UTF8 $jsonPath | ConvertFrom-Json

if ($games.Count -ne 10) {
    throw "Expected 10 games, got $($games.Count)"
}

foreach ($game in $games) {
    if (-not $game.name) {
        throw "A game is missing name"
    }
    if (-not $game.short_description) {
        throw "$($game.name) is missing short_description"
    }
    if (-not $game.review) {
        throw "$($game.name) is missing review"
    }
    if (-not $game.cover_path) {
        throw "$($game.name) is missing cover_path"
    }

    $coverPath = Join-Path $root $game.cover_path
    if (-not (Test-Path $coverPath)) {
        throw "$($game.name) cover file not found: $coverPath"
    }
}

Write-Host "Steam data validation passed."

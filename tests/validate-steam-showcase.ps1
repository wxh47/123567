$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$htmlPath = Join-Path $root "steam_showcase.html"
$cssPath = Join-Path $root "steam_showcase.css"
$jsPath = Join-Path $root "steam_showcase.js"
$dataJsPath = Join-Path $root "steam_data.js"
$jsonPath = Join-Path $root "data\steam_games\steam_games.json"

foreach ($path in @($htmlPath, $cssPath, $jsPath, $dataJsPath, $jsonPath)) {
    if (-not (Test-Path $path)) {
        throw "Missing required file: $path"
    }
}

$html = Get-Content -Raw -Encoding UTF8 $htmlPath
$css = Get-Content -Raw -Encoding UTF8 $cssPath
$js = Get-Content -Raw -Encoding UTF8 $jsPath
$dataJs = Get-Content -Raw -Encoding UTF8 $dataJsPath
$games = Get-Content -Raw -Encoding UTF8 $jsonPath | ConvertFrom-Json

if ($games.Count -ne 10) {
    throw "Expected 10 games, got $($games.Count)"
}

$requiredHtml = @(
    'data-page="steam-showcase"',
    'id="searchInput"',
    'id="gameGrid"',
    'id="gameDialog"',
    'id="gameCardTemplate"',
    'steam_showcase.css',
    'steam_data.js',
    'steam_showcase.js'
)

foreach ($text in $requiredHtml) {
    if ($html -notmatch [regex]::Escape($text)) {
        throw "steam_showcase.html is missing required text: $text"
    }
}

$requiredCss = @(
    '.hero',
    '.toolbar',
    '.game-grid',
    '.game-card',
    '.game-dialog',
    '@media'
)

foreach ($text in $requiredCss) {
    if ($css -notmatch [regex]::Escape($text)) {
        throw "steam_showcase.css is missing required selector: $text"
    }
}

$requiredJs = @(
    'fetch(DATA_URL)',
    'matchesQuery',
    'matchesFilter',
    'showModal',
    'renderGames',
    'window.STEAM_GAMES_DATA'
)

foreach ($text in $requiredJs) {
    if ($js -notmatch [regex]::Escape($text)) {
        throw "steam_showcase.js is missing required logic: $text"
    }
}

if ($dataJs -notmatch 'window.STEAM_GAMES_DATA') {
    throw "steam_data.js is missing window.STEAM_GAMES_DATA"
}

Write-Host "Steam showcase validation passed."

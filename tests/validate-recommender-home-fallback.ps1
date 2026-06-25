$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root 'recommender_system'
$html = Get-Content (Join-Path $project 'frontend\index.html') -Raw -Encoding UTF8
$js = Get-Content (Join-Path $project 'frontend\app.js') -Raw -Encoding UTF8
$css = Get-Content (Join-Path $project 'frontend\styles.css') -Raw -Encoding UTF8

foreach ($needle in @('homeError', 'class="home-error"', 'safeGames', 'safeRecommendations', 'safeSteamLibraryItems', 'Promise.allSettled')) {
    if (-not $html.Contains($needle) -and -not $js.Contains($needle) -and -not $css.Contains($needle)) {
        throw "Home fallback marker missing: $needle"
    }
}

foreach ($needle in @('this.page = "home";', 'await this.loadGames(true);')) {
    if (-not $js.Contains($needle)) {
        throw "Login should reach home with base games loaded: $needle"
    }
}

Write-Host 'Home fallback validation passed.'

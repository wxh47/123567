$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$frontend = Join-Path $root "recommender_system\frontend"
$htmlPath = Join-Path $frontend "index.html"
$jsPath = Join-Path $frontend "app.js"
$cssPath = Join-Path $frontend "styles.css"

foreach ($path in @($htmlPath, $jsPath, $cssPath)) {
    if (-not (Test-Path -LiteralPath $path)) {
        throw "Missing required file: $path"
    }
}

$html = Get-Content -Raw -Encoding UTF8 $htmlPath
$js = Get-Content -Raw -Encoding UTF8 $jsPath
$css = Get-Content -Raw -Encoding UTF8 $cssPath

foreach ($needle in @("class=""steam-nav""", "class=""featured-carousel""", "featuredGame", "featuredThumbs", "@click=""nextFeatured""", "@click=""previousFeatured""")) {
    if ($html -notmatch [regex]::Escape($needle)) {
        throw "HTML missing Steam carousel marker: $needle"
    }
}

foreach ($needle in @("activeFeaturedIndex", "featuredGames", "featuredGame", "featuredThumbs", "nextFeatured", "previousFeatured", "setFeatured", "startFeaturedRotation")) {
    if ($js -notmatch [regex]::Escape($needle)) {
        throw "JS missing carousel logic: $needle"
    }
}

foreach ($needle in @(".steam-nav", ".featured-carousel", ".featured-stage", ".featured-cover", ".featured-info", ".featured-thumbs", ".carousel-arrow")) {
    if ($css -notmatch [regex]::Escape($needle)) {
        throw "CSS missing Steam carousel style: $needle"
    }
}

Write-Host "Steam homepage UI validation passed."

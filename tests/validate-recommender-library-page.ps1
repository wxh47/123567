$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root 'recommender_system'
$html = Get-Content (Join-Path $project 'frontend\index.html') -Raw -Encoding UTF8
$js = Get-Content (Join-Path $project 'frontend\app.js') -Raw -Encoding UTF8
$css = Get-Content (Join-Path $project 'frontend\styles.css') -Raw -Encoding UTF8

foreach ($needle in @("page === 'library'", 'class="library-page"', 'class="library-shell"', 'class="library-hero"', 'class="library-toolbar"')) {
    if (-not $html.Contains($needle)) {
        throw "Library page template missing: $needle"
    }
}

foreach ($needle in @('openLibrary()', 'this.page = "library"', 'navActive', 'active: navActive')) {
    if (-not $js.Contains($needle) -and -not $html.Contains($needle)) {
        throw "Library navigation logic missing: $needle"
    }
}

foreach ($needle in @('.library-page', '.library-shell', '.library-hero', '.library-toolbar', '.steam-nav a.active')) {
    if (-not $css.Contains($needle)) {
        throw "Library page CSS missing: $needle"
    }
}

Write-Host 'Library page validation passed.'

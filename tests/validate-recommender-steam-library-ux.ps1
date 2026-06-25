$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root 'recommender_system'
$html = Get-Content (Join-Path $project 'frontend\index.html') -Raw -Encoding UTF8
$js = Get-Content (Join-Path $project 'frontend\app.js') -Raw -Encoding UTF8
$backend = Get-Content (Join-Path $project 'backend\services\steam_service.py') -Raw -Encoding UTF8

foreach ($needle in @('href="#library"', '@click.prevent="openLibrary"', 'id="library"', 'openLibrary()')) {
    if (-not $html.Contains($needle) -and -not $js.Contains($needle)) {
        throw "Steam library navigation marker missing: $needle"
    }
}

foreach ($needle in @('STEAM_WEB_API_KEY', 'status_code=400', 'Steam Web API Key')) {
    if (-not $backend.Contains($needle) -and -not $js.Contains($needle)) {
        throw "Steam sync error guidance missing: $needle"
    }
}

Write-Host 'Steam library UX validation passed.'

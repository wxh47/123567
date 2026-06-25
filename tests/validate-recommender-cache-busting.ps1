$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root 'recommender_system'
$html = Get-Content (Join-Path $project 'frontend\index.html') -Raw -Encoding UTF8
$backend = Get-Content (Join-Path $project 'backend\main.py') -Raw -Encoding UTF8

foreach ($needle in @('styles.css?v=', 'app.js?v=')) {
    if (-not $html.Contains($needle)) {
        throw "Frontend asset should have cache-busting version: $needle"
    }
}

foreach ($needle in @('@app.middleware("http")', 'Cache-Control', 'no-store')) {
    if (-not $backend.Contains($needle)) {
        throw "Backend should disable browser cache for frontend assets: $needle"
    }
}

Write-Host 'Frontend cache busting validation passed.'

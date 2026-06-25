$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root "recommender_system"
$html = Get-Content (Join-Path $project "frontend\index.html") -Raw -Encoding UTF8
$js = Get-Content (Join-Path $project "frontend\app.js") -Raw -Encoding UTF8

$jsMarkers = @(
    "loadSavedSession",
    "saveSession",
    "clearSavedSession",
    "localStorage",
    "steamApiKey",
    "steamLibrary",
    "this.saveSession()",
    "this.loadSavedSession()"
)

foreach ($needle in $jsMarkers) {
    if (-not $js.Contains($needle)) {
        throw "Persistent login JS marker missing: $needle"
    }
}

$htmlMarkers = @(
    "@click=`"logout`"",
    "class=`"logout-btn`""
)

foreach ($needle in $htmlMarkers) {
    if (-not $html.Contains($needle)) {
        throw "Logout UI marker missing: $needle"
    }
}

Write-Host "Persistent login validation passed."

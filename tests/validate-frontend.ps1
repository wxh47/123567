$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$indexPath = Join-Path $root "index.html"
$stylePath = Join-Path $root "styles.css"
$scriptPath = Join-Path $root "script.js"

foreach ($path in @($indexPath, $stylePath, $scriptPath)) {
    if (-not (Test-Path $path)) {
        throw "Missing required file: $path"
    }
}

$html = Get-Content -Raw $indexPath
$css = Get-Content -Raw $stylePath
$js = Get-Content -Raw $scriptPath

$requiredHtml = @(
    'id="overview"',
    'id="features"',
    'id="timeline"',
    'id="gallery"',
    'id="team"',
    'data-project-page="summer-term-showcase"'
)

foreach ($text in $requiredHtml) {
    if ($html -notmatch [regex]::Escape($text)) {
        throw "index.html is missing required text: $text"
    }
}

if ($css -notmatch "\.hero" -or $css -notmatch "\.timeline" -or $css -notmatch "\.member-grid") {
    throw "styles.css is missing core layout styles"
}

if ($js -notmatch "scrollIntoView" -or $js -notmatch "IntersectionObserver") {
    throw "script.js is missing expected page interactions"
}

Write-Host "Frontend validation passed."

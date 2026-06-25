$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root "recommender_system"
$frontend = Join-Path $project "frontend"
$html = Get-Content (Join-Path $frontend "index.html") -Raw -Encoding UTF8
$js = Get-Content (Join-Path $frontend "app.js") -Raw -Encoding UTF8
$css = Get-Content (Join-Path $frontend "styles.css") -Raw -Encoding UTF8

$communityPath = Join-Path $frontend "community.js"
$aiPath = Join-Path $frontend "ai-analysis.js"
if (-not (Test-Path $communityPath)) { throw "Missing frontend community.js" }
if (-not (Test-Path $aiPath)) { throw "Missing frontend ai-analysis.js" }

$community = Get-Content $communityPath -Raw -Encoding UTF8
$ai = Get-Content $aiPath -Raw -Encoding UTF8

foreach ($needle in @("window.COMMUNITY_CONFIG", "sections", "actions")) {
    if (-not $community.Contains($needle)) { throw "community.js missing marker: $needle" }
}

foreach ($needle in @("window.AI_ANALYSIS_CONFIG", "navLabel", "cards")) {
    if (-not $ai.Contains($needle)) { throw "ai-analysis.js missing marker: $needle" }
}

foreach ($needle in @("community.js?v=", "ai-analysis.js?v=", "page === 'community'", "page === 'ai-analysis'", "goAiAnalysis")) {
    if (-not $html.Contains($needle) -and -not $js.Contains($needle)) {
        throw "Frontend missing community/AI marker: $needle"
    }
}

foreach ($needle in @("{{ aiAnalysis.navLabel }}", "community-page", "ai-analysis-page")) {
    if (-not $html.Contains($needle)) { throw "Template missing marker: $needle" }
}

foreach ($needle in @(".community-page", ".ai-analysis-page", ".feature-grid")) {
    if (-not $css.Contains($needle)) { throw "CSS missing marker: $needle" }
}

Write-Host "Community and AI files validation passed."

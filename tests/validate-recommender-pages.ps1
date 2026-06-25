$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$frontend = Join-Path $root "recommender_system\frontend"
$html = Get-Content -Raw -Encoding UTF8 (Join-Path $frontend "index.html")
$js = Get-Content -Raw -Encoding UTF8 (Join-Path $frontend "app.js")
$css = Get-Content -Raw -Encoding UTF8 (Join-Path $frontend "styles.css")

foreach ($needle in @("v-if=""page === 'login'""", "class=""home-page""", "class=""modal-overlay""", "class=""detail-page-view""")) {
    if ($html -notmatch [regex]::Escape($needle)) {
        throw "HTML missing page marker: $needle"
    }
}

if ($html -notmatch 'class="[^"]*\blogin-page\b[^"]*"') {
    throw 'HTML missing page marker: class containing login-page'
}

foreach ($needle in @("hotTag", "personalRecommendations", "highScoreRecommendations", "currentPage", "pageSize", "goHome", "openDetail", "closeModal", "showModal", "recordDetailStay", "nextPage", "previousPage")) {
    if ($js -notmatch [regex]::Escape($needle)) {
        throw "JS missing page/recommendation logic: $needle"
    }
}

foreach ($needle in @(".login-page", ".login-card", ".home-page", ".pager", ".modal-overlay", ".modal-content-wrapper", ".detail-page-view", ".detail-hero")) {
    if ($css -notmatch [regex]::Escape($needle)) {
        throw "CSS missing page style: $needle"
    }
}

Write-Host "Recommender page flow validation passed."

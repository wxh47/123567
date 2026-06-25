$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$frontend = Join-Path $root "recommender_system\frontend"
$html = Get-Content -Raw -Encoding UTF8 (Join-Path $frontend "index.html")
$js = Get-Content -Raw -Encoding UTF8 (Join-Path $frontend "app.js")
$css = Get-Content -Raw -Encoding UTF8 (Join-Path $frontend "styles.css")

foreach ($needle in @("class=""client-bar""", "class=""store-tabs""", "class=""top-filters""", "class=""layout""", "class=""ranking-section""", "class=""recommend-grid""", "class=""deals-strip""", "id=""games""")) {
    if ($html -notmatch [regex]::Escape($needle)) {
        throw "HTML missing polished Steam marker: $needle"
    }
}

foreach ($needle in @("hotRanking", "personalRecommendations", "discountGames", "nextPage", "previousPage")) {
    if ($js -notmatch [regex]::Escape($needle)) {
        throw "JS missing polished Steam logic: $needle"
    }
}

foreach ($needle in @(".client-bar", ".store-tabs", ".top-filters", ".layout", ".ranking-section", ".recommend-grid", ".deals-strip", ".deal-card")) {
    if ($css -notmatch [regex]::Escape($needle)) {
        throw "CSS missing polished Steam style: $needle"
    }
}

Write-Host "Steam polished homepage validation passed."

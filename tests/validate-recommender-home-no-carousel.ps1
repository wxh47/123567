$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $root 'recommender_system\frontend'
$index = Get-Content (Join-Path $frontend 'index.html') -Raw -Encoding UTF8
$app = Get-Content (Join-Path $frontend 'app.js') -Raw -Encoding UTF8
$styles = Get-Content (Join-Path $frontend 'styles.css') -Raw -Encoding UTF8

$checks = @(
    @($index, 'featured-carousel', 'Homepage carousel should be removed from the template.'),
    @($index, 'promo-banner', 'New product festival banner should be removed from the template.'),
    @($app, 'carouselTimer', 'Carousel timer state should be removed.'),
    @($app, 'featuredGame', 'Featured carousel computed state should be removed.'),
    @($app, 'startFeaturedRotation', 'Carousel rotation method should be removed.'),
    @($styles, '.featured-carousel', 'Carousel CSS should be removed.'),
    @($styles, '.promo-banner', 'Promo banner CSS should be removed.')
)

foreach ($check in $checks) {
    if ($check[0].Contains($check[1])) {
        throw $check[2]
    }
}

Write-Host 'Homepage carousel and promo removal validation passed.'

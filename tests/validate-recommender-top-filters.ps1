$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $root 'recommender_system\frontend'
$index = Get-Content (Join-Path $frontend 'index.html') -Raw -Encoding UTF8
$styles = Get-Content (Join-Path $frontend 'styles.css') -Raw -Encoding UTF8

$requiredHtml = @(
    'class="top-filters"',
    'class="top-filter search-filter"',
    'class="top-filter"',
    'v-model="filters.tag"',
    'v-model="filters.price"',
    'v-model.number="filters.min_rating"',
    'v-model="hotTag"',
    'class="refresh-recommend"'
)

foreach ($needle in $requiredHtml) {
    if (-not $index.Contains($needle)) {
        throw "Top filter template missing: $needle"
    }
}

$removedHtml = @(
    'class="sidebar"',
    '<aside class="sidebar">'
)

foreach ($needle in $removedHtml) {
    if ($index.Contains($needle)) {
        throw "Sidebar filter should be removed: $needle"
    }
}

$requiredCss = @(
    '.top-filters',
    '.top-filter',
    '.search-filter',
    '.layout {',
    'grid-template-columns: 1fr;'
)

foreach ($needle in $requiredCss) {
    if (-not $styles.Contains($needle)) {
        throw "Top filter CSS missing: $needle"
    }
}

if ($styles.Contains('.sidebar')) {
    throw 'Sidebar CSS should be removed.'
}

Write-Host 'Top filter relocation validation passed.'

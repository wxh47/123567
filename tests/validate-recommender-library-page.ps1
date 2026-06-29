$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root 'recommender_system'
$html = Get-Content (Join-Path $project 'frontend\index.html') -Raw -Encoding UTF8
$js = Get-Content (Join-Path $project 'frontend\app.js') -Raw -Encoding UTF8
$css = Get-Content (Join-Path $project 'frontend\styles.css') -Raw -Encoding UTF8
$repo = Get-Content (Join-Path $project 'backend\repositories\game_repository.py') -Raw -Encoding UTF8
$coverServicePath = Join-Path $project 'backend\services\cover_service.py'
$coverService = if (Test-Path $coverServicePath) { Get-Content $coverServicePath -Raw -Encoding UTF8 } else { "" }

foreach ($needle in @("page === 'library'", 'class="library-page"', 'class="library-shell"', 'class="library-hero"', 'class="library-toolbar"')) {
    if (-not $html.Contains($needle)) {
        throw "Library page template missing: $needle"
    }
}

foreach ($needle in @('class="library-subnav"', 'libraryTab === ''home''', 'libraryTab === ''data''', 'class="library-home-grid"', 'class="library-home-card library-float-card"', 'library-card-overlay', 'class="library-install-state"', 'class="library-home-empty"')) {
    if (-not $html.Contains($needle)) {
        throw "Library home page template missing: $needle"
    }
}

if ($html.Contains('class="library-toolbar" v-if="libraryTab === ''data''"')) {
    throw "Library sync toolbar should stay visible on the library home page."
}

foreach ($needle in @('class="library-game-info"', 'class="library-playtime-row"', 'class="library-playtime-track"', 'class="library-playtime-bar"', 'class="library-achievements"')) {
    if (-not $html.Contains($needle)) {
        throw "Library game row detail missing: $needle"
    }
}

foreach ($needle in @('openLibrary()', 'this.page = "library"', 'navActive', 'active: navActive')) {
    if (-not $js.Contains($needle) -and -not $html.Contains($needle)) {
        throw "Library navigation logic missing: $needle"
    }
}

foreach ($needle in @('libraryPlaytimeBarStyle(game)', 'libraryTwoWeekHours(game)', 'libraryAchievementText(game)')) {
    if (-not $js.Contains($needle)) {
        throw "Library row helper missing: $needle"
    }
}

foreach ($needle in @('libraryTab: "home"', 'setLibraryTab(tab)', 'libraryInstallText(game)')) {
    if (-not $js.Contains($needle)) {
        throw "Library tab/helper missing: $needle"
    }
}

foreach ($needle in @('steamSyncSuccess', 'class="library-sync-success"', 'this.steamSyncSuccess = `')) {
    if (-not $html.Contains($needle) -and -not $js.Contains($needle)) {
        throw "Library sync completion feedback missing: $needle"
    }
}

foreach ($needle in @('.library-page', '.library-shell', '.library-hero', '.library-toolbar', '.steam-nav a.active')) {
    if (-not $css.Contains($needle)) {
        throw "Library page CSS missing: $needle"
    }
}

foreach ($needle in @('.library-game-info', '.library-playtime-row', '.library-playtime-track', '.library-playtime-bar', '.library-achievements')) {
    if (-not $css.Contains($needle)) {
        throw "Library game row CSS missing: $needle"
    }
}

foreach ($needle in @('.library-subnav', '.library-home-grid', '.library-home-card', '.library-home-card:hover', '.library-float-card', '.library-card-overlay', '.library-poster-wrap', '.library-install-state')) {
    if (-not $css.Contains($needle)) {
        throw "Library home page CSS missing: $needle"
    }
}

if (-not $css.Contains('.library-sync-success')) {
    throw "Library sync success CSS missing: .library-sync-success"
}

if (-not $css.Contains('.library-home-empty')) {
    throw "Library home empty state CSS missing: .library-home-empty"
}

foreach ($needle in @('SteamCoverService', 'ensure_library_cover', 'library_600x900.jpg', '_library.jpg', 'store_item_assets')) {
    if (-not $coverService.Contains($needle)) {
        throw "Steam cover crawler missing marker: $needle"
    }
}

foreach ($needle in @('cover_service.ensure_library_cover', '"library_cover_path": local.get("library_cover_path") or downloaded_library_cover_path')) {
    if (-not $repo.Contains($needle)) {
        throw "Repository missing Steam library cover completion marker: $needle"
    }
}

foreach ($needle in @('game.library_cover_path || game.cover_path', 'v-if="game.library_cover_path || game.cover_path"')) {
    if (-not $html.Contains($needle)) {
        throw "Library home should prefer vertical Steam library covers: $needle"
    }
}

Write-Host 'Library page validation passed.'

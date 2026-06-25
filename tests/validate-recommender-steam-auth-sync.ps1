$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root 'recommender_system'
$backend = Get-Content (Join-Path $project 'backend\main.py') -Raw -Encoding UTF8
$schemas = Get-Content (Join-Path $project 'backend\schemas.py') -Raw -Encoding UTF8
$steamService = Get-Content (Join-Path $project 'backend\services\steam_service.py') -Raw -Encoding UTF8
$repo = Get-Content (Join-Path $project 'backend\repositories\game_repository.py') -Raw -Encoding UTF8
$html = Get-Content (Join-Path $project 'frontend\index.html') -Raw -Encoding UTF8
$js = Get-Content (Join-Path $project 'frontend\app.js') -Raw -Encoding UTF8
$css = Get-Content (Join-Path $project 'frontend\styles.css') -Raw -Encoding UTF8
$readme = Get-Content (Join-Path $project 'README.md') -Raw -Encoding UTF8

foreach ($needle in @('/api/auth/steam/login', '/api/auth/steam/callback', '/api/steam/library/sync', 'RedirectResponse', 'SteamService')) {
    if (-not $backend.Contains($needle)) {
        throw "Backend missing Steam integration marker: $needle"
    }
}

foreach ($needle in @('SteamLibraryResponse', 'SteamOwnedGame')) {
    if (-not $schemas.Contains($needle)) {
        throw "Schemas missing Steam model: $needle"
    }
}

foreach ($needle in @('build_openid_redirect_url', 'verify_openid_response', 'sync_owned_games', 'STEAM_WEB_API_KEY', 'GetOwnedGames')) {
    if (-not $steamService.Contains($needle)) {
        throw "Steam service missing marker: $needle"
    }
}

foreach ($needle in @('merge_owned_games', 'playtime_forever')) {
    if (-not $repo.Contains($needle)) {
        throw "Repository missing Steam library merge logic: $needle"
    }
}

foreach ($needle in @('steam-login-btn', 'syncSteamLibrary', 'library-page', 'steamLibrary')) {
    if (-not $html.Contains($needle) -and -not $js.Contains($needle)) {
        throw "Frontend missing Steam sync marker: $needle"
    }
}

$callbackPattern = 'async consumeSteamCallback\(\)[\s\S]*?this\.page = "home";[\s\S]*?this\.saveSession\(\);[\s\S]*?await this\.syncSteamLibraryAfterSteamLogin\(\);'
if ($js -notmatch $callbackPattern) {
    throw 'Steam callback should stay on the home page and trigger Steam library sync through the first-login key flow.'
}

foreach ($needle in @('v-model="steamKeyDraft"', 'v-if="showSteamKeyModal"', 'submitSteamApiKey', 'syncSteamLibraryAfterSteamLogin', 'STEAM_KEY_STORAGE_KEY', 'localStorage.getItem(STEAM_KEY_STORAGE_KEY)', 'localStorage.setItem(STEAM_KEY_STORAGE_KEY', 'api_key: this.steamApiKey')) {
    if (-not $html.Contains($needle) -and -not $js.Contains($needle)) {
        throw "Frontend missing first-login Steam API key reuse marker: $needle"
    }
}

if ($js.Contains('window.prompt')) {
    throw 'Steam API key collection should use the in-page modal, not the browser prompt.'
}

if ($js.Contains('localStorage.removeItem(STEAM_KEY_STORAGE_KEY)')) {
    throw 'Logout should not clear the saved Steam API key.'
}

foreach ($needle in @('.library-page', '.library-hero', '.library-game-row', '.steam-login-btn')) {
    if (-not $css.Contains($needle)) {
        throw "CSS missing Steam sync style: $needle"
    }
}

foreach ($needle in @('STEAM_WEB_API_KEY', '/api/auth/steam/login', '/api/steam/library/sync')) {
    if (-not $readme.Contains($needle)) {
        throw "README missing Steam setup marker: $needle"
    }
}

Write-Host 'Steam auth and library sync validation passed.'

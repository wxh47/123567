$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root 'recommender_system'
$html = Get-Content (Join-Path $project 'frontend\index.html') -Raw -Encoding UTF8
$js = Get-Content (Join-Path $project 'frontend\app.js') -Raw -Encoding UTF8
$schemas = Get-Content (Join-Path $project 'backend\schemas.py') -Raw -Encoding UTF8
$main = Get-Content (Join-Path $project 'backend\main.py') -Raw -Encoding UTF8
$steam = Get-Content (Join-Path $project 'backend\services\steam_service.py') -Raw -Encoding UTF8

foreach ($needle in @('v-model="steamApiKey"', 'type="password"', 'class="steam-key-row"')) {
    if (-not $html.Contains($needle)) {
        throw "Frontend missing Steam key input marker: $needle"
    }
}

foreach ($needle in @('steamApiKey', 'JSON.stringify({ api_key: this.steamApiKey })', 'Content-Type')) {
    if (-not $js.Contains($needle)) {
        throw "Frontend missing Steam key sync marker: $needle"
    }
}

foreach ($needle in @('SteamLibrarySyncRequest', 'api_key')) {
    if (-not $schemas.Contains($needle) -and -not $main.Contains($needle)) {
        throw "Backend missing Steam key request marker: $needle"
    }
}

foreach ($needle in @('api_key_override', 'key = api_key_override or self.api_key')) {
    if (-not $steam.Contains($needle)) {
        throw "Steam service missing frontend key override marker: $needle"
    }
}

Write-Host 'Frontend Steam API key validation passed.'

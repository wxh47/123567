$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$project = Join-Path $root 'recommender_system'
$html = Get-Content (Join-Path $project 'frontend\index.html') -Raw -Encoding UTF8
$js = Get-Content (Join-Path $project 'frontend\app.js') -Raw -Encoding UTF8
$css = Get-Content (Join-Path $project 'frontend\styles.css') -Raw -Encoding UTF8

foreach ($needle in @('loginError', 'loginLoading', 'class="login-error"', ':disabled="loginLoading"')) {
    if (-not $html.Contains($needle) -and -not $js.Contains($needle)) {
        throw "Login resilience marker missing: $needle"
    }
}

foreach ($needle in @('try {', 'catch (error)', 'normalizeUser', 'FastAPI')) {
    if (-not $js.Contains($needle)) {
        throw "Login JS should handle failures: $needle"
    }
}

if (-not $css.Contains('.login-error')) {
    throw 'Login error style missing.'
}

Write-Host 'Login resilience validation passed.'

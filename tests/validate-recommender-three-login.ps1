$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $root "recommender_system\frontend"
$indexPath = Join-Path $frontend "index.html"
$stylesPath = Join-Path $frontend "styles.css"
$scriptPath = Join-Path $frontend "three-login.js"
$assetPath = Join-Path $frontend "assets\three-login-hero.png"

$index = Get-Content -LiteralPath $indexPath -Raw
$styles = Get-Content -LiteralPath $stylesPath -Raw

if (-not (Test-Path -LiteralPath $assetPath)) {
  throw "Missing migrated three demo hero asset: $assetPath"
}

if (-not (Test-Path -LiteralPath $scriptPath)) {
  throw "Missing login scene script: $scriptPath"
}

foreach ($needle in @(
  "three-login-page",
  "webgl-container",
  "ui-layer",
  "login-wrapper",
  "panel-login",
  "btn-login",
  "btn-guest",
  "three-login.js?v="
)) {
  if ($index -notlike "*$needle*") {
    throw "index.html does not contain expected login marker: $needle"
  }
}

foreach ($needle in @(
  ".three-login-page",
  "#webgl-container",
  "#ui-layer",
  ".nav-item",
  "#panel-login",
  "#floating-tooltip"
)) {
  if ($styles -notlike "*$needle*") {
    throw "styles.css does not contain expected login style: $needle"
  }
}

Write-Host "Three demo login integration structure looks good."

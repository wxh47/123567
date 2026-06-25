$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $root "recommender_system\frontend"
$index = Get-Content (Join-Path $frontend "index.html") -Raw -Encoding UTF8
$app = Get-Content (Join-Path $frontend "app.js") -Raw -Encoding UTF8
$styles = Get-Content (Join-Path $frontend "styles.css") -Raw -Encoding UTF8

function Assert-Contains {
    param(
        [string]$Content,
        [string]$Pattern,
        [string]$Message
    )

    if ($Content -notmatch [regex]::Escape($Pattern)) {
        throw $Message
    }
}

Assert-Contains $index 'class="detail-main-row"' "Detail page should use a main row for image and information."
Assert-Contains $index 'class="detail-media"' "Detail page should wrap the image in a media panel."
Assert-Contains $index 'class="detail-info-panel"' "Detail page should place description and facts in a right information panel."
Assert-Contains $index 'class="description-text"' "Detail description should have a dedicated collapsible text block."
Assert-Contains $index '@click="toggleDescription"' "Long descriptions should expose an expand/collapse button."
Assert-Contains $index 'class="reviews-section"' "Reviews should be moved into their own section below the hero."

Assert-Contains $app 'descriptionExpanded' "Vue state should track whether the long description is expanded."
Assert-Contains $app 'descriptionText()' "Vue computed state should normalize the selected game description."
Assert-Contains $app 'isDescriptionLong()' "Vue computed state should detect long descriptions."
Assert-Contains $app 'toggleDescription()' "Vue methods should toggle description expansion."
Assert-Contains $app 'formatReviewDate(timestamp)' "Vue methods should format review timestamps."

Assert-Contains $styles '.detail-main-row' "CSS should define the detail main row."
Assert-Contains $styles '.detail-media img' "CSS should target the detail image inside the media panel."
Assert-Contains $styles 'object-fit: contain' "Detail image should use object-fit: contain so the full cover is visible."
Assert-Contains $styles '.detail-info-panel' "CSS should define the right detail information panel."
Assert-Contains $styles '.description-text.collapsed' "CSS should visually collapse long descriptions."
Assert-Contains $styles '.description-toggle' "CSS should style the expand/collapse control."
Assert-Contains $styles '.reviews-section' "CSS should style the reviews section below the hero."
Assert-Contains $styles '.review-card' "CSS should style review cards."

Write-Host "Detail layout validation passed."

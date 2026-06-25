$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$project = Join-Path $root "recommender_system"

$requiredFiles = @(
    "backend\main.py",
    "backend\repositories\game_repository.py",
    "backend\services\recommendation_service.py",
    "backend\services\event_pipeline.py",
    "backend\services\graph_engine.py",
    "backend\schemas.py",
    "backend\requirements.txt",
    "frontend\index.html",
    "frontend\app.js",
    "frontend\styles.css",
    "infra\nginx.conf",
    "infra\consul-services.json",
    "infra\debezium-mysql-connector.json",
    "infra\docker-compose.architecture.yml",
    "jobs\spark_train_recommendations.py",
    "README.md"
)

foreach ($relative in $requiredFiles) {
    $path = Join-Path $project $relative
    if (-not (Test-Path -LiteralPath $path)) {
        throw "Missing required file: $relative"
    }
}

$backend = Get-Content -Raw -Encoding UTF8 (Join-Path $project "backend\main.py")
$frontend = Get-Content -Raw -Encoding UTF8 (Join-Path $project "frontend\app.js")
$repo = Get-Content -Raw -Encoding UTF8 (Join-Path $project "backend\repositories\game_repository.py")
$recommendation = Get-Content -Raw -Encoding UTF8 (Join-Path $project "backend\services\recommendation_service.py")
$pipeline = Get-Content -Raw -Encoding UTF8 (Join-Path $project "backend\services\event_pipeline.py")
$spark = Get-Content -Raw -Encoding UTF8 (Join-Path $project "jobs\spark_train_recommendations.py")

foreach ($needle in @("FastAPI", "/api/games", "/api/games/{appid}", "/api/recommendations", "/api/events", "/api/purchase")) {
    if ($backend -notmatch [regex]::Escape($needle)) {
        throw "Backend missing $needle"
    }
}

foreach ($needle in @("DATA_DIR", 'app.mount("/data"')) {
    if ($backend -notmatch [regex]::Escape($needle)) {
        throw "Backend missing static data mount: $needle"
    }
}

foreach ($needle in @("Vue.createApp", "trackEvent", "recommendations", "selectGame", "rating", "assetUrl")) {
    if ($frontend -notmatch [regex]::Escape($needle)) {
        throw "Frontend missing $needle"
    }
}

foreach ($needle in @("steam_1000", "games.json", "list_games", "get_game")) {
    if ($repo -notmatch [regex]::Escape($needle)) {
        throw "Repository missing $needle"
    }
}

foreach ($needle in @("recommend_for_user", "similar_games", "tags", "positive_percent")) {
    if ($recommendation -notmatch [regex]::Escape($needle)) {
        throw "Recommendation service missing $needle"
    }
}

foreach ($needle in @("Kafka", "events.log", "batch")) {
    if ($pipeline -notmatch [regex]::Escape($needle)) {
        throw "Event pipeline missing $needle"
    }
}

foreach ($needle in @("ALS", "Spark", "Neo4j", "similarity_edges")) {
    if ($spark -notmatch [regex]::Escape($needle)) {
        throw "Spark job missing $needle"
    }
}

Write-Host "Recommender system structure validation passed."

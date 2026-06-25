import argparse
import html
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUTPUT_DIR = ROOT / "data" / "steam_1000"
COVER_DIR = OUTPUT_DIR / "covers"
JSON_PATH = OUTPUT_DIR / "games.json"
PROGRESS_PATH = OUTPUT_DIR / "progress.json"
APP_LIST_PATH = OUTPUT_DIR / "app_list.json"
DATA_JS_PATH = ROOT / "steam_1000_data.js"

TARGET_COUNT = 1000
USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36"
)


SEED_APP_IDS = [
    730,
    570,
    578080,
    271590,
    1172470,
    1091500,
    1245620,
    292030,
    413150,
    1086940,
]


def request(url):
    return urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.7",
        },
    )


def open_with_retry(url, timeout=30, retries=3):
    for attempt in range(retries):
        try:
            return urllib.request.urlopen(request(url), timeout=timeout)
        except urllib.error.HTTPError as exc:
            if exc.code == 429 and attempt < retries - 1:
                wait_seconds = 8 * (attempt + 1)
                print(f"[rate-limit] waiting {wait_seconds}s for {url}")
                time.sleep(wait_seconds)
                continue
            raise


def fetch_json(url, timeout=30):
    with open_with_retry(url, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8"))


def fetch_text(url, timeout=30):
    with open_with_retry(url, timeout=timeout) as response:
        return response.read().decode("utf-8", errors="replace")


def fetch_bytes(url, timeout=30):
    with open_with_retry(url, timeout=timeout) as response:
        return response.read()


def clean_text(value):
    text = html.unescape(str(value or ""))
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def load_json(path, default):
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return default


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def save_outputs(games, progress):
    write_json(JSON_PATH, games)
    write_json(PROGRESS_PATH, progress)
    DATA_JS_PATH.write_text(
        "window.STEAM_1000_GAMES = " + json.dumps(games, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )


def get_app_list():
    cached = load_json(APP_LIST_PATH, [])
    if len(cached) >= 5000:
        return cached

    payload = fetch_json("https://steamspy.com/api.php?request=all")
    normalized = [
        {
            "appid": int(app_id),
            "name": item.get("name", ""),
            "positive": int(item.get("positive") or 0),
            "negative": int(item.get("negative") or 0),
        }
        for app_id, item in payload.items()
        if str(app_id).isdigit() and item.get("name")
    ]
    normalized.sort(key=lambda item: item["positive"] + item["negative"], reverse=True)

    seen = {item["appid"] for item in normalized}
    for start in range(0, 5000, 100):
        query = urllib.parse.urlencode(
            {
                "query": "",
                "start": start,
                "count": 100,
                "dynamic_data": "",
                "sort_by": "_ASC",
                "snr": "1_7_7_230_7",
                "infinite": 1,
            }
        )
        try:
            page = fetch_json(f"https://store.steampowered.com/search/results/?{query}")
        except Exception:
            continue

        html_content = page.get("results_html", "")
        for app_id in re.findall(r'data-ds-appid="(\d+)"', html_content):
            app_id = int(app_id)
            if app_id not in seen:
                seen.add(app_id)
                normalized.append({"appid": app_id, "name": "", "positive": 0, "negative": 0})
        time.sleep(0.05)

    write_json(APP_LIST_PATH, normalized)
    return normalized


def get_app_details(app_id):
    query = urllib.parse.urlencode({"appids": app_id, "l": "schinese", "cc": "cn"})
    payload = fetch_json(f"https://store.steampowered.com/api/appdetails?{query}")
    entry = payload.get(str(app_id), {})
    if not entry.get("success"):
        return None

    data = entry.get("data") or {}
    if data.get("type") != "game":
        return None

    if not data.get("header_image") or not data.get("name"):
        return None

    price = data.get("price_overview") or {}
    release = data.get("release_date") or {}
    genres = [item.get("description", "") for item in data.get("genres", []) if item.get("description")]
    categories = [item.get("description", "") for item in data.get("categories", []) if item.get("description")]

    return {
        "appid": app_id,
        "name": data.get("name", f"App {app_id}"),
        "short_description": clean_text(data.get("short_description")),
        "detailed_description": clean_text(data.get("about_the_game")),
        "cover_url": data.get("header_image", ""),
        "steam_url": f"https://store.steampowered.com/app/{app_id}/",
        "developers": data.get("developers") or [],
        "publishers": data.get("publishers") or [],
        "release_date": release.get("date", ""),
        "price": {
            "is_free": bool(data.get("is_free")),
            "currency": price.get("currency", "CNY" if data.get("is_free") else ""),
            "initial": price.get("initial", 0),
            "final": price.get("final", 0),
            "discount_percent": price.get("discount_percent", 0),
            "final_formatted": "免费" if data.get("is_free") else price.get("final_formatted", "暂无价格"),
            "initial_formatted": price.get("initial_formatted", ""),
        },
        "genres": genres,
        "categories": categories,
    }


def get_tags(app_id, fallback_tags):
    tags = []
    for tag in fallback_tags:
        if tag and tag not in tags:
            tags.append(tag)
    return tags[:10] or ["未分类"]


def fetch_reviews(app_id, language):
    query = urllib.parse.urlencode(
        {
            "json": 1,
            "filter": "recent",
            "language": language,
            "review_type": "all",
            "purchase_type": "all",
            "num_per_page": 10,
        }
    )
    return fetch_json(f"https://store.steampowered.com/appreviews/{app_id}?{query}")


def get_reviews_and_rating(app_id):
    payload = fetch_reviews(app_id, "schinese")
    reviews = payload.get("reviews", [])
    if len(reviews) < 10:
        payload = fetch_reviews(app_id, "all")
        reviews = payload.get("reviews", [])

    summary = payload.get("query_summary", {})
    total = int(summary.get("total_reviews") or 0)
    positive = int(summary.get("total_positive") or 0)
    positive_percent = round(positive / total * 100) if total else None

    normalized = []
    for review in reviews[:10]:
        normalized.append(
            {
                "text": clean_text(review.get("review")),
                "recommended": bool(review.get("voted_up")),
                "language": review.get("language", ""),
                "votes_up": int(review.get("votes_up") or 0),
                "timestamp_created": int(review.get("timestamp_created") or 0),
            }
        )

    while len(normalized) < 10:
        normalized.append(
            {
                "text": "该游戏暂未抓取到足够评论。",
                "recommended": None,
                "language": "none",
                "votes_up": 0,
                "timestamp_created": 0,
            }
        )

    return {
        "rating": {
            "summary": summary.get("review_score_desc") or "暂无评分",
            "total_reviews": total,
            "total_positive": positive,
            "positive_percent": positive_percent,
        },
        "reviews": normalized,
    }


def download_cover(app_id, url):
    suffix = Path(urllib.parse.urlparse(url).path).suffix or ".jpg"
    cover_path = COVER_DIR / f"{app_id}{suffix}"
    if not cover_path.exists():
        cover_path.write_bytes(fetch_bytes(url))
    return cover_path.relative_to(ROOT).as_posix()


def crawl_one(app_id):
    details = get_app_details(app_id)
    if not details:
        return None

    review_data = get_reviews_and_rating(app_id)
    fallback_tags = details["genres"] + details["categories"]
    tags = get_tags(app_id, fallback_tags)
    cover_path = download_cover(app_id, details["cover_url"])

    return {
        **details,
        **review_data,
        "tags": tags,
        "cover_path": cover_path,
    }


def candidate_app_ids():
    apps = get_app_list()
    app_ids = []
    seen = set()
    for app_id in SEED_APP_IDS + [item["appid"] for item in apps]:
        if app_id not in seen:
            seen.add(app_id)
            app_ids.append(app_id)
    return app_ids


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--target", type=int, default=TARGET_COUNT)
    parser.add_argument("--delay", type=float, default=0.18)
    parser.add_argument("--save-every", type=int, default=10)
    args = parser.parse_args()

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    COVER_DIR.mkdir(parents=True, exist_ok=True)

    games = load_json(JSON_PATH, [])
    progress = load_json(PROGRESS_PATH, {"scanned_appids": [], "failed_appids": []})
    existing_appids = {int(game["appid"]) for game in games}
    scanned_appids = {int(appid) for appid in progress.get("scanned_appids", [])}
    failed_appids = {int(appid) for appid in progress.get("failed_appids", [])}

    print(f"Loaded {len(games)} existing games")

    for app_id in candidate_app_ids():
        if len(games) >= args.target:
            break

        if app_id in existing_appids or app_id in scanned_appids:
            continue

        scanned_appids.add(app_id)
        try:
            game = crawl_one(app_id)
            if game:
                games.append(game)
                existing_appids.add(app_id)
                print(f"[{len(games)}/{args.target}] saved {app_id} {game['name']}")
            else:
                print(f"[skip] {app_id}")
        except Exception as exc:
            failed_appids.add(app_id)
            print(f"[error] {app_id}: {exc}")

        if len(games) % args.save_every == 0 or len(games) >= args.target:
            save_outputs(games, {"scanned_appids": sorted(scanned_appids), "failed_appids": sorted(failed_appids)})

        time.sleep(args.delay)

    save_outputs(games[: args.target], {"scanned_appids": sorted(scanned_appids), "failed_appids": sorted(failed_appids)})
    print(f"Finished with {min(len(games), args.target)} games")
    print(f"Wrote {JSON_PATH}")
    print(f"Wrote {DATA_JS_PATH}")


if __name__ == "__main__":
    main()

import html
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUTPUT_DIR = ROOT / "data" / "steam_sample_10"
COVER_DIR = OUTPUT_DIR / "covers"
JSON_PATH = OUTPUT_DIR / "games.json"
DATA_JS_PATH = ROOT / "steam_sample_data.js"

APP_IDS = [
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

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36"
)


def request(url, timeout=30):
    return urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.7",
        },
    )


def fetch_json(url, timeout=30):
    with urllib.request.urlopen(request(url), timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8"))


def fetch_text(url, timeout=30):
    with urllib.request.urlopen(request(url), timeout=timeout) as response:
        return response.read().decode("utf-8", errors="replace")


def fetch_bytes(url, timeout=30):
    with urllib.request.urlopen(request(url), timeout=timeout) as response:
        return response.read()


def clean_text(value):
    text = html.unescape(str(value or ""))
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def get_app_details(app_id):
    query = urllib.parse.urlencode({"appids": app_id, "l": "schinese", "cc": "cn"})
    payload = fetch_json(f"https://store.steampowered.com/api/appdetails?{query}")
    entry = payload.get(str(app_id), {})
    if not entry.get("success"):
        raise RuntimeError(f"appdetails failed for {app_id}")

    data = entry["data"]
    price = data.get("price_overview") or {}
    release = data.get("release_date") or {}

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
        "genres": [item.get("description", "") for item in data.get("genres", []) if item.get("description")],
        "categories": [item.get("description", "") for item in data.get("categories", []) if item.get("description")],
    }


def get_tags(app_id, fallback_tags):
    try:
        page = fetch_text(f"https://store.steampowered.com/app/{app_id}/?l=schinese")
    except urllib.error.URLError:
        return fallback_tags[:8]

    tags = []
    for match in re.findall(r'<a[^>]*class="[^"]*app_tag[^"]*"[^>]*>(.*?)</a>', page, flags=re.S):
        tag = clean_text(match)
        if tag and tag not in tags and tag != "+":
            tags.append(tag)

    merged = tags + [tag for tag in fallback_tags if tag not in tags]
    return merged[:10]


def get_reviews_and_rating(app_id):
    query = urllib.parse.urlencode(
        {
            "json": 1,
            "filter": "recent",
            "language": "schinese",
            "review_type": "all",
            "purchase_type": "all",
            "num_per_page": 10,
        }
    )
    payload = fetch_json(f"https://store.steampowered.com/appreviews/{app_id}?{query}")
    reviews = payload.get("reviews", [])

    if len(reviews) < 10:
        fallback_query = urllib.parse.urlencode(
            {
                "json": 1,
                "filter": "recent",
                "language": "all",
                "review_type": "all",
                "purchase_type": "all",
                "num_per_page": 10,
            }
        )
        payload = fetch_json(f"https://store.steampowered.com/appreviews/{app_id}?{fallback_query}")
        reviews = payload.get("reviews", [])

    summary = payload.get("query_summary", {})
    total = int(summary.get("total_reviews") or 0)
    positive = int(summary.get("total_positive") or 0)
    positive_percent = round(positive / total * 100) if total else None

    normalized_reviews = []
    for review in reviews[:10]:
        normalized_reviews.append(
            {
                "text": clean_text(review.get("review")),
                "recommended": bool(review.get("voted_up")),
                "language": review.get("language", ""),
                "votes_up": int(review.get("votes_up") or 0),
                "timestamp_created": int(review.get("timestamp_created") or 0),
            }
        )

    while len(normalized_reviews) < 10:
        normalized_reviews.append(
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
        "reviews": normalized_reviews,
    }


def download_cover(app_id, url):
    if not url:
        return ""

    suffix = Path(urllib.parse.urlparse(url).path).suffix or ".jpg"
    cover_path = COVER_DIR / f"{app_id}{suffix}"
    cover_path.write_bytes(fetch_bytes(url))
    return cover_path.relative_to(ROOT).as_posix()


def crawl_one(app_id):
    details = get_app_details(app_id)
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


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    COVER_DIR.mkdir(parents=True, exist_ok=True)

    games = []
    for index, app_id in enumerate(APP_IDS, 1):
        print(f"[{index}/{len(APP_IDS)}] Crawling {app_id}")
        games.append(crawl_one(app_id))
        time.sleep(0.35)

    JSON_PATH.write_text(json.dumps(games, ensure_ascii=False, indent=2), encoding="utf-8")
    DATA_JS_PATH.write_text(
        "window.STEAM_SAMPLE_GAMES = " + json.dumps(games, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )

    print(f"Wrote {JSON_PATH}")
    print(f"Wrote {DATA_JS_PATH}")


if __name__ == "__main__":
    main()

import html
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUTPUT_DIR = ROOT / "data" / "steam_games"
COVER_DIR = OUTPUT_DIR / "covers"
JSON_PATH = OUTPUT_DIR / "steam_games.json"
HTML_PATH = ROOT / "steam_games.html"

APP_IDS = [
    730,      # Counter-Strike 2
    570,      # Dota 2
    578080,   # PUBG: BATTLEGROUNDS
    271590,   # Grand Theft Auto V Legacy
    1172470,  # Apex Legends
    1091500,  # Cyberpunk 2077
    1245620,  # ELDEN RING
    292030,   # The Witcher 3: Wild Hunt
    413150,   # Stardew Valley
    1086940,  # Baldur's Gate 3
]


def fetch_json(url, timeout=20):
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/125.0 Safari/537.36"
            )
        },
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8"))


def fetch_bytes(url, timeout=30):
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.read()


def get_app_details(app_id):
    query = urllib.parse.urlencode(
        {
            "appids": app_id,
            "l": "schinese",
            "cc": "cn",
        }
    )
    payload = fetch_json(f"https://store.steampowered.com/api/appdetails?{query}")
    entry = payload.get(str(app_id), {})
    if not entry.get("success"):
        raise RuntimeError(f"Steam appdetails failed for {app_id}")
    data = entry["data"]
    return {
        "appid": app_id,
        "name": data.get("name", f"App {app_id}"),
        "short_description": data.get("short_description", "").strip(),
        "cover_url": data.get("header_image", ""),
        "steam_url": f"https://store.steampowered.com/app/{app_id}/",
    }


def get_one_review(app_id):
    base_params = {
        "json": 1,
        "filter": "recent",
        "review_type": "all",
        "purchase_type": "all",
        "num_per_page": 1,
    }
    for language in ("schinese", "all"):
        params = dict(base_params, language=language)
        query = urllib.parse.urlencode(params)
        payload = fetch_json(f"https://store.steampowered.com/appreviews/{app_id}?{query}")
        reviews = payload.get("reviews", [])
        if reviews:
            review = reviews[0]
            return {
                "review": review.get("review", "").strip(),
                "recommended": bool(review.get("voted_up")),
                "language": language,
            }
    return {
        "review": "暂未抓取到可展示评论。",
        "recommended": None,
        "language": "none",
    }


def download_cover(app_id, cover_url):
    if not cover_url:
        return ""
    extension = Path(urllib.parse.urlparse(cover_url).path).suffix or ".jpg"
    cover_path = COVER_DIR / f"{app_id}{extension}"
    cover_path.write_bytes(fetch_bytes(cover_url))
    return cover_path.relative_to(ROOT).as_posix()


def build_html(games):
    cards = []
    for game in games:
        status = "推荐" if game["recommended"] else "不推荐" if game["recommended"] is False else "暂无态度"
        cards.append(
            f"""
        <article class="game-card">
          <img src="{html.escape(game['cover_path'])}" alt="{html.escape(game['name'])} 封面">
          <div class="game-body">
            <div class="game-title-row">
              <h2>{html.escape(game['name'])}</h2>
              <span>{html.escape(status)}</span>
            </div>
            <p class="desc">{html.escape(game['short_description'])}</p>
            <blockquote>{html.escape(game['review'])}</blockquote>
            <a href="{html.escape(game['steam_url'])}" target="_blank" rel="noreferrer">打开 Steam 页面</a>
          </div>
        </article>"""
        )

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Steam 游戏爬取结果</title>
  <style>
    * {{ box-sizing: border-box; }}
    body {{
      margin: 0;
      background: #f5f7fa;
      color: #17212b;
      font-family: "Microsoft YaHei", Arial, sans-serif;
      line-height: 1.6;
    }}
    header {{
      padding: 42px 6vw 24px;
      background: #17212b;
      color: #fff;
    }}
    header h1 {{
      margin: 0 0 8px;
      font-size: clamp(30px, 5vw, 54px);
      letter-spacing: 0;
    }}
    header p {{ margin: 0; color: #c9d3df; }}
    main {{
      display: grid;
      gap: 18px;
      padding: 28px 6vw 48px;
    }}
    .game-card {{
      display: grid;
      grid-template-columns: 320px 1fr;
      overflow: hidden;
      border: 1px solid #dde4ec;
      border-radius: 8px;
      background: #fff;
      box-shadow: 0 12px 30px rgba(23, 33, 43, 0.08);
    }}
    .game-card img {{
      width: 100%;
      height: 100%;
      min-height: 180px;
      object-fit: cover;
      background: #dde4ec;
    }}
    .game-body {{ padding: 22px; min-width: 0; }}
    .game-title-row {{
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 10px;
    }}
    h2 {{ margin: 0; font-size: 24px; letter-spacing: 0; }}
    .game-title-row span {{
      flex: 0 0 auto;
      border-radius: 8px;
      background: #e7f2f1;
      color: #0f5e5d;
      padding: 5px 10px;
      font-weight: 700;
      font-size: 14px;
    }}
    .desc {{ margin: 0 0 14px; color: #4f5d6b; }}
    blockquote {{
      margin: 0 0 14px;
      border-left: 4px solid #1f8a83;
      padding: 8px 0 8px 14px;
      color: #2a3642;
      background: #f7f8fa;
    }}
    a {{ color: #1f6fbd; font-weight: 700; text-decoration: none; }}
    @media (max-width: 760px) {{
      .game-card {{ grid-template-columns: 1fr; }}
    }}
  </style>
</head>
<body>
  <header>
    <h1>Steam 游戏爬取结果</h1>
    <p>共抓取 {len(games)} 个游戏，每个包含封面、简介和一条 Steam 评论。</p>
  </header>
  <main>
    {''.join(cards)}
  </main>
</body>
</html>
"""


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    COVER_DIR.mkdir(parents=True, exist_ok=True)

    games = []
    for index, app_id in enumerate(APP_IDS, start=1):
        print(f"[{index}/{len(APP_IDS)}] Fetching app {app_id}...")
        details = get_app_details(app_id)
        review = get_one_review(app_id)
        cover_path = download_cover(app_id, details["cover_url"])
        games.append({**details, **review, "cover_path": cover_path})
        time.sleep(0.4)

    JSON_PATH.write_text(json.dumps(games, ensure_ascii=False, indent=2), encoding="utf-8")
    HTML_PATH.write_text(build_html(games), encoding="utf-8")
    print(f"Wrote {JSON_PATH}")
    print(f"Wrote {HTML_PATH}")


if __name__ == "__main__":
    try:
        main()
    except urllib.error.HTTPError as exc:
        raise SystemExit(f"HTTP error {exc.code}: {exc.reason}") from exc
    except urllib.error.URLError as exc:
        raise SystemExit(f"Network error: {exc.reason}") from exc

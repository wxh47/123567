import time
import uuid
from pathlib import Path
from typing import Optional
from urllib.parse import urlencode

from fastapi import FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from repositories.game_repository import get_game_repository
from schemas import EventBatch, LoginRequest, LoginResponse, PurchaseRequest, PurchaseResponse, RecommendationResponse, SteamLibraryResponse, SteamLibrarySyncRequest, SteamProfileRequest
from services.community_store import CommunityStore
from services.event_pipeline import EventPipeline
from services.recommendation_service import RecommendationService
from services.steam_service import SteamService
from services.user_analysis import UserAnalysis


app = FastAPI(title="Steam Game Recommendation API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def disable_frontend_cache(request: Request, call_next):
    response = await call_next(request)
    path = request.url.path
    if path == "/" or path.endswith((".html", ".js", ".css")):
        response.headers["Cache-Control"] = "no-store"
    return response

repo = get_game_repository()
events = EventPipeline()
community_store = CommunityStore()
recommendations = RecommendationService(repo, events)
steam = SteamService()
analysis = UserAnalysis(repo, events)
FRONTEND_DIR = Path(__file__).resolve().parents[1] / "frontend"
DATA_DIR = Path(__file__).resolve().parents[2] / "data"


def require_token(authorization: Optional[str]) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    return authorization.removeprefix("Bearer ").strip()


@app.get("/health")
def health():
    return {"status": "ok", "games": len(repo.all_games())}


@app.post("/api/login", response_model=LoginResponse)
def login(payload: LoginRequest):
    user_id = payload.username.strip().lower().replace(" ", "_")
    return LoginResponse(token=f"demo-token-{user_id}", user_id=user_id)


@app.get("/api/auth/steam/login")
def steam_login():
    return RedirectResponse(steam.build_openid_redirect_url())


@app.get("/api/auth/steam/callback")
def steam_callback(request: Request):
    steam_id = steam.verify_openid_response(request)
    token = f"steam-token-{steam_id}"
    query = urlencode({"steam_id": steam_id, "token": token, "auth_provider": "steam"})
    return RedirectResponse(f"/?{query}")


@app.get("/api/games")
def list_games(
    q: str = "",
    tag: str = "",
    price: str = "",
    min_rating: int = Query(default=0, ge=0, le=100),
    limit: int = Query(default=40, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    return repo.list_games(q=q, tag=tag, price=price, min_rating=min_rating, limit=limit, offset=offset)


@app.get("/api/tags")
def list_tags():
    return {"items": repo.tags()}


@app.post("/api/steam/library/sync", response_model=SteamLibraryResponse)
def sync_steam_library(payload: SteamLibrarySyncRequest, authorization: Optional[str] = Header(default=None)):
    token = require_token(authorization)
    if not token.startswith("steam-token-"):
        raise HTTPException(status_code=403, detail="Steam login is required before syncing your Steam library")

    steam_id = token.removeprefix("steam-token-")
    raw = steam.sync_owned_games(steam_id, api_key_override=(payload.api_key or "").strip())
    achievements_by_appid = {}
    items = repo.merge_owned_games(raw["owned_games"], achievements_by_appid=achievements_by_appid)
    matched = [item for item in items if item.get("matched_local_data")]
    total_playtime_hours = round(sum(item.get("playtime_forever", 0) for item in items) / 60, 1)

    events.publish_batch([
        {
            "user_id": f"steam_{steam_id}",
            "appid": item["appid"],
            "event_type": "library_sync",
            "value": item.get("playtime_hours", 0),
            "payload": {
                "playtime_forever": item.get("playtime_forever", 0),
                "achievements_unlocked": item.get("achievements_unlocked"),
                "achievements_total": item.get("achievements_total"),
                "matched_local_data": item.get("matched_local_data", False),
            },
        }
        for item in items[:500]
    ])

    return SteamLibraryResponse(
        steam_id=steam_id,
        game_count=raw["game_count"],
        matched_count=len(matched),
        total_playtime_hours=total_playtime_hours,
        items=items,
    )


@app.post("/api/steam/profile")
def get_steam_profile(payload: SteamProfileRequest, authorization: Optional[str] = Header(default=None)):
    token = require_token(authorization)
    if not token.startswith("steam-token-"):
        raise HTTPException(status_code=403, detail="Steam login is required before loading your profile")

    steam_id = token.removeprefix("steam-token-")
    profile = steam.get_player_summary(steam_id, api_key_override=(payload.api_key or "").strip())
    return {
        "steamid": profile.get("steamid") or steam_id,
        "personaname": profile.get("personaname") or f"steam_{steam_id}",
        "profileurl": profile.get("profileurl") or "",
        "avatar": profile.get("avatar") or "",
        "avatarmedium": profile.get("avatarmedium") or "",
        "avatarfull": profile.get("avatarfull") or "",
        "personastate": int(profile.get("personastate") or 0),
        "communityvisibilitystate": int(profile.get("communityvisibilitystate") or 0),
        "lastlogoff": profile.get("lastlogoff"),
        "realname": profile.get("realname") or "",
        "loccountrycode": profile.get("loccountrycode") or "",
    }


@app.get("/api/games/{appid}")
def get_game(appid: int):
    game = repo.get_game(appid)
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    return game


@app.get("/api/recommendations", response_model=RecommendationResponse)
def get_recommendations(
    user_id: str = "guest",
    appid: Optional[int] = None,
    limit: int = Query(default=12, ge=1, le=50),
):
    items = recommendations.recommend_for_user(user_id=user_id, appid=appid, limit=limit)
    return RecommendationResponse(user_id=user_id, items=items)


@app.post("/api/events")
def ingest_events(payload: EventBatch, authorization: Optional[str] = Header(default=None)):
    require_token(authorization)
    return events.publish_batch([item.model_dump() for item in payload.batch])


@app.get("/api/community/feed")
def community_feed(limit: int = Query(default=40, ge=1, le=80)):
    raw = events.global_feed(limit)
    result = []
    for ev in reversed(raw):
        appid = ev.get("appid")
        game_name = None
        cover_path = None
        if appid:
            game = repo.get_game(int(appid))
            if game:
                game_name = game.get("name")
                cover_path = game.get("cover_path")
        ts = ev.get("ts")
        likes = community_store.get_likes(ts)
        comments = community_store.get_comments(ts)
        result.append({
            "ts": ts,
            "user_id": ev.get("user_id", ""),
            "event_type": ev.get("event_type", ""),
            "appid": appid,
            "value": ev.get("value"),
            "stay_ms": ev.get("stay_ms"),
            "payload": ev.get("payload", {}),
            "game_name": game_name,
            "cover_path": cover_path,
            "likes": len(likes),
            "comments_count": len(comments),
        })
    return {"items": result}


@app.get("/api/community/stats")
def community_stats():
    raw = events.global_feed(99999)
    today_start_ms = (int(time.time()) - int(time.time()) % 86400) * 1000
    active_users = set()
    total_events = len(raw)
    game_counter = {}
    for ev in raw:
        if ev.get("ts", 0) >= today_start_ms:
            active_users.add(ev.get("user_id", ""))
        appid = ev.get("appid")
        if appid:
            game_counter[appid] = game_counter.get(appid, 0) + 1
    top_game = None
    if game_counter:
        top_appid = max(game_counter, key=game_counter.get)
        game = repo.get_game(int(top_appid))
        if game:
            top_game = {"appid": top_appid, "name": game.get("name"), "count": game_counter[top_appid]}
    return {
        "active_users_today": len(active_users),
        "total_events": total_events,
        "top_game": top_game,
    }


@app.post("/api/community/like")
def community_like(event_ts: int, user_id: str = "guest"):
    return community_store.toggle_like(event_ts, user_id)


@app.get("/api/community/comments")
def get_comments(event_ts: int):
    return {"items": community_store.get_comments(event_ts)}


@app.post("/api/community/comment")
def add_comment(event_ts: int, user_id: str = "guest", text: str = ""):
    if not text.strip():
        raise HTTPException(status_code=422, detail="评论内容不能为空")
    return community_store.add_comment(event_ts, user_id, text.strip())


@app.post("/api/purchase", response_model=PurchaseResponse)
def purchase(payload: PurchaseRequest, authorization: Optional[str] = Header(default=None)):
    require_token(authorization)
    game = repo.get_game(payload.appid)
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    order_id = f"order-{uuid.uuid4().hex[:12]}"
    events.publish_batch([{"user_id": payload.user_id, "appid": payload.appid, "event_type": "purchase", "payload": {"order_id": order_id}}])
    return PurchaseResponse(order_id=order_id, status="paid")


# ---------------------------------------------------------------------------
# AI Analysis API
# ---------------------------------------------------------------------------


@app.get("/api/analysis/profile")
def get_analysis_profile(user_id: str = "guest", exclude_appids: str = ""):
    """用户偏好画像（支持排除已取消偏好的游戏）"""
    return analysis.profile(user_id, exclude_appids=exclude_appids)


@app.get("/api/analysis/explain")
def get_analysis_explain(user_id: str = "guest", appid: int = Query(..., description="游戏appid")):
    """推荐原因解释"""
    return analysis.explain(user_id, appid)


@app.get("/api/analysis/recommend")
def get_analysis_recommend(user_id: str = "guest", limit: int = Query(default=8, ge=1, le=20), exclude_appids: str = ""):
    """根据用户偏好画像推荐游戏（支持排除已取消偏好的游戏）"""
    return {"user_id": user_id, "items": analysis.recommend_by_profile(user_id, limit, exclude_appids=exclude_appids)}


@app.get("/api/analysis/preferred")
def get_analysis_preferred(user_id: str = "guest", limit: int = Query(default=20, ge=1, le=50), exclude_appids: str = ""):
    """用户交互过的游戏列表（支持排除已取消偏好的游戏）"""
    return {"user_id": user_id, "items": analysis.preferred_games(user_id, limit, exclude_appids=exclude_appids)}


@app.post("/api/analysis/reset")
def reset_analysis(user_id: str = "guest"):
    """重置用户所有偏好数据"""
    return analysis.reset_preferences(user_id)


# ---------------------------------------------------------------------------
# AI 悬浮球聊天
# ---------------------------------------------------------------------------

import httpx
import os

AI_API_KEY = os.getenv("OPENROUTER_API_KEY") or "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"


@app.post("/api/ai/chat")
async def ai_chat(request: Request):
    """通过 OpenRouter 调用 Llama 3.3 70B"""
    import json, requests
    try:
        body = await request.json()
    except Exception as e:
        return {"reply": f"无法解析请求: {str(e)[:100]}"}
    message = body.get("message", "")
    history = body.get("history", [])

    messages = [{"role": "system", "content": "你是 Steam 游戏推荐助手，擅长游戏推荐、攻略、Steam 相关问题。回答简洁有用，中文回复。"}]
    for h in history[-6:]:
        messages.append({"role": h.get("role", "user") if isinstance(h, dict) else "user", "content": h.get("content", "") if isinstance(h, dict) else str(h)})
    messages.append({"role": "user", "content": message})

    try:
        resp = requests.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {AI_API_KEY}",
                "Content-Type": "application/json",
                "HTTP-Referer": "http://127.0.0.1:8300",
            },
            json={
                "model": "meta-llama/llama-3.3-70b-instruct:free",
                "messages": messages,
                "max_tokens": 1024,
            },
            timeout=30,
        )
        if resp.status_code != 200:
            return {"reply": f"😅 AI 模型暂时繁忙（{resp.status_code}），请稍后再试。"}
        data = resp.json()
        reply = data["choices"][0]["message"]["content"]
        return {"reply": reply}
    except Exception as e:
        return {"reply": f"😅 请求 AI 时出错：{str(e)[:150]}"}


app.mount("/data", StaticFiles(directory=str(DATA_DIR)), name="data")
app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")

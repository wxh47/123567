import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

from services.cover_service import SteamCoverService


ROOT = Path(__file__).resolve().parents[3]
DATA_PATH = ROOT / "data" / "steam_1000" / "games.json"


class GameRepository:
    """MySQL-facing repository in the target architecture.

    The course demo reads the previously crawled Steam JSON as the local
    source of truth. In production this class maps to MySQL tables.
    """

    def __init__(self, data_path: Path = DATA_PATH, cover_service: Optional[SteamCoverService] = None):
        self.data_path = data_path
        self.cover_service = cover_service or SteamCoverService()
        self._games = self._load_games()
        self._by_id = {int(game["appid"]): game for game in self._games}

    def _load_games(self) -> List[Dict[str, Any]]:
        with self.data_path.open("r", encoding="utf-8") as handle:
            return json.load(handle)

    def list_games(
        self,
        q: str = "",
        tag: str = "",
        price: str = "",
        min_rating: int = 0,
        limit: int = 40,
        offset: int = 0,
    ) -> Dict[str, Any]:
        q = q.lower().strip()
        tag = tag.strip()
        price = price.strip()

        games = self._games

        # ── 相关度评分搜索 ──
        if q:
            scored = []
            for game in games:
                score = self._score_game(game, q)
                if score > 0:
                    game_copy = game.copy()
                    game_copy["_relevance_score"] = score
                    scored.append(game_copy)
            scored.sort(key=lambda g: g["_relevance_score"], reverse=True)
            games = scored

        if tag:
            games = [game for game in games if tag in game.get("tags", [])]

        if price == "free":
            games = [game for game in games if game.get("price", {}).get("is_free")]
        elif price == "paid":
            games = [game for game in games if not game.get("price", {}).get("is_free")]
        elif price == "discount":
            games = [game for game in games if int(game.get("price", {}).get("discount_percent") or 0) > 0]

        if min_rating:
            games = [
                game for game in games
                if int(game.get("rating", {}).get("positive_percent") or 0) >= min_rating
            ]

        total = len(games)
        return {"total": total, "items": games[offset: offset + limit]}

    @staticmethod
    def _score_game(game: Dict[str, Any], query: str) -> int:
        """计算游戏对搜索词的 relevant score，分数越高越相关。"""
        score = 0

        name = str(game.get("name", "")).lower()
        description = str(game.get("short_description", "")).lower()
        tags = [str(t).lower() for t in game.get("tags", [])]
        developers = [str(d).lower() for d in game.get("developers", [])]

        # 1. 标题权重（最高）
        if query == name:
            score += 100
        elif query in name:
            score += 50

        # 2. 标签权重（中等，命中一个即加分）
        for tag in tags:
            if query in tag:
                score += 20
                break

        # 3. 开发商权重（中等）
        for dev in developers:
            if query in dev:
                score += 15
                break

        # 4. 简介词频权重（最低，按出现次数叠加）
        if query in description:
            score += description.count(query) * 5

        return score

    def get_game(self, appid: int) -> Optional[Dict[str, Any]]:
        return self._by_id.get(int(appid))

    def merge_owned_games(
        self,
        owned_games: List[Dict[str, Any]],
        achievements_by_appid: Optional[Dict[int, Dict[str, int]]] = None,
    ) -> List[Dict[str, Any]]:
        achievements_by_appid = achievements_by_appid or {}
        merged = []
        library_cover_downloads = 0
        for owned in owned_games:
            appid = int(owned.get("appid") or 0)
            local = self._by_id.get(appid, {})
            playtime_forever = int(owned.get("playtime_forever") or 0)
            achievements = achievements_by_appid.get(appid, {})
            downloaded_library_cover_path = ""
            if not local.get("library_cover_path"):
                allow_download = library_cover_downloads < 60
                downloaded_library_cover_path = self.cover_service.ensure_library_cover(appid, allow_download=allow_download)
                if downloaded_library_cover_path and allow_download:
                    library_cover_downloads += 1
            item = {
                **local,
                "appid": appid,
                "name": local.get("name") or owned.get("name") or f"Steam App {appid}",
                "library_cover_path": local.get("library_cover_path") or downloaded_library_cover_path,
                "steam_owned": True,
                "playtime_forever": playtime_forever,
                "playtime_hours": round(playtime_forever / 60, 1),
                "playtime_2weeks": int(owned.get("playtime_2weeks") or 0),
                "playtime_2weeks_hours": round(int(owned.get("playtime_2weeks") or 0) / 60, 1),
                "achievements_unlocked": achievements.get("achievements_unlocked"),
                "achievements_total": achievements.get("achievements_total"),
                "matched_local_data": bool(local),
            }
            merged.append(item)
        return sorted(merged, key=lambda game: game.get("playtime_forever", 0), reverse=True)

    def all_games(self) -> List[Dict[str, Any]]:
        return self._games

    def tags(self) -> List[str]:
        return sorted({tag for game in self._games for tag in game.get("tags", [])})


@lru_cache(maxsize=1)
def get_game_repository() -> GameRepository:
    return GameRepository()

import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional


ROOT = Path(__file__).resolve().parents[3]
DATA_PATH = ROOT / "data" / "steam_1000" / "games.json"


class GameRepository:
    """MySQL-facing repository in the target architecture.

    The course demo reads the previously crawled Steam JSON as the local
    source of truth. In production this class maps to MySQL tables.
    """

    def __init__(self, data_path: Path = DATA_PATH):
        self.data_path = data_path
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
        if q:
            games = [
                game for game in games
                if q in " ".join([
                    str(game.get("name", "")),
                    str(game.get("short_description", "")),
                    " ".join(game.get("tags", [])),
                    " ".join(game.get("developers", [])),
                ]).lower()
            ]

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

    def get_game(self, appid: int) -> Optional[Dict[str, Any]]:
        return self._by_id.get(int(appid))

    def merge_owned_games(self, owned_games: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        merged = []
        for owned in owned_games:
            appid = int(owned.get("appid") or 0)
            local = self._by_id.get(appid, {})
            playtime_forever = int(owned.get("playtime_forever") or 0)
            item = {
                **local,
                "appid": appid,
                "name": local.get("name") or owned.get("name") or f"Steam App {appid}",
                "steam_owned": True,
                "playtime_forever": playtime_forever,
                "playtime_hours": round(playtime_forever / 60, 1),
                "playtime_2weeks": int(owned.get("playtime_2weeks") or 0),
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

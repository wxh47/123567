import json
import os
import re
import urllib.parse
import urllib.request
from typing import Any, Dict, List

from fastapi import HTTPException, Request


STEAM_OPENID_URL = "https://steamcommunity.com/openid/login"
STEAM_OWNED_GAMES_URL = "https://api.steampowered.com/IPlayerService/GetOwnedGames/v0001/"
STEAM_PLAYER_ACHIEVEMENTS_URL = "https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v0001/"
STEAM_PLAYER_SUMMARIES_URL = "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/"
STEAM_ID_RE = re.compile(r"https://steamcommunity\.com/openid/id/(\d+)$")


class SteamService:
    def __init__(self) -> None:
        self.api_key = os.getenv("STEAM_WEB_API_KEY", "").strip()
        self.public_base_url = os.getenv("PUBLIC_BASE_URL", "http://127.0.0.1:9000").rstrip("/")

    def build_openid_redirect_url(self) -> str:
        callback = f"{self.public_base_url}/api/auth/steam/callback"
        params = {
            "openid.ns": "http://specs.openid.net/auth/2.0",
            "openid.mode": "checkid_setup",
            "openid.return_to": callback,
            "openid.realm": self.public_base_url,
            "openid.identity": "http://specs.openid.net/auth/2.0/identifier_select",
            "openid.claimed_id": "http://specs.openid.net/auth/2.0/identifier_select",
        }
        return f"{STEAM_OPENID_URL}?{urllib.parse.urlencode(params)}"

    def verify_openid_response(self, request: Request) -> str:
        params = dict(request.query_params)
        claimed_id = params.get("openid.claimed_id", "")
        match = STEAM_ID_RE.match(claimed_id)
        if not match:
            raise HTTPException(status_code=400, detail="Steam OpenID response did not contain a SteamID")

        verification = params.copy()
        verification["openid.mode"] = "check_authentication"
        data = urllib.parse.urlencode(verification).encode("utf-8")
        req = urllib.request.Request(STEAM_OPENID_URL, data=data, method="POST")
        with urllib.request.urlopen(req, timeout=12) as response:
            body = response.read().decode("utf-8", errors="replace")

        if "is_valid:true" not in body:
            raise HTTPException(status_code=401, detail="Steam OpenID verification failed")
        return match.group(1)

    def sync_owned_games(self, steam_id: str, api_key_override: str = "") -> Dict[str, Any]:
        key = api_key_override or self.api_key
        if not key:
            raise HTTPException(
                status_code=400,
                detail="Missing Steam Web API Key. Enter it on the library page or set STEAM_WEB_API_KEY.",
            )

        params = {
            "key": key,
            "steamid": steam_id,
            "include_appinfo": 1,
            "include_played_free_games": 1,
            "format": "json",
        }
        url = f"{STEAM_OWNED_GAMES_URL}?{urllib.parse.urlencode(params)}"
        last_error = None
        for attempt in range(2):
            try:
                with urllib.request.urlopen(url, timeout=8) as response:
                    payload = json.loads(response.read().decode("utf-8"))
                    break
            except urllib.error.HTTPError as error:
                raise HTTPException(status_code=error.code, detail="Steam refused the library sync request") from error
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
                last_error = error
                if attempt == 1:
                    raise HTTPException(status_code=502, detail="Could not reach Steam library API") from last_error

        response = payload.get("response", {})
        games: List[Dict[str, Any]] = response.get("games", [])
        return {
            "steam_id": steam_id,
            "game_count": int(response.get("game_count") or len(games)),
            "owned_games": games,
        }

    def get_player_summary(self, steam_id: str, api_key_override: str = "") -> Dict[str, Any]:
        key = api_key_override or self.api_key
        if not key:
            raise HTTPException(
                status_code=400,
                detail="Missing Steam Web API Key. Enter it on the library page or set STEAM_WEB_API_KEY.",
            )

        params = {
            "key": key,
            "steamids": steam_id,
            "format": "json",
        }
        url = f"{STEAM_PLAYER_SUMMARIES_URL}?{urllib.parse.urlencode(params)}"
        try:
            with urllib.request.urlopen(url, timeout=12) as response:
                payload = json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            raise HTTPException(status_code=error.code, detail="Steam refused the profile request") from error
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
            raise HTTPException(status_code=502, detail="Could not reach Steam profile API") from error

        players = payload.get("response", {}).get("players", [])
        if not players:
            raise HTTPException(status_code=404, detail="Steam profile was not found or is private")
        return players[0]

    def sync_player_achievements(
        self,
        steam_id: str,
        appids: List[int],
        api_key_override: str = "",
        max_games: int = 25,
    ) -> Dict[int, Dict[str, int]]:
        key = api_key_override or self.api_key
        if not key:
            return {}

        achievements_by_appid: Dict[int, Dict[str, int]] = {}
        for appid in appids[:max_games]:
            params = {
                "key": key,
                "steamid": steam_id,
                "appid": int(appid),
                "format": "json",
            }
            url = f"{STEAM_PLAYER_ACHIEVEMENTS_URL}?{urllib.parse.urlencode(params)}"
            try:
                with urllib.request.urlopen(url, timeout=3) as response:
                    payload = json.loads(response.read().decode("utf-8"))
            except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, json.JSONDecodeError):
                continue

            playerstats = payload.get("playerstats", {})
            achievements = playerstats.get("achievements") or []
            if not isinstance(achievements, list):
                continue

            total = len(achievements)
            unlocked = sum(1 for achievement in achievements if int(achievement.get("achieved") or 0) == 1)
            achievements_by_appid[int(appid)] = {
                "achievements_unlocked": unlocked,
                "achievements_total": total,
            }
        return achievements_by_appid

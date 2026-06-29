import urllib.error
import urllib.request
from pathlib import Path
from typing import Iterable


ROOT = Path(__file__).resolve().parents[3]
COVER_DIR = ROOT / "data" / "steam_1000" / "covers"


class SteamCoverService:
    def __init__(self, cover_dir: Path = COVER_DIR) -> None:
        self.cover_dir = cover_dir
        self.cover_dir.mkdir(parents=True, exist_ok=True)

    def ensure_cover(self, appid: int, allow_download: bool = True) -> str:
        appid = int(appid or 0)
        if appid <= 0:
            return ""

        target = self.cover_dir / f"{appid}.jpg"
        relative_path = f"data/steam_1000/covers/{appid}.jpg"
        if target.exists() and target.stat().st_size > 1024:
            return relative_path
        if not allow_download:
            return ""

        for url in self._cover_urls(appid):
            if self._download_image(url, target):
                return relative_path
        return ""

    def ensure_library_cover(self, appid: int, allow_download: bool = True) -> str:
        appid = int(appid or 0)
        if appid <= 0:
            return ""

        target = self.cover_dir / f"{appid}_library.jpg"
        relative_path = f"data/steam_1000/covers/{appid}_library.jpg"
        if target.exists() and target.stat().st_size > 1024:
            return relative_path
        if not allow_download:
            return ""

        for url in self._library_cover_urls(appid):
            if self._download_image(url, target):
                return relative_path
        return ""

    @staticmethod
    def _cover_urls(appid: int) -> Iterable[str]:
        return (
            f"https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/{appid}/library_600x900.jpg",
            f"https://cdn.cloudflare.steamstatic.com/steam/apps/{appid}/library_600x900.jpg",
            f"https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/{appid}/header.jpg",
            f"https://cdn.cloudflare.steamstatic.com/steam/apps/{appid}/header.jpg",
        )

    @staticmethod
    def _library_cover_urls(appid: int) -> Iterable[str]:
        return (
            f"https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/{appid}/library_600x900.jpg",
            f"https://cdn.cloudflare.steamstatic.com/steam/apps/{appid}/library_600x900.jpg",
        )

    @staticmethod
    def _download_image(url: str, target: Path) -> bool:
        request = urllib.request.Request(
            url,
            headers={"User-Agent": "Mozilla/5.0 SteamLibraryCoverSync/1.0"},
        )
        try:
            with urllib.request.urlopen(request, timeout=2.5) as response:
                content_type = response.headers.get("Content-Type", "")
                body = response.read()
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError):
            return False

        if "image" not in content_type.lower() or len(body) < 1024:
            return False

        target.write_bytes(body)
        return True

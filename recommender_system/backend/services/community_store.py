import json
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
RUNTIME_DIR = ROOT / "recommender_system" / "runtime"


class CommunityStore:
    """File-based store for community likes and comments."""

    def __init__(self):
        RUNTIME_DIR.mkdir(parents=True, exist_ok=True)
        self._likes_file = RUNTIME_DIR / "community_likes.json"
        self._comments_file = RUNTIME_DIR / "community_comments.json"

    def _load(self, path):
        if not path.exists():
            return {}
        with path.open("r", encoding="utf-8") as f:
            return json.load(f)

    def _save(self, path, data):
        with path.open("w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

    # ── Likes ──

    def toggle_like(self, event_ts, user_id):
        likes = self._load(self._likes_file)
        key = str(event_ts)
        if key not in likes:
            likes[key] = []
        if user_id in likes[key]:
            likes[key].remove(user_id)
            liked = False
        else:
            likes[key].append(user_id)
            liked = True
        self._save(self._likes_file, likes)
        return {"count": len(likes[key]), "liked": liked}

    def get_likes(self, event_ts):
        likes = self._load(self._likes_file)
        return likes.get(str(event_ts), [])

    # ── Comments ──

    def add_comment(self, event_ts, user_id, text):
        comments = self._load(self._comments_file)
        key = str(event_ts)
        if key not in comments:
            comments[key] = []
        comment = {
            "user_id": user_id,
            "text": text,
            "ts": int(time.time() * 1000),
        }
        comments[key].append(comment)
        self._save(self._comments_file, comments)
        return comment

    def get_comments(self, event_ts):
        comments = self._load(self._comments_file)
        return comments.get(str(event_ts), [])

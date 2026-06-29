"""
UserAnalysis — AI analysis service for user preference profiling.
Computes from event logs: tag/genre/developer preferences, behaviour analysis.
Supports exclude_appids to filter out dismissed games from analysis.
"""

from collections import Counter, defaultdict
from typing import Any, Dict, List, Optional, Set

from repositories.game_repository import GameRepository
from services.event_pipeline import EventPipeline

_EVENT_WEIGHT = {"purchase": 5.0, "rating": 3.0, "click": 2.0, "stay": 1.5, "view": 1.0, "library_sync": 4.0}


def _filter_events(events: list, exclude: set) -> list:
    """排除用户已取消偏好的游戏相关事件"""
    if not exclude:
        return events
    return [e for e in events if int(e.get("appid") or 0) not in exclude]


class UserAnalysis:
    def __init__(self, repo: GameRepository, events: EventPipeline):
        self.repo = repo
        self.events = events

    def _exclude_set(self, exclude_raw: str = "") -> Set[int]:
        """解析 exclude_appids 查询参数为 int 集合"""
        if not exclude_raw:
            return set()
        return {int(x) for x in exclude_raw.split(",") if x.strip().isdigit()}

    def profile(self, user_id: str, exclude_appids: str = "") -> Dict[str, Any]:
        exclude = self._exclude_set(exclude_appids)
        user_events = _filter_events(self.events.recent_events(user_id, limit=500), exclude)
        if not user_events:
            return {"user_id": user_id, "total_events": 0, "cold_start": True,
                    "preferences": {"tags": [], "genres": [], "developers": []},
                    "behaviour": {}, "confidence": "very_low"}

        return {
            "user_id": user_id,
            "total_events": len(user_events),
            "event_summary": dict(Counter(e.get("event_type", "unknown") for e in user_events).most_common()),
            "preferences": {
                "tags": self._tag_prefs(user_events),
                "genres": self._genre_prefs(user_events),
                "developers": self._dev_engagement(user_events),
            },
            "behaviour": {
                "price_range": self._price_pref(user_events),
                "rating_behaviour": self._rating_behaviour(user_events),
                "playtime_estimate": self._playtime(user_events),
            },
            "confidence": ("high" if len(user_events) >= 50 else "medium" if len(user_events) >= 10 else "low"),
        }

    def _tag_prefs(self, events):
        scores = Counter()
        for e in events:
            g = self.repo.get_game(int(e.get("appid") or 0))
            if not g: continue
            w = _EVENT_WEIGHT.get(e.get("event_type", ""), 1.0) * max(float(e.get("value") or 1), 0.1)
            for t in g.get("tags", []): scores[t] += w
        total = sum(scores.values()) or 1
        return [{"tag": t, "score": round(s, 1), "pct": round(s / total * 100, 1)} for t, s in scores.most_common(12)]

    def _genre_prefs(self, events):
        scores = Counter()
        for e in events:
            g = self.repo.get_game(int(e.get("appid") or 0))
            if not g: continue
            w = _EVENT_WEIGHT.get(e.get("event_type", ""), 1.0)
            for ge in g.get("genres", []): scores[ge] += w
        total = sum(scores.values()) or 1
        return [{"genre": g, "score": round(s, 1), "pct": round(s / total * 100, 1)} for g, s in scores.most_common(8)]

    def _dev_engagement(self, events):
        scores = Counter()
        for e in events:
            g = self.repo.get_game(int(e.get("appid") or 0))
            if not g: continue
            w = _EVENT_WEIGHT.get(e.get("event_type", ""), 1.0)
            for d in g.get("developers", []): scores[d] += w
            for p in g.get("publishers", []): scores[f"【发行商】{p}"] += w
        return [{"name": d, "score": round(s, 1)} for d, s in scores.most_common(8)]

    def _price_pref(self, events):
        free = paid = 0
        for e in events:
            g = self.repo.get_game(int(e.get("appid") or 0))
            if not g: continue
            if g.get("price", {}).get("is_free"): free += 1
            else: paid += 1
        t = free + paid or 1
        fp = round(free / t * 100, 1)
        return {"label": "偏好免费游戏" if fp > 70 else "付费与免费兼顾", "free_pct": fp, "paid_pct": round(paid / t * 100, 1)}

    def _rating_behaviour(self, events):
        vals = [float(e["value"]) for e in events if e.get("event_type") == "rating" and e.get("value")]
        if not vals: return {"label": "未评分", "count": 0}
        avg = sum(vals) / len(vals)
        return {"label": "宽松评分者" if avg >= 7 else "中等严格" if avg >= 4 else "严格评分者",
                "avg": round(avg, 1), "count": len(vals)}

    def _playtime(self, events):
        stays = [e for e in events if e.get("event_type") == "stay" and e.get("value")]
        if not stays: return {"label": "无数据"}
        avg = sum(float(s["value"]) for s in stays) / len(stays) / 1000
        return {"label": "深度浏览" if avg > 120 else "正常浏览" if avg > 30 else "快速浏览",
                "avg_sec": round(avg, 1), "count": len(stays)}

    def recommend_by_profile(self, user_id: str, limit: int = 8, exclude_appids: str = "") -> list:
        exclude = self._exclude_set(exclude_appids)
        events = _filter_events(self.events.recent_events(user_id, 500), exclude)
        tag_counter = Counter()
        seen = set(exclude)
        for e in events:
            g = self.repo.get_game(int(e.get("appid") or 0))
            if not g: continue
            seen.add(int(g["appid"]))
            w = _EVENT_WEIGHT.get(e.get("event_type", ""), 1.0) * max(float(e.get("value") or 1), 0.1)
            for t in g.get("tags", []): tag_counter[t] += w

        if not tag_counter:
            ranked = sorted(self.repo.all_games(),
                key=lambda g: int(g.get("rating", {}).get("positive_percent", 0) or 0), reverse=True)
            return [{"appid": int(g["appid"]), "name": g.get("name", ""),
                     "cover_path": g.get("cover_path", ""), "rating": g.get("rating", {})}
                    for g in ranked if int(g["appid"]) not in seen][:limit]

        top_tags = [t for t, _ in tag_counter.most_common(5)]
        from services.graph_engine import GraphEngine
        graph = GraphEngine(self.repo.all_games())
        candidate_ids = graph.ids_by_tags(top_tags, limit=limit * 5)
        candidates = []
        for cid in candidate_ids:
            if cid not in seen:
                g = self.repo.get_game(cid)
                if g: candidates.append(g)
        candidates.sort(key=lambda g: int(g.get("rating", {}).get("positive_percent", 0) or 0), reverse=True)
        return [{"appid": int(g["appid"]), "name": g.get("name", ""),
                 "cover_path": g.get("cover_path", ""),
                 "rating": g.get("rating", {}),
                 "tags": g.get("tags", [])[:4]}
                for g in candidates[:limit]]

    def preferred_games(self, user_id: str, limit: int = 20, exclude_appids: str = "") -> list:
        exclude = self._exclude_set(exclude_appids)
        events = _filter_events(self.events.recent_events(user_id, 500), exclude)
        game_scores = Counter()
        for e in events:
            g = self.repo.get_game(int(e.get("appid") or 0))
            if not g: continue
            w = _EVENT_WEIGHT.get(e.get("event_type", ""), 1.0) * max(float(e.get("value") or 1), 0.1)
            game_scores[int(g["appid"])] += w

        results = []
        for appid, score in game_scores.most_common(limit):
            g = self.repo.get_game(appid)
            if g:
                results.append({"appid": appid, "name": g.get("name", ""),
                                "cover_path": g.get("cover_path", ""),
                                "rating": g.get("rating", {}),
                                "tags": g.get("tags", [])[:4],
                                "interact_score": round(score, 1)})
        return results

    def reset_preferences(self, user_id: str) -> dict:
        """重置用户偏好：清除该用户所有事件"""
        count = self.events.clear_user_events(user_id)
        return {"status": "ok", "cleared_events": count, "user_id": user_id}

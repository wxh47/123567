from collections import Counter
from typing import Any, Dict, List, Optional

from repositories.game_repository import GameRepository
from services.event_pipeline import EventPipeline
from services.graph_engine import GraphEngine


class RecommendationService:
    def __init__(self, repo: GameRepository, events: EventPipeline):
        self.repo = repo
        self.events = events
        self.graph = GraphEngine(repo.all_games())

    def similar_games(self, appid: int, limit: int = 12) -> List[Dict[str, Any]]:
        ids = self.graph.similar_game_ids(appid, limit=limit * 2)
        games = [self.repo.get_game(game_id) for game_id in ids]
        return [game for game in games if game][:limit]

    def recommend_for_user(self, user_id: str, appid: Optional[int] = None, limit: int = 12) -> List[Dict[str, Any]]:
        if appid:
            return self.similar_games(appid, limit=limit)

        recent = self.events.recent_events(user_id)
        tag_counter = Counter()
        seen = set()

        for event in recent:
            game = self.repo.get_game(int(event.get("appid") or 0))
            if not game:
                continue
            seen.add(int(game["appid"]))
            weight = {
                "purchase": 5,
                "rating": float(event.get("value") or 3),
                "click": 2,
                "stay": 1.5,
            }.get(event.get("event_type"), 1)
            for tag in game.get("tags", []):
                tag_counter[tag] += weight

        if tag_counter:
            candidate_ids = self.graph.ids_by_tags([tag for tag, _ in tag_counter.most_common(8)], limit=limit * 5)
            candidates = [self.repo.get_game(game_id) for game_id in candidate_ids if game_id not in seen]
        else:
            candidates = self.repo.all_games()

        ranked = sorted(
            [game for game in candidates if game],
            key=lambda game: (
                int(game.get("rating", {}).get("positive_percent") or 0),
                int(game.get("rating", {}).get("total_reviews") or 0),
            ),
            reverse=True,
        )
        return ranked[:limit]

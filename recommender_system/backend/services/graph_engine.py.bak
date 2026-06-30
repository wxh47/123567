from collections import defaultdict
from typing import Any, Dict, Iterable, List, Set


class GraphEngine:
    """Neo4j-facing relationship engine in the target architecture.

    This in-memory version stores only IDs and relationships, mirroring the
    Neo4j design: Game(appid) nodes, TAGGED_AS edges, and SIMILAR_TO scores.
    """

    def __init__(self, games: Iterable[Dict[str, Any]]):
        self.game_tags: Dict[int, Set[str]] = {}
        self.tag_games = defaultdict(set)
        for game in games:
            appid = int(game["appid"])
            tags = set(game.get("tags", []))
            self.game_tags[appid] = tags
            for tag in tags:
                self.tag_games[tag].add(appid)

    def similar_game_ids(self, appid: int, limit: int = 20) -> List[int]:
        source_tags = self.game_tags.get(int(appid), set())
        scores = defaultdict(float)
        for tag in source_tags:
            for other_id in self.tag_games[tag]:
                if other_id != int(appid):
                    scores[other_id] += 1.0
        return [appid for appid, _ in sorted(scores.items(), key=lambda item: item[1], reverse=True)[:limit]]

    def ids_by_tags(self, tags: Iterable[str], limit: int = 50) -> List[int]:
        scores = defaultdict(float)
        for tag in tags:
            for appid in self.tag_games.get(tag, set()):
                scores[appid] += 1.0
        return [appid for appid, _ in sorted(scores.items(), key=lambda item: item[1], reverse=True)[:limit]]

"""Nightly Spark recommendation training sketch.

Production role:
- Read behavior logs from Kafka/HDFS/MinIO.
- Train ALS with Spark MLlib.
- Write user preference and game similarity_edges back to Neo4j.

Local demo role:
- Read runtime/events.log JSON Lines.
- Compute simple co-view similarity edges.
- Write runtime/similarity_edges.json for inspection.
"""

import json
from collections import defaultdict
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
EVENT_LOG = ROOT / "recommender_system" / "runtime" / "events.log"
OUTPUT = ROOT / "recommender_system" / "runtime" / "similarity_edges.json"


def load_events():
    if not EVENT_LOG.exists():
        return []
    events = []
    with EVENT_LOG.open("r", encoding="utf-8") as handle:
        for line in handle:
            try:
                events.append(json.loads(line))
            except json.JSONDecodeError:
                pass
    return events


def train_similarity_edges(events):
    # ALS would learn latent vectors; this compact demo builds co-interaction
    # similarity edges suitable for Neo4j (:Game)-[:SIMILAR_TO]->(:Game).
    by_user = defaultdict(set)
    for event in events:
        if event.get("appid"):
            by_user[event.get("user_id", "guest")].add(int(event["appid"]))

    scores = defaultdict(float)
    for appids in by_user.values():
        appids = list(appids)
        for i, left in enumerate(appids):
            for right in appids[i + 1:]:
                scores[(left, right)] += 1.0
                scores[(right, left)] += 1.0

    return [
        {"from": left, "to": right, "score": score}
        for (left, right), score in sorted(scores.items(), key=lambda item: item[1], reverse=True)
    ]


def main():
    events = load_events()
    edges = train_similarity_edges(events)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(edges, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {len(edges)} Neo4j similarity_edges to {OUTPUT}")


if __name__ == "__main__":
    main()

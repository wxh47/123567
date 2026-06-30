import json
import time
from pathlib import Path
from typing import Dict, Iterable, List


ROOT = Path(__file__).resolve().parents[3]
EVENT_DIR = ROOT / "recommender_system" / "runtime"
EVENT_LOG = EVENT_DIR / "events.log"


class EventPipeline:
    """Kafka-like behavior log pipeline for the local demo.

    Production path: FastAPI publishes the same JSON batch into Kafka. Spark
    consumes it later for ALS training. Here we append JSON Lines to events.log.
    """

    def publish_batch(self, batch: Iterable[Dict]) -> Dict[str, int]:
        EVENT_DIR.mkdir(parents=True, exist_ok=True)
        count = 0
        with EVENT_LOG.open("a", encoding="utf-8") as handle:
            for item in batch:
                payload = {"ts": int(time.time() * 1000), **item}
                handle.write(json.dumps(payload, ensure_ascii=False) + "\n")
                count += 1
        return {"accepted": count}

    def recent_events(self, user_id: str, limit: int = 200) -> List[Dict]:
        if not EVENT_LOG.exists():
            return []
        events = []
        with EVENT_LOG.open("r", encoding="utf-8") as handle:
            for line in handle:
                try:
                    event = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if event.get("user_id") == user_id:
                    events.append(event)
        return events[-limit:]

    def global_feed(self, limit: int = 50) -> list:
        """读取最近 N 条全局事件（用于社区动态流）"""
        if not EVENT_LOG.exists():
            return []
        events = []
        with EVENT_LOG.open("r", encoding="utf-8") as handle:
            for line in handle:
                try:
                    events.append(json.loads(line))
                except json.JSONDecodeError:
                    continue
        return events[-limit:]

    def clear_user_events(self, user_id: str) -> int:
        """清除指定用户的所有事件，返回清除条数"""
        if not EVENT_LOG.exists():
            return 0
        kept = []
        removed = 0
        with EVENT_LOG.open("r", encoding="utf-8") as handle:
            for line in handle:
                try:
                    event = json.loads(line)
                    if event.get("user_id") == user_id:
                        removed += 1
                        continue
                except json.JSONDecodeError:
                    pass
                kept.append(line)
        with EVENT_LOG.open("w", encoding="utf-8") as handle:
            handle.writelines(kept)
        return removed

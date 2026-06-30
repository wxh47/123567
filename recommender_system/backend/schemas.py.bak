from pydantic import BaseModel, Field
from typing import Any, Dict, List, Optional


class LoginRequest(BaseModel):
    username: str = Field(min_length=1)


class LoginResponse(BaseModel):
    token: str
    user_id: str
    steam_id: Optional[str] = None
    auth_provider: str = "demo"


class SteamOwnedGame(BaseModel):
    appid: int
    name: str
    playtime_forever: int = 0
    playtime_hours: float = 0
    playtime_2weeks: int = 0
    playtime_2weeks_hours: float = 0
    achievements_unlocked: Optional[int] = None
    achievements_total: Optional[int] = None
    matched_local_data: bool = False
    cover_path: Optional[str] = None
    short_description: Optional[str] = None
    tags: List[str] = Field(default_factory=list)


class SteamLibraryResponse(BaseModel):
    steam_id: str
    game_count: int
    matched_count: int
    total_playtime_hours: float
    items: List[Dict[str, Any]]


class SteamLibrarySyncRequest(BaseModel):
    api_key: Optional[str] = None


class SteamProfileRequest(BaseModel):
    api_key: Optional[str] = None


class EventItem(BaseModel):
    user_id: str
    appid: int
    event_type: str
    value: Optional[float] = None
    stay_ms: Optional[int] = None
    payload: Dict[str, Any] = Field(default_factory=dict)


class EventBatch(BaseModel):
    batch: List[EventItem]


class PurchaseRequest(BaseModel):
    user_id: str
    appid: int


class PurchaseResponse(BaseModel):
    order_id: str
    status: str


class RecommendationResponse(BaseModel):
    user_id: str
    items: List[Dict[str, Any]]

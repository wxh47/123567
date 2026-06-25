# Steam 游戏推荐系统

这是一个基于已爬取 Steam 1000 条数据的课程项目版推荐系统。

## 本地运行

```bash
cd recommender_system/backend
python -m pip install -r requirements.txt
set PUBLIC_BASE_URL=http://127.0.0.1:9000
python -m uvicorn main:app --reload --host 127.0.0.1 --port 9000
```

PowerShell 可使用：

```powershell
cd recommender_system\backend
python -m pip install -r requirements.txt
$env:PUBLIC_BASE_URL="http://127.0.0.1:9000"
python -m uvicorn main:app --reload --host 127.0.0.1 --port 9000
```

浏览器打开：

```text
http://127.0.0.1:9000/
```

请从这个 FastAPI 地址打开页面，不要直接双击 `frontend/index.html`。后端会同时提供 `/api/...` 接口和 `/data/...` 封面图片静态资源。

## Steam 真实账号登录与库同步

项目已接入 Steam OpenID 登录，不会收集或保存 Steam 密码。登录流程会跳转到 Steam 官方页面，认证成功后回到：

```text
http://127.0.0.1:9000/api/auth/steam/callback
```

同步库和游戏时长需要 Steam Web API Key。你可以到 Steam Web API Key 页面申请 key；首次 Steam 登录回调成功后，前端会显示站内弹窗让你输入一次 key，并保存到本地会话，后续再次登录会自动复用并同步库数据。也可以在启动后端前设置 `STEAM_WEB_API_KEY` 作为兜底默认值。Steam 的 `IPlayerService/GetOwnedGames` 会返回拥有游戏、`playtime_forever` 总游玩分钟数和最近两周时长；如果用户个人资料或游戏详情设置为私密，Steam 可能不会返回完整库。

## 已实现

- Vue 3 前端：游戏大厅、游戏详情、“猜你喜欢”、点击/评分/购买/停留时间埋点。
- FastAPI 后端：游戏列表、详情、推荐、登录、购买、行为批量上报。
- MySQL 层抽象：`GameRepository` 当前读取 `data/steam_1000/games.json`，生产环境可替换为 MySQL。
- Neo4j 层抽象：`GraphEngine` 只保存 ID 与标签关系，提供相似游戏查询。
- Kafka 管道抽象：`EventPipeline` 将前端行为批量写入 `runtime/events.log`。
- Spark 训练脚本：`jobs/spark_train_recommendations.py` 生成可写入 Neo4j 的 `similarity_edges`。
- Nginx、Consul、Debezium、MySQL、Neo4j、Kafka 架构配置草案在 `infra/`。
- MySQL 表结构：`infra/mysql_schema.sql`
- Neo4j 约束与关系模型：`infra/neo4j_schema.cypher`

## API 示例

```text
GET  /api/games
GET  /api/games/{appid}
GET  /api/recommendations?user_id=guest
GET  /api/auth/steam/login
GET  /api/auth/steam/callback
POST /api/steam/library/sync
POST /api/events
POST /api/purchase
```

## 架构对应关系

- 表现与交互层：`frontend/`
- 网关与业务处理层：`backend/main.py`、`infra/nginx.conf`、`infra/consul-services.json`
- 持久化与状态底座：`repositories/game_repository.py`、`services/graph_engine.py`
- 异步管道与数据同步层：`services/event_pipeline.py`、`infra/debezium-mysql-connector.json`
- 离线计算与 AI 训练层：`jobs/spark_train_recommendations.py`

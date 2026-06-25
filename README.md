# Steam 游戏推荐系统

一个基于真实 Steam 数据的游戏推荐系统，提供游戏浏览、搜索、推荐及 Steam 账号同步功能。

## 项目简介

本项目是一个完整的 Steam 游戏推荐系统，包含后端 API 服务和前端网页界面。系统采集了 Steam 平台上 1000 款热门游戏的详细信息，包括游戏名称、封面图片、标签、价格、评分等数据，并实现了基于用户行为的个性化推荐功能。

## 功能特性

- **游戏浏览与搜索**：支持按名称、标签、价格范围、评分筛选游戏
- **个性化推荐**：基于用户行为和游戏相似度提供推荐
- **Steam 账号同步**：支持 Steam OpenID 登录，同步用户的游戏库
- **事件追踪**：记录用户浏览、搜索、购买等行为事件
- **AI 分析**：提供游戏深度分析和社区评价

## 技术栈

- **后端**：Python + FastAPI
- **数据存储**：JSON 文件存储 + MySQL（可选）
- **图数据库**：Neo4j（用于推荐关系）
- **前端**：原生 HTML + CSS + JavaScript

## 快速开始

### 环境要求

- Python 3.8+
- pip

### 安装依赖

```bash
cd recommender_system/backend
pip install -r requirements.txt
```

### 启动服务

```bash
python -m uvicorn main:app --reload --port 8000
```

服务启动后访问 http://localhost:8000 查看前端页面。

## API 接口

| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/games` | GET | 获取游戏列表，支持筛选 |
| `/api/games/{appid}` | GET | 获取游戏详情 |
| `/api/tags` | GET | 获取所有标签 |
| `/api/recommendations` | GET | 获取推荐游戏 |
| `/api/login` | POST | 用户登录 |
| `/api/steam/library/sync` | POST | 同步 Steam 游戏库 |
| `/api/events` | POST | 上报用户事件 |

## 项目结构

```
├── data/steam_1000/          # Steam 游戏数据
│   ├── app_list.json       # 游戏列表
│   ├── games.json          # 游戏详情
│   ├── progress.json      # 采集进度
│   └── covers/            # 游戏封面图片
├── recommender_system/     # 推荐系统
│   ├── backend/           # 后端 API
│   │   ├── main.py        # 主程序
│   │   ├── schemas.py     # 数据模型
│   │   ├── repositories/ # 数据仓库
│   │   └── services/     # 业务服务
│   ├── frontend/          # 前端页面
│   │   ├── index.html
│   │   ├── app.js
│   │   ├── styles.css
│   └── infra/            # 基础设施配置
├── scripts/               # 数据采集脚本
└── tests/                  # 测试脚本
```

## 数据采集

如需更新游戏数据，可运行采集脚本：

```bash
python scripts/crawl_steam_1000.py
```

## 测试

项目包含多个验证测试脚本：

```powershell
# 运行所有前端测试
powershell -File tests/validate-recommender-pages.ps1
```

## 许可证

MIT License
# Steam Game Recommendation System

A game recommendation system based on real Steam data, offering game browsing, search, recommendations, and Steam account synchronization features.

## Project Overview

This project is a complete Steam game recommendation system featuring a backend API service and a frontend web interface. The system has collected detailed information on 1,000 popular games on the Steam platform, including game names, cover images, tags, prices, ratings, and more, and implements personalized recommendation functionality based on user behavior.

## Features

- **Game Browsing and Search**: Filter games by name, tags, price range, and ratings
- **Personalized Recommendations**: Recommend games based on user behavior and game similarity
- **Steam Account Synchronization**: Support Steam OpenID login to sync user game libraries
- **Event Tracking**: Record user events such as browsing, searching, and purchasing
- **AI Analysis**: Provide in-depth game analysis and community reviews

## Technology Stack

- **Backend**: Python + FastAPI
- **Data Storage**: JSON file storage + MySQL (optional)
- **Graph Database**: Neo4j (for recommendation relationships)
- **Frontend**: Native HTML + CSS + JavaScript

## Quick Start

### Prerequisites

- Python 3.8+
- pip

### Install Dependencies

```bash
cd recommender_system/backend
pip install -r requirements.txt
```

### Start the Service

```bash
python -m uvicorn main:app --reload --port 8000
```

After the service starts, visit http://localhost:8000 to view the frontend page.

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/games` | GET | Retrieve game list with filtering support |
| `/api/games/{appid}` | GET | Retrieve detailed game information |
| `/api/tags` | GET | Retrieve all tags |
| `/api/recommendations` | GET | Retrieve recommended games |
| `/api/login` | POST | User login |
| `/api/steam/library/sync` | POST | Sync Steam game library |
| `/api/events` | POST | Report user events |

## Project Structure

```
├── data/steam_1000/          # Steam game data
│   ├── app_list.json       # Game list
│   ├── games.json          # Game details
│   ├── progress.json      # Crawl progress
│   └── covers/            # Game cover images
├── recommender_system/     # Recommendation system
│   ├── backend/           # Backend API
│   │   ├── main.py        # Main application
│   │   ├── schemas.py     # Data models
│   │   ├── repositories/ # Data repositories
│   │   └── services/     # Business services
│   ├── frontend/          # Frontend pages
│   │   ├── index.html
│   │   ├── app.js
│   │   ├── styles.css
│   └── infra/            # Infrastructure configuration
├── scripts/               # Data crawling scripts
└── tests/                  # Test scripts
```

## Data Crawling

To update game data, run the crawling script:

```bash
python scripts/crawl_steam_1000.py
```

## Testing

The project includes multiple validation test scripts:

```powershell
# Run all frontend tests
powershell -File tests/validate-recommender-pages.ps1
```

## License

MIT License
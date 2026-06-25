CREATE DATABASE IF NOT EXISTS steam_recommender DEFAULT CHARACTER SET utf8mb4;
USE steam_recommender;

CREATE TABLE IF NOT EXISTS users (
  user_id VARCHAR(64) PRIMARY KEY,
  username VARCHAR(128) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS games (
  appid BIGINT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  short_description TEXT,
  detailed_description MEDIUMTEXT,
  cover_path VARCHAR(512),
  steam_url VARCHAR(512),
  release_date VARCHAR(64),
  price_json JSON,
  rating_json JSON,
  developers_json JSON,
  publishers_json JSON,
  tags_json JSON,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
  order_id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  appid BIGINT NOT NULL,
  status VARCHAR(32) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_orders_user_id (user_id),
  INDEX idx_orders_appid (appid)
);

CREATE TABLE IF NOT EXISTS behavior_events (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  appid BIGINT NOT NULL,
  event_type VARCHAR(32) NOT NULL,
  value DOUBLE NULL,
  stay_ms INT NULL,
  payload JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_events_user_id (user_id),
  INDEX idx_events_appid (appid),
  INDEX idx_events_type (event_type)
);

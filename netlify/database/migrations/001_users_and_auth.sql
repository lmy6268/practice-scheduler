-- Users, sessions, and Kakao OAuth states

CREATE TABLE IF NOT EXISTS users (
  user_token TEXT PRIMARY KEY,
  kakao_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  profile_image TEXT NOT NULL DEFAULT '',
  access_token TEXT NOT NULL DEFAULT '',
  refresh_token TEXT NOT NULL DEFAULT '',
  token_expires_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT '',
  last_login_at TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_users_kakao_id
  ON users(kakao_id);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_token TEXT NOT NULL DEFAULT '',
  kakao_id TEXT NOT NULL,
  nickname TEXT NOT NULL,
  profile_image TEXT NOT NULL DEFAULT '',
  access_token TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  next_path TEXT NOT NULL DEFAULT '/',
  expires_at DOUBLE PRECISION NOT NULL
);

-- Initial schema for Practice Scheduler (Netlify Database / PostgreSQL)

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

CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  team_type TEXT NOT NULL DEFAULT 'combined',
  team_name TEXT NOT NULL DEFAULT '',
  host_user_token TEXT NOT NULL DEFAULT '',
  host_kakao_id TEXT NOT NULL DEFAULT '',
  host_name TEXT NOT NULL DEFAULT '',
  invite_password TEXT NOT NULL DEFAULT '',
  roles_json TEXT NOT NULL DEFAULT '[]',
  essential_roles_json TEXT NOT NULL DEFAULT '[]',
  deadline_date TEXT NOT NULL DEFAULT '',
  practice_start_date TEXT NOT NULL DEFAULT '',
  practice_end_date TEXT NOT NULL DEFAULT '',
  schedule_mode TEXT NOT NULL DEFAULT 'dates',
  dates_json TEXT NOT NULL DEFAULT '[]',
  start_hour INTEGER NOT NULL DEFAULT 9,
  end_hour INTEGER NOT NULL DEFAULT 22,
  interval_minutes INTEGER NOT NULL DEFAULT 30,
  created_at TEXT NOT NULL DEFAULT '',
  is_demo INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_rooms_host_kakao_id
  ON rooms(host_kakao_id);

CREATE INDEX IF NOT EXISTS idx_rooms_host_user_token
  ON rooms(host_user_token);

CREATE TABLE IF NOT EXISTS participants (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_token TEXT NOT NULL DEFAULT '',
  kakao_id TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  profile_image TEXT NOT NULL DEFAULT '',
  roles_json TEXT NOT NULL DEFAULT '[]',
  availability_json TEXT NOT NULL DEFAULT '{}',
  memos_json TEXT NOT NULL DEFAULT '{}',
  has_responded INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_participants_room_id
  ON participants(room_id);

CREATE INDEX IF NOT EXISTS idx_participants_kakao_id
  ON participants(kakao_id);

CREATE INDEX IF NOT EXISTS idx_participants_user_token
  ON participants(user_token);

CREATE TABLE IF NOT EXISTS confirmed_schedules (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_confirmed_schedules_room_id
  ON confirmed_schedules(room_id);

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

-- Practice scheduling rooms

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
  responses_closed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT '',
  is_demo INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_rooms_host_kakao_id
  ON rooms(host_kakao_id);

CREATE INDEX IF NOT EXISTS idx_rooms_host_user_token
  ON rooms(host_user_token);

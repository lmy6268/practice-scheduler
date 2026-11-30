-- Room participants and availability responses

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

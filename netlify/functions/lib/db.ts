import crypto from "node:crypto";
import { getDatabase } from "@netlify/database";
import demoRoomsJson from "../../../data/demo_rooms.json";

export interface UserRecord {
  userToken: string;
  kakaoId: string;
  name: string;
  nickname: string;
  profileImage: string;
  needsNameSetup: boolean;
}

export interface SessionRecord {
  user: UserRecord;
  accessToken: string;
  createdAt: string;
}

export interface ParticipantRecord {
  id: string;
  userToken: string;
  kakaoId: string;
  name: string;
  profileImage: string;
  roles: string[];
  availability: Record<string, string>;
  memos: Record<string, string>;
  hasResponded: boolean;
  updatedAt: string;
}

export interface ConfirmedScheduleRecord {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  note: string;
  createdAt: string;
}

export interface RoomRecord {
  id: string;
  title: string;
  teamType: string;
  teamName: string;
  hostUserToken: string;
  hostKakaoId: string;
  hostName: string;
  invitePassword: string;
  roles: string[];
  essentialRoles: string[];
  deadlineDate: string;
  practiceStartDate: string;
  practiceEndDate: string;
  scheduleMode: string;
  dates: string[];
  startHour: number;
  endHour: number;
  intervalMinutes: number;
  createdAt: string;
  participants: ParticipantRecord[];
  confirmedSchedules: ConfirmedScheduleRecord[];
}

export function isDemoRoomId(roomId: string): boolean {
  return String(roomId).startsWith("demo-");
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

let dbInstance: ReturnType<typeof getDatabase> | null = null;
export function getDb() {
  if (!dbInstance) {
    dbInstance = getDatabase();
  }
  return dbInstance;
}

let demoSeededPromise: Promise<void> | null = null;

export async function ensureDemoRoomsSeeded(): Promise<void> {
  if (!demoSeededPromise) {
    demoSeededPromise = seedDemoRooms().catch((err) => {
      demoSeededPromise = null;
      throw err;
    });
  }
  return demoSeededPromise;
}

async function seedDemoRooms(): Promise<void> {
  const db = getDb();
  const roomsMap = (demoRoomsJson as { rooms?: Record<string, any> }).rooms || {};
  const entries = Object.values(roomsMap);
  if (!entries.length) return;

  for (const raw of entries) {
    const existing = await db.sql<{ id: string }>`
      SELECT id FROM rooms WHERE id = ${String(raw.id)}
    `;
    if (existing.length > 0) continue;

    await db.sql`
      INSERT INTO rooms (
        id, title, team_type, team_name, host_user_token, host_kakao_id, host_name,
        invite_password, roles_json, essential_roles_json, deadline_date,
        practice_start_date, practice_end_date, schedule_mode, dates_json,
        start_hour, end_hour, interval_minutes, created_at, is_demo
      ) VALUES (
        ${String(raw.id)},
        ${String(raw.title || "")},
        ${String(raw.teamType || "combined")},
        ${String(raw.teamName || "")},
        ${String(raw.hostUserToken || "")},
        ${String(raw.hostKakaoId || "")},
        ${String(raw.hostName || "")},
        ${String(raw.invitePassword || "")},
        ${JSON.stringify(raw.roles || [])},
        ${JSON.stringify(raw.essentialRoles || [])},
        ${String(raw.deadlineDate || "")},
        ${String(raw.practiceStartDate || "")},
        ${String(raw.practiceEndDate || "")},
        ${String(raw.scheduleMode || "dates")},
        ${JSON.stringify(raw.dates || [])},
        ${Number(raw.startHour ?? 9)},
        ${Number(raw.endHour ?? 22)},
        ${Number(raw.intervalMinutes ?? 30)},
        ${String(raw.createdAt || "")},
        1
      )
      ON CONFLICT (id) DO NOTHING
    `;

    for (const p of raw.participants || []) {
      const avail = p.availability || {};
      const hasResponded =
        Boolean(p.hasResponded) ||
        Object.values(avail).some((v) => v === "available" || v === "maybe");
      await db.sql`
        INSERT INTO participants (
          id, room_id, user_token, kakao_id, name, profile_image,
          roles_json, availability_json, memos_json, has_responded, updated_at
        ) VALUES (
          ${String(p.id)},
          ${String(raw.id)},
          ${String(p.userToken || "")},
          ${String(p.kakaoId || "")},
          ${String(p.name || "")},
          ${String(p.profileImage || "")},
          ${JSON.stringify(p.roles || [])},
          ${JSON.stringify(avail)},
          ${JSON.stringify(p.memos || {})},
          ${hasResponded ? 1 : 0},
          ${String(p.updatedAt || "")}
        )
        ON CONFLICT (id) DO NOTHING
      `;
    }

    for (const c of raw.confirmedSchedules || []) {
      await db.sql`
        INSERT INTO confirmed_schedules (
          id, room_id, date, start_time, end_time, location, note, created_at
        ) VALUES (
          ${String(c.id)},
          ${String(raw.id)},
          ${String(c.date || "")},
          ${String(c.startTime || "")},
          ${String(c.endTime || "")},
          ${String(c.location || "")},
          ${String(c.note || "")},
          ${String(c.createdAt || "")}
        )
        ON CONFLICT (id) DO NOTHING
      `;
    }
  }
}

// --- User Repository ---
function mapUserRow(row: any): UserRecord {
  const name = String(row.name || "").trim();
  return {
    userToken: String(row.user_token || ""),
    kakaoId: String(row.kakao_id || ""),
    name,
    nickname: name,
    profileImage: String(row.profile_image || ""),
    needsNameSetup: !name,
  };
}

export async function upsertKakaoUser(params: {
  kakaoId: string;
  name: string;
  profileImage: string;
  accessToken: string;
  refreshToken: string;
  tokenExpiresAt: string;
  now: string;
}): Promise<UserRecord> {
  const db = getDb();
  const existing = await db.sql<any>`
    SELECT * FROM users WHERE kakao_id = ${params.kakaoId}
  `;
  if (existing.length > 0) {
    const row = existing[0];
    const resolvedName = String(row.name || "").trim() || params.name.trim();
    await db.sql`
      UPDATE users
      SET name = ${resolvedName},
          profile_image = ${params.profileImage},
          access_token = ${params.accessToken},
          refresh_token = ${params.refreshToken || String(row.refresh_token || "")},
          token_expires_at = ${params.tokenExpiresAt},
          updated_at = ${params.now},
          last_login_at = ${params.now}
      WHERE kakao_id = ${params.kakaoId}
    `;
    const updated = await db.sql<any>`
      SELECT * FROM users WHERE kakao_id = ${params.kakaoId}
    `;
    return mapUserRow(updated[0]);
  }

  const userToken = `usr-${crypto.randomBytes(12).toString("hex")}`;
  const cleanName = params.name.trim();
  await db.sql`
    INSERT INTO users (
      user_token, kakao_id, name, profile_image,
      access_token, refresh_token, token_expires_at,
      created_at, updated_at, last_login_at
    ) VALUES (
      ${userToken}, ${params.kakaoId}, ${cleanName}, ${params.profileImage},
      ${params.accessToken}, ${params.refreshToken}, ${params.tokenExpiresAt},
      ${params.now}, ${params.now}, ${params.now}
    )
  `;
  return {
    userToken,
    kakaoId: params.kakaoId,
    name: cleanName,
    nickname: cleanName,
    profileImage: params.profileImage,
    needsNameSetup: !cleanName,
  };
}

export async function updateUserName(
  userToken: string,
  name: string,
  now: string
): Promise<UserRecord | null> {
  const db = getDb();
  const rows = await db.sql<any>`
    UPDATE users
    SET name = ${name}, updated_at = ${now}
    WHERE user_token = ${userToken}
    RETURNING *
  `;
  if (!rows.length) return null;
  await db.sql`
    UPDATE sessions SET nickname = ${name} WHERE user_token = ${userToken}
  `;
  return mapUserRow(rows[0]);
}

export async function clearUserOAuthTokens(userToken: string, now: string): Promise<void> {
  const db = getDb();
  await db.sql`
    UPDATE users
    SET access_token = '', refresh_token = '', token_expires_at = '', updated_at = ${now}
    WHERE user_token = ${userToken}
  `;
}

// --- Session & OAuth State Repository ---
export async function saveOAuthState(
  state: string,
  nextPath: string,
  expiresAt: number
): Promise<void> {
  const db = getDb();
  const nowSec = Date.now() / 1000;
  await db.sql`DELETE FROM oauth_states WHERE expires_at < ${nowSec}`;
  await db.sql`
    INSERT INTO oauth_states (state, next_path, expires_at)
    VALUES (${state}, ${nextPath}, ${expiresAt})
    ON CONFLICT (state) DO UPDATE SET
      next_path = EXCLUDED.next_path,
      expires_at = EXCLUDED.expires_at
  `;
}

export async function consumeOAuthState(state: string, nowSec: number): Promise<string | null> {
  if (!state) return null;
  const db = getDb();
  const rows = await db.sql<{ next_path: string; expires_at: number }>`
    DELETE FROM oauth_states
    WHERE state = ${state}
    RETURNING next_path, expires_at
  `;
  if (!rows.length) return null;
  if (Number(rows[0].expires_at) < nowSec) return null;
  return String(rows[0].next_path || "/");
}

export async function saveSession(
  sessionId: string,
  user: UserRecord,
  accessToken: string,
  createdAt: string
): Promise<void> {
  const db = getDb();
  const name = user.name || user.nickname || "";
  await db.sql`
    INSERT INTO sessions (id, user_token, kakao_id, nickname, profile_image, access_token, created_at)
    VALUES (${sessionId}, ${user.userToken}, ${user.kakaoId}, ${name}, ${user.profileImage}, ${accessToken}, ${createdAt})
    ON CONFLICT (id) DO UPDATE SET
      user_token = EXCLUDED.user_token,
      kakao_id = EXCLUDED.kakao_id,
      nickname = EXCLUDED.nickname,
      profile_image = EXCLUDED.profile_image,
      access_token = EXCLUDED.access_token,
      created_at = EXCLUDED.created_at
  `;
}

async function hydrateSessionRow(row: any): Promise<SessionRecord> {
  const db = getDb();
  const userToken = String(row.user_token || "");
  let userObj: UserRecord;
  if (userToken) {
    const userRows = await db.sql<any>`
      SELECT * FROM users WHERE user_token = ${userToken}
    `;
    if (userRows.length > 0) {
      userObj = mapUserRow(userRows[0]);
    } else {
      const name = String(row.nickname || "").trim();
      userObj = {
        userToken,
        kakaoId: String(row.kakao_id || ""),
        name,
        nickname: name,
        profileImage: String(row.profile_image || ""),
        needsNameSetup: !name,
      };
    }
  } else {
    const name = String(row.nickname || "").trim();
    userObj = {
      userToken: "",
      kakaoId: String(row.kakao_id || ""),
      name,
      nickname: name,
      profileImage: String(row.profile_image || ""),
      needsNameSetup: !name,
    };
  }
  return {
    user: userObj,
    accessToken: String(row.access_token || ""),
    createdAt: String(row.created_at || ""),
  };
}

export async function getSession(sessionId: string): Promise<SessionRecord | null> {
  if (!sessionId) return null;
  const db = getDb();
  const rows = await db.sql<any>`SELECT * FROM sessions WHERE id = ${sessionId}`;
  if (!rows.length) return null;
  return hydrateSessionRow(rows[0]);
}

export async function deleteSession(sessionId: string): Promise<SessionRecord | null> {
  if (!sessionId) return null;
  const db = getDb();
  const rows = await db.sql<any>`
    DELETE FROM sessions WHERE id = ${sessionId} RETURNING *
  `;
  if (!rows.length) return null;
  return hydrateSessionRow(rows[0]);
}

// --- Room Repository ---
function mapParticipantRow(row: any): ParticipantRecord {
  const availability = safeJsonParse<Record<string, string>>(row.availability_json, {});
  const hasResponded =
    Boolean(row.has_responded) ||
    Object.values(availability).some((v) => v === "available" || v === "maybe");
  return {
    id: String(row.id),
    userToken: String(row.user_token || ""),
    kakaoId: String(row.kakao_id || ""),
    name: String(row.name || ""),
    profileImage: String(row.profile_image || ""),
    roles: safeJsonParse<string[]>(row.roles_json, []),
    availability,
    memos: safeJsonParse<Record<string, string>>(row.memos_json, {}),
    hasResponded,
    updatedAt: String(row.updated_at || ""),
  };
}

function mapConfirmedRow(row: any): ConfirmedScheduleRecord {
  return {
    id: String(row.id),
    date: String(row.date || ""),
    startTime: String(row.start_time || ""),
    endTime: String(row.end_time || ""),
    location: String(row.location || ""),
    note: String(row.note || ""),
    createdAt: String(row.created_at || ""),
  };
}

async function hydrateRoomRow(row: any): Promise<RoomRecord> {
  const db = getDb();
  const roomId = String(row.id);
  const [pRows, cRows] = await Promise.all([
    db.sql<any>`SELECT * FROM participants WHERE room_id = ${roomId} ORDER BY updated_at ASC, id ASC`,
    db.sql<any>`SELECT * FROM confirmed_schedules WHERE room_id = ${roomId} ORDER BY created_at ASC, id ASC`,
  ]);
  return {
    id: roomId,
    title: String(row.title || ""),
    teamType: String(row.team_type || "combined"),
    teamName: String(row.team_name || ""),
    hostUserToken: String(row.host_user_token || ""),
    hostKakaoId: String(row.host_kakao_id || ""),
    hostName: String(row.host_name || ""),
    invitePassword: String(row.invite_password || ""),
    roles: safeJsonParse<string[]>(row.roles_json, []),
    essentialRoles: safeJsonParse<string[]>(row.essential_roles_json, []),
    deadlineDate: String(row.deadline_date || ""),
    practiceStartDate: String(row.practice_start_date || ""),
    practiceEndDate: String(row.practice_end_date || ""),
    scheduleMode: String(row.schedule_mode || "dates"),
    dates: safeJsonParse<string[]>(row.dates_json, []),
    startHour: Number(row.start_hour ?? 9),
    endHour: Number(row.end_hour ?? 22),
    intervalMinutes: Number(row.interval_minutes ?? 30),
    createdAt: String(row.created_at || ""),
    participants: pRows.map(mapParticipantRow),
    confirmedSchedules: cRows.map(mapConfirmedRow),
  };
}

export async function getRoomById(roomId: string): Promise<RoomRecord | null> {
  await ensureDemoRoomsSeeded();
  const db = getDb();
  const rows = await db.sql<any>`SELECT * FROM rooms WHERE id = ${roomId}`;
  if (!rows.length) return null;
  return hydrateRoomRow(rows[0]);
}

export async function roomExists(roomId: string): Promise<boolean> {
  const db = getDb();
  const rows = await db.sql<{ id: string }>`SELECT id FROM rooms WHERE id = ${roomId}`;
  return rows.length > 0;
}

export async function listRoomsForUser(userToken: string, kakaoId: string): Promise<RoomRecord[]> {
  await ensureDemoRoomsSeeded();
  const db = getDb();
  const rows = await db.sql<any>`
    SELECT DISTINCT r.*
    FROM rooms r
    LEFT JOIN participants p ON p.room_id = r.id
    WHERE r.is_demo = 0
      AND (
        (${userToken} <> '' AND (r.host_user_token = ${userToken} OR p.user_token = ${userToken}))
        OR (${kakaoId} <> '' AND (r.host_kakao_id = ${kakaoId} OR p.kakao_id = ${kakaoId}))
      )
    ORDER BY r.created_at DESC
  `;
  return Promise.all(rows.map(hydrateRoomRow));
}

export async function saveRoom(room: RoomRecord): Promise<void> {
  const db = getDb();
  const isDemo = isDemoRoomId(room.id) ? 1 : 0;
  await db.sql`
    INSERT INTO rooms (
      id, title, team_type, team_name, host_user_token, host_kakao_id, host_name,
      invite_password, roles_json, essential_roles_json, deadline_date,
      practice_start_date, practice_end_date, schedule_mode, dates_json,
      start_hour, end_hour, interval_minutes, created_at, is_demo
    ) VALUES (
      ${room.id}, ${room.title}, ${room.teamType}, ${room.teamName},
      ${room.hostUserToken}, ${room.hostKakaoId}, ${room.hostName},
      ${room.invitePassword}, ${JSON.stringify(room.roles)}, ${JSON.stringify(room.essentialRoles)},
      ${room.deadlineDate}, ${room.practiceStartDate}, ${room.practiceEndDate},
      ${room.scheduleMode}, ${JSON.stringify(room.dates)},
      ${room.startHour}, ${room.endHour}, ${room.intervalMinutes},
      ${room.createdAt}, ${isDemo}
    )
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      team_type = EXCLUDED.team_type,
      team_name = EXCLUDED.team_name,
      host_user_token = EXCLUDED.host_user_token,
      host_kakao_id = EXCLUDED.host_kakao_id,
      host_name = EXCLUDED.host_name,
      invite_password = EXCLUDED.invite_password,
      roles_json = EXCLUDED.roles_json,
      essential_roles_json = EXCLUDED.essential_roles_json,
      deadline_date = EXCLUDED.deadline_date,
      practice_start_date = EXCLUDED.practice_start_date,
      practice_end_date = EXCLUDED.practice_end_date,
      schedule_mode = EXCLUDED.schedule_mode,
      dates_json = EXCLUDED.dates_json,
      start_hour = EXCLUDED.start_hour,
      end_hour = EXCLUDED.end_hour,
      interval_minutes = EXCLUDED.interval_minutes
  `;
}

export async function deleteRoomById(roomId: string): Promise<boolean> {
  const db = getDb();
  const rows = await db.sql<{ id: string }>`
    DELETE FROM rooms WHERE id = ${roomId} RETURNING id
  `;
  return rows.length > 0;
}

export async function updateRoomRoles(
  roomId: string,
  roles: string[],
  essentialRoles: string[]
): Promise<void> {
  const db = getDb();
  await db.sql`
    UPDATE rooms
    SET roles_json = ${JSON.stringify(roles)},
        essential_roles_json = ${JSON.stringify(essentialRoles)}
    WHERE id = ${roomId}
  `;
}

export async function saveParticipant(
  roomId: string,
  participant: ParticipantRecord
): Promise<void> {
  const db = getDb();
  await db.sql`
    INSERT INTO participants (
      id, room_id, user_token, kakao_id, name, profile_image,
      roles_json, availability_json, memos_json, has_responded, updated_at
    ) VALUES (
      ${participant.id}, ${roomId}, ${participant.userToken}, ${participant.kakaoId},
      ${participant.name}, ${participant.profileImage},
      ${JSON.stringify(participant.roles)},
      ${JSON.stringify(participant.availability)},
      ${JSON.stringify(participant.memos)},
      ${participant.hasResponded ? 1 : 0},
      ${participant.updatedAt}
    )
    ON CONFLICT (id) DO UPDATE SET
      user_token = EXCLUDED.user_token,
      kakao_id = EXCLUDED.kakao_id,
      name = EXCLUDED.name,
      profile_image = EXCLUDED.profile_image,
      roles_json = EXCLUDED.roles_json,
      availability_json = EXCLUDED.availability_json,
      memos_json = EXCLUDED.memos_json,
      has_responded = EXCLUDED.has_responded,
      updated_at = EXCLUDED.updated_at
  `;
}

export async function deleteParticipantById(
  roomId: string,
  participantId: string
): Promise<boolean> {
  const db = getDb();
  const rows = await db.sql<{ id: string }>`
    DELETE FROM participants WHERE room_id = ${roomId} AND id = ${participantId} RETURNING id
  `;
  return rows.length > 0;
}

export async function addConfirmedSchedule(
  roomId: string,
  entry: ConfirmedScheduleRecord
): Promise<void> {
  const db = getDb();
  await db.sql`
    INSERT INTO confirmed_schedules (
      id, room_id, date, start_time, end_time, location, note, created_at
    ) VALUES (
      ${entry.id}, ${roomId}, ${entry.date}, ${entry.startTime}, ${entry.endTime},
      ${entry.location}, ${entry.note}, ${entry.createdAt}
    )
  `;
}

export async function deleteConfirmedScheduleById(
  roomId: string,
  confirmId: string
): Promise<boolean> {
  const db = getDb();
  const rows = await db.sql<{ id: string }>`
    DELETE FROM confirmed_schedules WHERE room_id = ${roomId} AND id = ${confirmId} RETURNING id
  `;
  return rows.length > 0;
}

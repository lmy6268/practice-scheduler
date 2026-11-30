import crypto from "node:crypto";
import {
  addConfirmedSchedule,
  deleteConfirmedScheduleById,
  deleteParticipantById,
  deleteRoomById,
  getRoomById,
  listRoomsForUser,
  roomExists,
  saveParticipant,
  saveRoom,
  updateRoomRoles,
  type ConfirmedScheduleRecord,
  type ParticipantRecord,
  type RoomRecord,
  type UserRecord,
} from "./db";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const TEAM_TYPES = new Set(["instrument", "dance", "singer", "combined"]);
const SCHEDULE_MODES = new Set(["dates", "weekly"]);
const AVAILABILITY_VALUES = new Set(["available", "maybe"]);

export function nowIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

export function getTodayKstYmd(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "";
  const m = parts.find((p) => p.type === "month")?.value ?? "";
  const d = parts.find((p) => p.type === "day")?.value ?? "";
  return `${y}-${m}-${d}`;
}

function isDeadlineReached(deadlineDate?: string): boolean {
  const clean = (deadlineDate || "").trim();
  if (!clean) return false;
  return getTodayKstYmd() >= clean;
}

function isRoomResponsesClosed(room: RoomRecord): boolean {
  return Boolean(room.responsesClosed) || isDeadlineReached(room.deadlineDate);
}

export function slugifyId(prefix = "room"): string {
  return `${prefix}-${crypto.randomBytes(6).toString("hex")}`;
}

export function sanitizeNextPath(raw: string | null | undefined): string {
  if (!raw) return "/";
  const text = String(raw).trim();
  if (!text.startsWith("/") || text.startsWith("//")) return "/";
  return text.slice(0, 200);
}

function sanitizeRoles(rawRoles: unknown): string[] {
  if (!Array.isArray(rawRoles)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of rawRoles) {
    if (typeof item !== "string") continue;
    const text = item.trim();
    if (text && !seen.has(text)) {
      seen.add(text);
      cleaned.push(text.slice(0, 30));
    }
  }
  return cleaned;
}

function sanitizeDateStr(raw: unknown, fieldLabel = "날짜"): string {
  if (raw === null || raw === undefined) return "";
  const text = String(raw).trim();
  if (!text) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw new HttpError(400, `${fieldLabel} 형식은 YYYY-MM-DD 여야 합니다.`);
  }
  const [y, m, d] = text.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    throw new HttpError(400, `${fieldLabel} 형식은 YYYY-MM-DD 여야 합니다.`);
  }
  return text;
}

function sanitizeDates(rawDates: unknown): string[] {
  if (!Array.isArray(rawDates)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of rawDates) {
    if (typeof item !== "string") continue;
    const text = item.trim();
    if (text && !seen.has(text)) {
      seen.add(text);
      cleaned.push(text.slice(0, 20));
    }
  }
  return cleaned;
}

function sanitizeAvailability(rawAvail: unknown): Record<string, string> {
  if (!rawAvail || typeof rawAvail !== "object" || Array.isArray(rawAvail)) return {};
  const cleaned: Record<string, string> = {};
  for (const [key, val] of Object.entries(rawAvail as Record<string, unknown>)) {
    if (!key.includes("|")) continue;
    if (typeof val === "string" && AVAILABILITY_VALUES.has(val)) {
      cleaned[key.slice(0, 40)] = "available";
    }
  }
  return cleaned;
}

function sanitizeMemos(rawMemos: unknown): Record<string, string> {
  if (!rawMemos || typeof rawMemos !== "object" || Array.isArray(rawMemos)) return {};
  const cleaned: Record<string, string> = {};
  for (const [key, val] of Object.entries(rawMemos as Record<string, unknown>)) {
    if (typeof val !== "string") continue;
    const k = key.trim();
    const text = val.trim();
    if (k && text) {
      cleaned[k.slice(0, 20)] = text.slice(0, 120);
    }
  }
  return cleaned;
}

export function isRoomHost(room: RoomRecord, user: UserRecord | null): boolean {
  if (!user) return false;
  const hostToken = room.hostUserToken.trim();
  const userToken = user.userToken.trim();
  if (hostToken) {
    return Boolean(userToken && hostToken === userToken);
  }
  const hostKakaoId = room.hostKakaoId.trim();
  if (!hostKakaoId) return true;
  return hostKakaoId === user.kakaoId.trim();
}

function isRoomParticipant(room: RoomRecord, user: UserRecord | null): boolean {
  if (!user) return false;
  const userToken = user.userToken.trim();
  const userKakaoId = user.kakaoId.trim();
  return room.participants.some((p) => {
    if (userToken && p.userToken.trim() === userToken) return true;
    if (userKakaoId && p.kakaoId.trim() === userKakaoId) return true;
    return false;
  });
}

function verifyRoomAccess(room: RoomRecord, user: UserRecord, invitePassword = ""): void {
  const expectedPw = room.invitePassword.trim();
  if (!expectedPw) return;
  if (isRoomHost(room, user) || isRoomParticipant(room, user)) return;
  if (invitePassword.trim() !== expectedPw) {
    throw new HttpError(403, "방 비밀번호가 일치하지 않습니다.");
  }
}

export function sanitizeParticipant(p: ParticipantRecord): ParticipantRecord {
  const availability = { ...(p.availability || {}) };
  const hasResponded =
    Boolean(p.hasResponded) ||
    Object.values(availability).some((v) => v === "available" || v === "maybe");
  return {
    id: p.id,
    userToken: p.userToken || "",
    kakaoId: p.kakaoId || "",
    name: p.name,
    profileImage: p.profileImage || "",
    roles: [...(p.roles || [])],
    availability,
    memos: { ...(p.memos || {}) },
    hasResponded,
    updatedAt: p.updatedAt || "",
  };
}

export function sanitizeRoom(room: RoomRecord, user: UserRecord | null) {
  const participants = room.participants.map(sanitizeParticipant);
  const userToken = user?.userToken.trim() || "";
  const userKakaoId = user?.kakaoId.trim() || "";
  let myParticipant: ParticipantRecord | null = null;
  if (userToken) {
    myParticipant = participants.find((p) => p.userToken === userToken) || null;
  }
  if (!myParticipant && userKakaoId) {
    myParticipant = participants.find((p) => p.kakaoId === userKakaoId) || null;
  }
  return {
    id: room.id,
    title: room.title,
    teamType: room.teamType,
    teamName: room.teamName || "",
    hostUserToken: room.hostUserToken || "",
    hostKakaoId: room.hostKakaoId || "",
    hostName: room.hostName || "",
    isHost: isRoomHost(room, user),
    invitePassword: room.invitePassword || "",
    roles: [...room.roles],
    essentialRoles: [...room.essentialRoles],
    deadlineDate: room.deadlineDate || "",
    practiceStartDate: room.practiceStartDate || "",
    practiceEndDate: room.practiceEndDate || "",
    scheduleMode: room.scheduleMode,
    dates: [...room.dates],
    startHour: room.startHour,
    endHour: room.endHour,
    intervalMinutes: room.intervalMinutes,
    responsesClosed: isRoomResponsesClosed(room),
    createdAt: room.createdAt || "",
    participants,
    myParticipant,
    confirmedSchedules: [...room.confirmedSchedules],
  };
}

function summarizeRoom(room: RoomRecord, user: UserRecord | null) {
  return {
    id: room.id,
    title: room.title,
    teamType: room.teamType,
    teamName: room.teamName || "",
    isHost: isRoomHost(room, user),
    deadlineDate: room.deadlineDate || "",
    practiceStartDate: room.practiceStartDate || "",
    practiceEndDate: room.practiceEndDate || "",
    scheduleMode: room.scheduleMode,
    participantCount: room.participants.length,
    confirmedCount: room.confirmedSchedules.length,
    responsesClosed: isRoomResponsesClosed(room),
    createdAt: room.createdAt || "",
  };
}

async function getRoomOrThrow(roomId: string): Promise<RoomRecord> {
  const room = await getRoomById(roomId);
  if (!room) {
    throw new HttpError(404, "해당 연습방을 찾을 수 없습니다.");
  }
  return room;
}

export async function listMyRooms(user: UserRecord) {
  const userToken = user.userToken.trim();
  const kakaoId = user.kakaoId.trim();
  if (!userToken && !kakaoId) return [];
  const matched = await listRoomsForUser(userToken, kakaoId);
  return matched.map((r) => summarizeRoom(r, user));
}

export async function createRoom(payload: Record<string, any>, user: UserRecord) {
  const title = String(payload.title || "").trim();
  if (!title) throw new HttpError(400, "방 이름을 입력해 주세요.");

  const teamType = String(payload.teamType || "combined").trim();
  if (!TEAM_TYPES.has(teamType)) {
    throw new HttpError(400, "올바른 팀 유형을 선택해 주세요.");
  }

  const teamName = String(payload.teamName || "").trim().slice(0, 30);

  const scheduleMode = String(payload.scheduleMode || "dates").trim();
  if (!SCHEDULE_MODES.has(scheduleMode)) {
    throw new HttpError(400, "올바른 일정 방식을 선택해 주세요.");
  }

  const dates = sanitizeDates(payload.dates);
  if (!dates.length) {
    throw new HttpError(400, "최소 1개 이상의 날짜 또는 요일을 선택해 주세요.");
  }

  const roles = sanitizeRoles(payload.roles);
  const essentialRaw = sanitizeRoles(payload.essentialRoles);
  const essentialRoles = essentialRaw.filter((r) => roles.includes(r));

  const startHour = Number(payload.startHour ?? 9);
  const endHour = Number(payload.endHour ?? 22);
  const intervalMinutes = 30;
  if (!Number.isInteger(startHour) || !Number.isInteger(endHour)) {
    throw new HttpError(400, "시간 설정 값이 올바르지 않습니다.");
  }
  if (!(0 <= startHour && startHour < endHour && endHour <= 24)) {
    throw new HttpError(400, "시작 시각은 종료 시각보다 빨라야 합니다.");
  }

  const deadlineDate = sanitizeDateStr(payload.deadlineDate ?? "", "프로젝트 마감일자");
  const practiceStart = sanitizeDateStr(payload.practiceStartDate ?? "", "연습 시작일");
  const practiceEnd = sanitizeDateStr(payload.practiceEndDate ?? "", "연습 종료일");
  if (practiceStart && practiceEnd && practiceStart > practiceEnd) {
    throw new HttpError(400, "연습 시작일은 종료일보다 빠르거나 같아야 합니다.");
  }
  if (deadlineDate && practiceEnd && practiceEnd > deadlineDate) {
    throw new HttpError(400, "연습 종료일은 마감일을 넘길 수 없습니다.");
  }

  const invitePassword = String(payload.invitePassword || "").trim();
  if (!invitePassword) {
    throw new HttpError(400, "방 비밀번호를 입력해 주세요.");
  }
  if (!/^\d{6}$/.test(invitePassword)) {
    throw new HttpError(400, "방 비밀번호는 숫자 6자리로 입력해 주세요.");
  }

  let roomId = slugifyId("room");
  while (await roomExists(roomId)) {
    roomId = slugifyId("room");
  }

  const room: RoomRecord = {
    id: roomId,
    title: title.slice(0, 60),
    teamType,
    teamName,
    hostUserToken: user.userToken || "",
    hostKakaoId: user.kakaoId || "",
    hostName: (user.name || user.nickname || "").slice(0, 30),
    invitePassword: invitePassword.slice(0, 32),
    roles,
    essentialRoles,
    deadlineDate,
    practiceStartDate: practiceStart,
    practiceEndDate: practiceEnd,
    scheduleMode,
    dates,
    startHour,
    endHour,
    intervalMinutes,
    responsesClosed: false,
    createdAt: nowIso(),
    participants: [],
    confirmedSchedules: [],
  };

  await saveRoom(room);
  return sanitizeRoom(room, user);
}

export async function verifyRoom(roomId: string, user: UserRecord, password: string) {
  const room = await getRoomOrThrow(roomId);
  const expectedPw = room.invitePassword.trim();
  if (expectedPw && password.trim() !== expectedPw) {
    throw new HttpError(403, "방 비밀번호가 일치하지 않습니다.");
  }
  return sanitizeRoom(room, user);
}

export async function getRoom(roomId: string, user: UserRecord, invitePassword = "") {
  const room = await getRoomOrThrow(roomId);
  verifyRoomAccess(room, user, invitePassword);
  return sanitizeRoom(room, user);
}

export async function getRoomMeta(roomId: string) {
  const room = await getRoomOrThrow(roomId);
  return {
    id: room.id,
    title: room.title,
    deadlineDate: room.deadlineDate || "",
    scheduleMode: room.scheduleMode,
    responsesClosed: isRoomResponsesClosed(room),
  };
}

export async function updateRoom(roomId: string, user: UserRecord, payload: Record<string, any>) {
  const room = await getRoomOrThrow(roomId);
  if (!isRoomHost(room, user)) {
    throw new HttpError(403, "방장만 방 설정을 변경할 수 있습니다.");
  }

  if ("title" in payload) {
    const title = String(payload.title || "").trim();
    if (!title) throw new HttpError(400, "방 이름을 입력해 주세요.");
    room.title = title.slice(0, 60);
  }
  if ("teamName" in payload) {
    room.teamName = String(payload.teamName || "").trim().slice(0, 30);
  }
  if ("deadlineDate" in payload) {
    room.deadlineDate = sanitizeDateStr(payload.deadlineDate ?? "", "프로젝트 마감일자");
  }

  let newStart = room.practiceStartDate || "";
  let newEnd = room.practiceEndDate || "";
  if ("practiceStartDate" in payload) {
    newStart = sanitizeDateStr(payload.practiceStartDate ?? "", "연습 시작일");
  }
  if ("practiceEndDate" in payload) {
    newEnd = sanitizeDateStr(payload.practiceEndDate ?? "", "연습 종료일");
  }
  if (newStart && newEnd && newStart > newEnd) {
    throw new HttpError(400, "연습 시작일은 종료일보다 빠르거나 같아야 합니다.");
  }
  if (
    ("deadlineDate" in payload || "practiceStartDate" in payload || "practiceEndDate" in payload) &&
    room.deadlineDate &&
    newEnd &&
    newEnd > room.deadlineDate
  ) {
    throw new HttpError(400, "연습 종료일은 마감일을 넘길 수 없습니다.");
  }
  room.practiceStartDate = newStart;
  room.practiceEndDate = newEnd;

  if ("dates" in payload) {
    const dates = sanitizeDates(payload.dates);
    if (!dates.length) {
      throw new HttpError(400, "최소 1개 이상의 날짜 또는 요일을 선택해 주세요.");
    }
    room.dates = dates;
  }

  if ("roles" in payload) {
    const roles = sanitizeRoles(payload.roles);
    room.roles = roles;
    room.essentialRoles = room.essentialRoles.filter((r) => roles.includes(r));
  }

  if ("responsesClosed" in payload) {
    const nextClosed = Boolean(payload.responsesClosed);
    if (!nextClosed && isDeadlineReached(room.deadlineDate)) {
      throw new HttpError(
        400,
        "마감일이 지나 응답을 다시 열 수 없습니다. 방 설정에서 마감일을 변경하거나 해제해 주세요."
      );
    }
    room.responsesClosed = nextClosed;
  }

  const startHour = "startHour" in payload ? Number(payload.startHour) : room.startHour;
  const endHour = "endHour" in payload ? Number(payload.endHour) : room.endHour;
  const intervalMinutes =
    "intervalMinutes" in payload ? Number(payload.intervalMinutes) : room.intervalMinutes;

  if (!Number.isInteger(startHour) || !Number.isInteger(endHour) || !Number.isInteger(intervalMinutes)) {
    throw new HttpError(400, "시간 설정 값이 올바르지 않습니다.");
  }
  if (!(0 <= startHour && startHour < endHour && endHour <= 24)) {
    throw new HttpError(400, "시작 시각은 종료 시각보다 빨라야 합니다.");
  }
  if (intervalMinutes !== 30 && intervalMinutes !== 60) {
    throw new HttpError(400, "시간 단위는 30분 또는 1시간만 가능합니다.");
  }
  room.startHour = startHour;
  room.endHour = endHour;
  room.intervalMinutes = intervalMinutes;

  const newInvitePw = String(payload.newInvitePassword || "").trim();
  if (newInvitePw) {
    if (!/^\d{6}$/.test(newInvitePw)) {
      throw new HttpError(400, "새 방 비밀번호는 숫자 6자리로 입력해 주세요.");
    }
    room.invitePassword = newInvitePw;
  }

  await saveRoom(room);
  return sanitizeRoom(room, user);
}

export async function deleteRoom(roomId: string, user: UserRecord): Promise<void> {
  const room = await getRoomOrThrow(roomId);
  if (!isRoomHost(room, user)) {
    throw new HttpError(403, "방장만 방을 삭제할 수 있습니다.");
  }
  await deleteRoomById(roomId);
}

export async function upsertParticipant(
  roomId: string,
  user: UserRecord,
  payload: Record<string, any>,
  invitePassword = ""
) {
  const userToken = user.userToken.trim();
  const kakaoId = user.kakaoId.trim();
  const name = String(payload.name || user.name || user.nickname || "").trim();
  if (!name) throw new HttpError(400, "이름을 입력해 주세요.");

  const roles = sanitizeRoles(payload.roles);
  if (roles.length > 1) {
    throw new HttpError(400, "역할은 한 가지만 선택할 수 있습니다.");
  }

  const availability = sanitizeAvailability(payload.availability);
  const memos = sanitizeMemos(payload.memos);

  const room = await getRoomOrThrow(roomId);
  verifyRoomAccess(room, user, invitePassword);

  let existing: ParticipantRecord | undefined;
  if (userToken) {
    existing = room.participants.find((p) => p.userToken === userToken);
  }
  if (!existing && kakaoId) {
    existing = room.participants.find((p) => p.kakaoId === kakaoId);
  }

  if (isRoomResponsesClosed(room)) {
    const isScheduleUpdate = "availability" in payload || "memos" in payload;
    if (!existing || isScheduleUpdate) {
      throw new HttpError(403, "응답이 마감되어 더 이상 일정을 등록하거나 수정할 수 없습니다.");
    }
  }

  const cleanName = name.slice(0, 30);

  let saved: ParticipantRecord;
  if (existing) {
    if (userToken) existing.userToken = userToken;
    if (kakaoId) existing.kakaoId = kakaoId;
    existing.name = cleanName;
    existing.profileImage = user.profileImage || "";
    existing.roles = roles;
    if ("availability" in payload) {
      existing.availability = availability;
      existing.hasResponded = true;
    }
    if ("memos" in payload) {
      existing.memos = memos;
    }
    existing.updatedAt = nowIso();
    saved = existing;
  } else {
    saved = {
      id: slugifyId("p"),
      userToken,
      kakaoId,
      name: cleanName,
      profileImage: user.profileImage || "",
      roles,
      availability,
      memos,
      hasResponded: "availability" in payload,
      updatedAt: nowIso(),
    };
    room.participants.push(saved);
  }

  await saveParticipant(roomId, saved);

  let rolesChanged = false;
  for (const role of roles) {
    if (!room.roles.includes(role)) {
      room.roles.push(role);
      rolesChanged = true;
    }
  }
  if (rolesChanged) {
    await updateRoomRoles(roomId, room.roles, room.essentialRoles);
  }

  return {
    room: sanitizeRoom(room, user),
    participant: sanitizeParticipant(saved),
  };
}

export async function deleteParticipant(
  roomId: string,
  user: UserRecord,
  participantId: string
) {
  const room = await getRoomOrThrow(roomId);
  const target = room.participants.find((p) => p.id === participantId);
  if (!target) {
    throw new HttpError(404, "참여자 정보를 찾을 수 없습니다.");
  }
  const userToken = user.userToken.trim();
  const targetToken = target.userToken.trim();
  const isSelf =
    targetToken && userToken
      ? targetToken === userToken
      : target.kakaoId === user.kakaoId;

  if (!isSelf && !isRoomHost(room, user)) {
    throw new HttpError(403, "본인 또는 방장만 참여자를 삭제할 수 있습니다.");
  }

  await deleteParticipantById(roomId, participantId);
  room.participants = room.participants.filter((p) => p.id !== participantId);
  return sanitizeRoom(room, user);
}

export async function confirmSchedule(
  roomId: string,
  user: UserRecord,
  payload: Record<string, any>
) {
  const dateVal = String(payload.date || "").trim();
  const startTime = String(payload.startTime || "").trim();
  const endTime = String(payload.endTime || "").trim();
  const location = String(payload.location || "").trim();
  const note = String(payload.note || "").trim();

  if (!dateVal || !startTime || !endTime) {
    throw new HttpError(400, "확정 날짜와 시작/종료 시간을 입력해 주세요.");
  }
  if (startTime >= endTime) {
    throw new HttpError(400, "종료 시간은 시작 시간보다 늦어야 합니다.");
  }

  const room = await getRoomOrThrow(roomId);
  if (!isRoomHost(room, user)) {
    throw new HttpError(403, "방장만 일정을 확정할 수 있습니다.");
  }

  const entry: ConfirmedScheduleRecord = {
    id: slugifyId("conf"),
    date: dateVal.slice(0, 20),
    startTime: startTime.slice(0, 10),
    endTime: endTime.slice(0, 10),
    location: location.slice(0, 60),
    note: note.slice(0, 120),
    createdAt: nowIso(),
  };

  await addConfirmedSchedule(roomId, entry);
  room.confirmedSchedules.push(entry);
  return sanitizeRoom(room, user);
}

export async function deleteConfirmedSchedule(
  roomId: string,
  user: UserRecord,
  confirmId: string
) {
  const room = await getRoomOrThrow(roomId);
  if (!isRoomHost(room, user)) {
    throw new HttpError(403, "방장만 확정 일정을 취소할 수 있습니다.");
  }
  const deleted = await deleteConfirmedScheduleById(roomId, confirmId);
  if (!deleted) {
    throw new HttpError(404, "확정 일정을 찾을 수 없습니다.");
  }
  room.confirmedSchedules = room.confirmedSchedules.filter((c) => c.id !== confirmId);
  return sanitizeRoom(room, user);
}

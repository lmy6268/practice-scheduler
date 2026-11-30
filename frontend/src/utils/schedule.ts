import type { ConfirmedSchedule, Participant, Room } from "../types";

export const WEEKDAYS_KO = ["일", "월", "화", "수", "목", "금", "토"] as const;
export const WEEKLY_ORDER = ["월", "화", "수", "목", "금", "토", "주일"] as const;

export const AUTH_ERROR_MESSAGES: Record<string, string> = {
  not_configured: "카카오 REST API 키가 설정되지 않았습니다. .env 파일을 확인해 주세요.",
  kakao_denied: "카카오 로그인이 취소되었습니다.",
  invalid_state: "로그인 요청이 만료되었습니다. 다시 시도해 주세요.",
  kakao_failed: "카카오 인증 처리 중 오류가 발생했습니다. Redirect URI 및 앱 설정을 확인해 주세요.",
};

export function parseLocalDate(yyyyMmDd: string): Date | null {
  const parts = String(yyyyMmDd).split("-");
  if (parts.length !== 3) return null;
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  return new Date(y, m - 1, d);
}

export function formatLocalYmd(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayYmd(): string {
  const now = new Date();
  return formatLocalYmd(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function addDaysYmd(ymd: string, days: number): string {
  const dt = parseLocalDate(ymd);
  if (!dt) return ymd;
  dt.setDate(dt.getDate() + days);
  return formatLocalYmd(dt);
}

export interface DdayInfo {
  text: string;
  fullLabel: string;
  isPast: boolean;
}

export function formatDeadlineDday(deadlineDate?: string): DdayInfo | null {
  if (!deadlineDate) return null;
  const target = parseLocalDate(deadlineDate);
  if (!target) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const m = target.getMonth() + 1;
  const d = target.getDate();
  if (diffDays === 0) {
    return { text: "D-DAY", fullLabel: `마감 ${m}/${d} · D-DAY`, isPast: false };
  }
  if (diffDays > 0) {
    return {
      text: `D-${diffDays}`,
      fullLabel: `마감 ${m}/${d} · D-${diffDays}`,
      isPast: false,
    };
  }
  return {
    text: `D+${Math.abs(diffDays)}`,
    fullLabel: `마감 ${m}/${d} · D+${Math.abs(diffDays)}`,
    isPast: true,
  };
}

export function formatDateShort(dateKey: string, scheduleMode: "dates" | "weekly"): string {
  if (scheduleMode === "weekly") {
    return dateKey === "주일" ? "주일" : `${dateKey}요일`;
  }
  const dt = parseLocalDate(dateKey);
  if (!dt) return dateKey;
  const m = dt.getMonth() + 1;
  const d = dt.getDate();
  const wd = dt.getDay() === 0 ? "주일" : WEEKDAYS_KO[dt.getDay()];
  return `${m}/${d}(${wd})`;
}

export function formatDateLong(dateKey: string, scheduleMode: "dates" | "weekly"): string {
  if (scheduleMode === "weekly") {
    return dateKey === "주일" ? "주일 (일요일)" : `${dateKey}요일`;
  }
  const dt = parseLocalDate(dateKey);
  if (!dt) return dateKey;
  const m = dt.getMonth() + 1;
  const d = dt.getDate();
  const wd = dt.getDay() === 0 ? "주일" : `${WEEKDAYS_KO[dt.getDay()]}요일`;
  return `${m}월 ${d}일 (${wd})`;
}

export function formatHourLabel(hour: number): string {
  return `${hour}시`;
}

export function buildTimeSlots(
  startHour: number,
  endHour: number,
  intervalMinutes: number
): string[] {
  const slots: string[] = [];
  for (let mins = startHour * 60; mins < endHour * 60; mins += intervalMinutes) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
  }
  return slots;
}

export function addMinutesToTimeStr(timeStr: string, addMinutes: number): string {
  const [h, m] = timeStr.split(":").map(Number);
  const total = h * 60 + m + addMinutes;
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, "0")}:${String(nm).padStart(2, "0")}`;
}

export function formatTimeSlotRange(timeStr: string, intervalMinutes: number): string {
  return `${timeStr}~${addMinutesToTimeStr(timeStr, intervalMinutes)}`;
}

export function generateDateRange(startStr: string, endStr: string): string[] {
  const startDt = parseLocalDate(startStr);
  const endDt = parseLocalDate(endStr);
  if (!startDt || !endDt || startDt > endDt) return [];
  const list: string[] = [];
  const cur = new Date(startDt.getFullYear(), startDt.getMonth(), startDt.getDate());
  while (cur <= endDt && list.length < 120) {
    list.push(formatLocalYmd(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return list;
}

export function getRoleColorClass(roleName: string): string {
  let hash = 0;
  for (let i = 0; i < roleName.length; i += 1) {
    hash = (hash * 31 + roleName.charCodeAt(i)) >>> 0;
  }
  return `role-c${hash % 8}`;
}

export function getRoomYearMonths(room: Room): Array<{ year: number; month: number; key: string }> {
  const seen = new Set<string>();
  const list: Array<{ year: number; month: number; key: string }> = [];
  (room.dates || []).forEach((dateStr) => {
    const dt = parseLocalDate(dateStr);
    if (!dt) return;
    const key = `${dt.getFullYear()}-${dt.getMonth()}`;
    if (!seen.has(key)) {
      seen.add(key);
      list.push({ year: dt.getFullYear(), month: dt.getMonth(), key });
    }
  });
  list.sort((a, b) => a.year - b.year || a.month - b.month);
  return list;
}

export function extractRoomIdFromLocation(): string {
  const pathMatch = window.location.pathname.match(/^\/r\/([^/]+)\/?$/);
  if (pathMatch) return decodeURIComponent(pathMatch[1]);
  const hashMatch = window.location.hash.match(/^#room=(.+)$/);
  if (hashMatch) return decodeURIComponent(hashMatch[1]);
  return "";
}

export function extractRoomIdFromInput(raw: string): string {
  const text = String(raw || "").trim();
  if (!text) return "";
  const pathMatch = text.match(/\/r\/([^/?#]+)/);
  if (pathMatch) return decodeURIComponent(pathMatch[1]);
  const hashMatch = text.match(/#room=([^&#]+)/);
  if (hashMatch) return decodeURIComponent(hashMatch[1]);
  return text;
}

export function getStoredPassword(roomId: string): string {
  return sessionStorage.getItem(`room_pw_${roomId}`) || "";
}

export function setStoredPassword(roomId: string, pw: string): void {
  if (pw) sessionStorage.setItem(`room_pw_${roomId}`, pw);
}

export function removeStoredPassword(roomId: string): void {
  sessionStorage.removeItem(`room_pw_${roomId}`);
}

export function buildInviteText(room: Room, invitePw = "", fallbackPw = ""): string {
  const url = `${window.location.origin}/r/${encodeURIComponent(room.id)}`;
  const pw = invitePw || room.invitePassword || fallbackPw || "";
  const ddayInfo = formatDeadlineDday(room.deadlineDate);
  return [
    `[${room.title}] 일정 조율방이 열렸습니다.`,
    ddayInfo ? `프로젝트 마감: ${room.deadlineDate} (${ddayInfo.text})` : null,
    ``,
    `1. 링크로 참여하기`,
    `- 접속 링크: ${url}`,
    pw ? `- 방 비밀번호: ${pw}` : null,
    ``,
    `2. 방 코드로 참여하기`,
    `- 방 코드: ${room.id}`,
    pw ? `- 방 비밀번호: ${pw}` : null,
    ``,
    `카카오 로그인 후 방 비밀번호를 입력해 일정을 등록할 수 있습니다.`,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

export function buildConfirmedNoticeText(room: Room, item: ConfirmedSchedule): string {
  return [
    `[${room.title}] 연습 일정 확정 공지`,
    `일시: ${formatDateShort(item.date, room.scheduleMode)} ${item.startTime} ~ ${item.endTime}`,
    item.location ? `장소: ${item.location}` : null,
    item.note ? `안내: ${item.note}` : null,
    `모두 시간 맞춰 뵙겠습니다.`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function hasParticipantResponded(participant: Participant | null | undefined): boolean {
  if (!participant) return false;
  if (participant.hasResponded) return true;
  const avail = participant.availability || {};
  return Object.values(avail).some((v) => v === "available" || v === "maybe");
}

export interface SlotSummary {
  slotKey: string;
  available: Participant[];
  unavailable: Participant[];
  activeCount: number;
  score: number;
  essentialCovered: boolean;
  passesFilter: boolean;
}

export function computeSlotSummary(
  room: Room,
  slotKey: string,
  filterRoles: string[],
  essentialOnly: boolean
): SlotSummary {
  const participants = room.participants || [];
  const available: Participant[] = [];
  const unavailable: Participant[] = [];

  participants.forEach((p) => {
    const st = (p.availability || {})[slotKey];
    if (st === "available" || st === "maybe") available.push(p);
    else unavailable.push(p);
  });

  const coveredRoles = new Set<string>();
  available.forEach((p) => (p.roles || []).forEach((r) => coveredRoles.add(r)));

  const essentialRoles = room.essentialRoles || [];
  const essentialCovered =
    essentialRoles.length === 0 || essentialRoles.every((r) => coveredRoles.has(r));

  const passesRoleFilter = filterRoles.every((r) => coveredRoles.has(r));
  const passesEssentialFilter = !essentialOnly || essentialCovered;

  return {
    slotKey,
    available,
    unavailable,
    activeCount: available.length,
    score: available.length,
    essentialCovered,
    passesFilter: passesRoleFilter && passesEssentialFilter,
  };
}

export interface DaySummary {
  dateKey: string;
  totalUniqueCount: number;
  displayCount: number;
  maxCount: number;
  bestSlotKey: string;
  hasEssentialSlot: boolean;
  isConfirmed: boolean;
  filteredOut: boolean;
}

export function computeDaySummary(
  room: Room,
  dateKey: string,
  filterRoles: string[],
  essentialOnly: boolean
): DaySummary {
  const slots = buildTimeSlots(room.startHour, room.endHour, room.intervalMinutes);
  const hasFilter = essentialOnly || filterRoles.length > 0;
  const allAvailableIds = new Set<string>();
  const matchingAvailableIds = new Set<string>();
  let maxCount = 0;
  let maxMatchingCount = 0;
  let bestSlotKey = "";
  let bestSlotScore = -1;
  let hasEssentialSlot = false;

  slots.forEach((timeStr) => {
    const slotKey = `${dateKey}|${timeStr}`;
    const sum = computeSlotSummary(room, slotKey, filterRoles, essentialOnly);
    if (sum.activeCount > 0) {
      sum.available.forEach((p) => allAvailableIds.add(p.id || p.name));
      if (sum.activeCount > maxCount) maxCount = sum.activeCount;
      if (sum.essentialCovered) hasEssentialSlot = true;
    }
    if (sum.activeCount > 0 && sum.passesFilter) {
      sum.available.forEach((p) => matchingAvailableIds.add(p.id || p.name));
      if (sum.activeCount > maxMatchingCount) maxMatchingCount = sum.activeCount;
      const score = sum.activeCount + (sum.essentialCovered ? 0.5 : 0);
      if (score > bestSlotScore) {
        bestSlotScore = score;
        bestSlotKey = slotKey;
      }
    }
  });

  const displayCount = hasFilter ? matchingAvailableIds.size : allAvailableIds.size;
  const isConfirmed = (room.confirmedSchedules || []).some((c) => c.date === dateKey);

  return {
    dateKey,
    totalUniqueCount: allAvailableIds.size,
    displayCount,
    maxCount: hasFilter ? maxMatchingCount : maxCount,
    bestSlotKey,
    hasEssentialSlot,
    isConfirmed,
    filteredOut: hasFilter && allAvailableIds.size > 0 && matchingAvailableIds.size === 0,
  };
}

export function isSlotConfirmed(room: Room, dateKey: string, timeStr: string): boolean {
  return (room.confirmedSchedules || []).some(
    (c) => c.date === dateKey && timeStr >= c.startTime && timeStr < c.endTime
  );
}

export function getResultsDayLevel(count: number, total: number): number {
  if (count <= 0) return 0;
  const ratio = count / Math.max(1, total);
  if (ratio >= 0.75) return 3;
  if (ratio >= 0.4) return 2;
  return 1;
}

export function countDaySlots(availability: Record<string, string>, dayKey: string): number {
  let count = 0;
  const prefix = `${dayKey}|`;
  for (const [k, v] of Object.entries(availability)) {
    if (k.startsWith(prefix) && (v === "available" || v === "maybe")) {
      count += 1;
    }
  }
  return count;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    return true;
  } catch {
    return false;
  }
}

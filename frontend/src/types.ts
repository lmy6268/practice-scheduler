export interface AuthUser {
  id?: string;
  userToken?: string;
  kakaoId?: string;
  name?: string;
  nickname?: string;
  profileImage?: string;
  needsNameSetup?: boolean;
}

export interface AuthState {
  configured: boolean;
  redirectUri: string;
  authenticated: boolean;
  user: AuthUser | null;
}

export interface RoomSummary {
  id: string;
  title: string;
  participantCount: number;
  isHost?: boolean;
  deadlineDate?: string;
  responsesClosed?: boolean;
}

export interface Participant {
  id: string;
  name: string;
  roles: string[];
  availability: Record<string, string>;
  memos: Record<string, string>;
  hasResponded?: boolean;
}

export interface ConfirmedSchedule {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  location?: string;
  note?: string;
}

export interface Room {
  id: string;
  title: string;
  teamType?: string;
  teamName?: string;
  roles: string[];
  essentialRoles?: string[];
  deadlineDate?: string;
  practiceStartDate?: string;
  practiceEndDate?: string;
  scheduleMode: "dates" | "weekly";
  dates: string[];
  startHour: number;
  endHour: number;
  intervalMinutes: number;
  responsesClosed?: boolean;
  invitePassword?: string;
  isHost?: boolean;
  myParticipant?: Participant | null;
  participants: Participant[];
  confirmedSchedules?: ConfirmedSchedule[];
}

export interface RoomMeta {
  id?: string;
  title: string;
  deadlineDate?: string;
  responsesClosed?: boolean;
}

export type ViewName =
  | "login"
  | "nameSetup"
  | "home"
  | "gate"
  | "identity"
  | "workspace";

export type HomeMode = "join" | "create";
export type WorkspaceTab = "input" | "results";
export type RosterStatusFilter = "all" | "responded" | "pending";

export interface ToastItem {
  id: number;
  message: string;
}

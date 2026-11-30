import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AuthState,
  ConfirmedSchedule,
  HomeMode,
  Participant,
  Room,
  RoomMeta,
  RoomSummary,
  RosterStatusFilter,
  ToastItem,
  ViewName,
  WorkspaceTab,
} from "./types";
import { ApiError, apiRequest } from "./utils/api";
import {
  AUTH_ERROR_MESSAGES,
  buildConfirmedNoticeText,
  buildInviteText,
  copyToClipboard,
  countDaySlots,
  extractRoomIdFromLocation,
  getStoredPassword,
  parseLocalDate,
  removeStoredPassword,
  setStoredPassword,
} from "./utils/schedule";
import { hasSeenGuide, startWorkspaceGuide } from "./utils/guide";
import { Header } from "./components/Header";
import { useDialog } from "./components/DialogProvider";
import { ToastContainer } from "./components/ToastContainer";
import { InviteModal } from "./components/InviteModal";
import { ConfirmModal } from "./components/ConfirmModal";
import { HostSettingsModal } from "./components/HostSettingsModal";
import { PersonalSettingsModal } from "./components/PersonalSettingsModal";
import { LoginView } from "./views/LoginView";
import { NameSetupView } from "./views/NameSetupView";
import { HomeView } from "./views/HomeView";
import { GateView } from "./views/GateView";
import { IdentityView } from "./views/IdentityView";
import { WorkspaceView } from "./views/WorkspaceView";

export default function App() {
  const { openDialog, confirm } = useDialog();
  const [view, setView] = useState<ViewName>("login");
  const [booted, setBooted] = useState(false);

  const [auth, setAuth] = useState<AuthState>({
    configured: false,
    redirectUri: "",
    authenticated: false,
    user: null,
  });
  const [loginError, setLoginError] = useState("");
  const [nameSetupIsEdit, setNameSetupIsEdit] = useState(false);

  const [homeMode, setHomeMode] = useState<HomeMode>("join");
  const [myRooms, setMyRooms] = useState<RoomSummary[]>([]);

  const [gateRoomId, setGateRoomId] = useState("");
  const [gateMeta, setGateMeta] = useState<RoomMeta | null>(null);

  const [currentRoom, setCurrentRoom] = useState<Room | null>(null);
  const [currentRoomPassword, setCurrentRoomPassword] = useState("");
  const [currentParticipant, setCurrentParticipant] = useState<Participant | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("input");

  // Editor state
  const [availability, setAvailability] = useState<Record<string, string>>({});
  const [memos, setMemos] = useState<Record<string, string>>({});
  const [editorActiveDay, setEditorActiveDay] = useState("");
  const [editorCalendarYear, setEditorCalendarYear] = useState<number | null>(null);
  const [editorCalendarMonth, setEditorCalendarMonth] = useState<number | null>(null);
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Results state
  const [essentialOnly, setEssentialOnly] = useState(false);
  const [filterRoles, setFilterRoles] = useState<string[]>([]);
  const [rosterStatusFilter, setRosterStatusFilter] = useState<RosterStatusFilter>("all");
  const [rosterRoleFilter, setRosterRoleFilter] = useState("");
  const [resultsActiveDay, setResultsActiveDay] = useState("");
  const [selectedSlotKey, setSelectedSlotKey] = useState("");
  const [resultsCalendarYear, setResultsCalendarYear] = useState<number | null>(null);
  const [resultsCalendarMonth, setResultsCalendarMonth] = useState<number | null>(null);

  // Modals & UI
  const [inviteModalData, setInviteModalData] = useState<{
    room: Room;
    password: string;
    previewText: string;
  } | null>(null);
  const [confirmModalData, setConfirmModalData] = useState<{
    dateKey: string;
    startTime: string;
  } | null>(null);
  const [hostSettingsOpen, setHostSettingsOpen] = useState(false);
  const [personalSettingsOpen, setPersonalSettingsOpen] = useState(false);
  const [leavingRoom, setLeavingRoom] = useState(false);
  const [togglingResponsesClosed, setTogglingResponsesClosed] = useState(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);
  const authRef = useRef(auth);
  authRef.current = auth;

  const isAnyModalOpen = Boolean(
    inviteModalData || confirmModalData || hostSettingsOpen || personalSettingsOpen
  );

  useEffect(() => {
    if (!isAnyModalOpen) return;
    const scrollY = window.scrollY;
    const prevStyle = {
      position: document.body.style.position,
      top: document.body.style.top,
      left: document.body.style.left,
      right: document.body.style.right,
      width: document.body.style.width,
      overflow: document.body.style.overflow,
    };
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.position = prevStyle.position;
      document.body.style.top = prevStyle.top;
      document.body.style.left = prevStyle.left;
      document.body.style.right = prevStyle.right;
      document.body.style.width = prevStyle.width;
      document.body.style.overflow = prevStyle.overflow;
      window.scrollTo(0, scrollY);
    };
  }, [isAnyModalOpen]);

  const showToast = useCallback((message: string) => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev, { id, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  const copyText = useCallback(
    async (text: string, successMsg?: string) => {
      const ok = await copyToClipboard(text);
      if (ok) showToast(successMsg || "복사되었습니다!");
      else showToast("복사에 실패했습니다. 직접 드래그해서 복사해 주세요.");
    },
    [showToast]
  );

  const navigateView = useCallback((nextView: ViewName) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleUnauthorized = useCallback(() => {
    setAuth((prev) => ({ ...prev, authenticated: false, user: null }));
    setLoginError("로그인이 만료되었습니다. 카카오 로그인을 다시 진행해 주세요.");
    navigateView("login");
  }, [navigateView]);

  const request = useCallback(
    <T = any,>(url: string, options: RequestInit = {}) =>
      apiRequest<T>(url, options, handleUnauthorized),
    [handleUnauthorized]
  );

  const activateParticipantAndEnterWorkspace = useCallback(
    (room: Room, participant: Participant, defaultTab: WorkspaceTab = "input") => {
      setCurrentParticipant({ ...participant });

      const avail: Record<string, string> = {};
      for (const [k, v] of Object.entries(participant.availability || {})) {
        if (v === "available" || v === "maybe") {
          avail[k] = "available";
        }
      }
      const nextMemos = { ...(participant.memos || {}) };
      const roomDates = room.dates || [];
      const firstRegisteredDay = roomDates.find((d) => countDaySlots(avail, d) > 0) || "";

      setAvailability(avail);
      setMemos(nextMemos);
      setEditorActiveDay(firstRegisteredDay);

      if (room.scheduleMode === "dates" && roomDates.length) {
        const firstDt = parseLocalDate(firstRegisteredDay || roomDates[0]);
        setEditorCalendarYear(firstDt ? firstDt.getFullYear() : null);
        setEditorCalendarMonth(firstDt ? firstDt.getMonth() : null);
      } else {
        setEditorCalendarYear(null);
        setEditorCalendarMonth(null);
      }

      setActiveTab(defaultTab);
      navigateView("workspace");
    },
    [navigateView]
  );

  const enterRoom = useCallback(
    (room: Room, password = "") => {
      const resolvedPw = password || room.invitePassword || "";
      setCurrentRoom(room);
      setCurrentRoomPassword(resolvedPw);
      if (resolvedPw) {
        setStoredPassword(room.id, resolvedPw);
      }
      setCurrentParticipant(null);
      setSelectedSlotKey("");
      setResultsActiveDay("");
      setFilterRoles([]);
      setRosterRoleFilter("");
      setRosterStatusFilter("all");
      setEssentialOnly(false);

      if (room.scheduleMode === "dates" && (room.dates || []).length) {
        const firstDt = parseLocalDate(room.dates[0]);
        setResultsCalendarYear(firstDt ? firstDt.getFullYear() : null);
        setResultsCalendarMonth(firstDt ? firstDt.getMonth() : null);
      } else {
        setResultsCalendarYear(null);
        setResultsCalendarMonth(null);
      }

      if (room.responsesClosed) {
        if (room.myParticipant) {
          activateParticipantAndEnterWorkspace(room, room.myParticipant, "results");
        } else {
          setActiveTab("results");
          navigateView("workspace");
        }
      } else if (room.myParticipant) {
        activateParticipantAndEnterWorkspace(room, room.myParticipant, "input");
      } else {
        navigateView("identity");
      }
    },
    [activateParticipantAndEnterWorkspace, navigateView]
  );

  const loadAndRenderHome = useCallback(
    async (pushUrl = true, mode: HomeMode = "join", isAuthedOverride?: boolean) => {
      const isAuthed = isAuthedOverride ?? authRef.current.authenticated;
      if (!isAuthed) {
        setLoginError("");
        navigateView("login");
        return;
      }
      setCurrentRoom(null);
      setCurrentParticipant(null);
      setGateMeta(null);
      if (pushUrl && (window.location.pathname !== "/" || window.location.hash)) {
        window.history.pushState(null, "", "/");
      }
      setHomeMode(mode);
      navigateView("home");
      try {
        const data = await request<{ rooms?: RoomSummary[] }>("/api/rooms");
        setMyRooms(data.rooms || []);
      } catch {
        setMyRooms([]);
      }
    },
    [navigateView, request]
  );

  const openRoomById = useCallback(
    async (roomId: string, pushUrl = true, isAuthedOverride?: boolean) => {
      const targetPath = `/r/${encodeURIComponent(roomId)}`;
      if (pushUrl && window.location.pathname !== targetPath) {
        window.history.pushState(null, "", targetPath);
      }
      const isAuthed = isAuthedOverride ?? authRef.current.authenticated;
      if (!isAuthed) {
        setLoginError("");
        navigateView("login");
        return;
      }

      const savedPw = getStoredPassword(roomId);
      try {
        const headers: Record<string, string> = savedPw ? { "X-Room-Password": savedPw } : {};
        const data = await request<{ room: Room }>(`/api/rooms/${encodeURIComponent(roomId)}`, {
          headers,
        });
        enterRoom(data.room, savedPw || data.room.invitePassword || "");
        return;
      } catch (err: any) {
        if (err instanceof ApiError && err.status === 401) return;
        if (!(err instanceof ApiError && err.status === 403)) {
          showToast(err?.message || "존재하지 않는 방 링크입니다.");
          await loadAndRenderHome(true, "join", isAuthed);
          return;
        }
        removeStoredPassword(roomId);
      }

      try {
        const metaRes = await request<{ meta: RoomMeta }>(
          `/api/rooms/${encodeURIComponent(roomId)}/meta`
        );
        setGateRoomId(roomId);
        setGateMeta({ ...metaRes.meta, id: roomId });
        setCurrentRoom(null);
        setCurrentRoomPassword("");
        navigateView("gate");
      } catch {
        showToast("존재하지 않는 방 링크입니다.");
        await loadAndRenderHome(true, "join", isAuthed);
      }
    },
    [enterRoom, loadAndRenderHome, navigateView, request, showToast]
  );

  // Bootstrap on mount
  useEffect(() => {
    let cancelled = false;

    async function boot() {
      const params = new URLSearchParams(window.location.search);
      const authErrorCode = params.get("auth_error");
      if (authErrorCode) {
        params.delete("auth_error");
        const qs = params.toString();
        const cleanUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
        window.history.replaceState(null, "", cleanUrl);
      }

      let nextAuth: AuthState;
      try {
        const data = await apiRequest<any>("/api/auth/me");
        nextAuth = {
          configured: Boolean(data.configured),
          redirectUri: data.redirectUri || "",
          authenticated: Boolean(data.authenticated && data.user),
          user: data.user || null,
        };
      } catch {
        if (!cancelled) {
          setLoginError("서버 연결 상태를 확인해 주세요.");
          setView("login");
          setBooted(true);
        }
        return;
      }

      if (cancelled) return;
      setAuth(nextAuth);
      authRef.current = nextAuth;

      if (!nextAuth.authenticated) {
        setLoginError((authErrorCode && AUTH_ERROR_MESSAGES[authErrorCode]) || "");
        setView("login");
        setBooted(true);
        return;
      }

      if (nextAuth.user && nextAuth.user.needsNameSetup) {
        setNameSetupIsEdit(false);
        setView("nameSetup");
        setBooted(true);
        return;
      }

      const roomId = extractRoomIdFromLocation();
      if (roomId) {
        await openRoomById(roomId, false, true);
      } else {
        await loadAndRenderHome(false, "join", true);
      }
      if (!cancelled) {
        setBooted(true);
      }
    }

    boot();
    return () => {
      cancelled = true;
    };
  }, [loadAndRenderHome, openRoomById]);

  // 첫 로그인 사용자 가이드 (홈 화면 진입 시 1회)
  useEffect(() => {
    const u = auth.user;
    const userId = (u && (u.userToken || u.kakaoId || u.id)) || "";
    const inEditor =
      view === "workspace" &&
      activeTab === "input" &&
      Boolean(currentParticipant) &&
      !currentRoom?.responsesClosed;
    if (!booted || !inEditor || !auth.authenticated || !userId || isAnyModalOpen) return;
    if (hasSeenGuide(userId)) return;
    const timer = window.setTimeout(() => startWorkspaceGuide(userId), 600);
    return () => window.clearTimeout(timer);
  }, [booted, view, activeTab, currentParticipant, currentRoom?.responsesClosed, isAnyModalOpen, auth.authenticated, auth.user]);

// Browser back/forward navigation
useEffect(() => {
  const handlePopState = () => {
    if (!authRef.current.authenticated) {
      setLoginError("");
      navigateView("login");
      return;
    }
    const rid = extractRoomIdFromLocation();
    if (rid) openRoomById(rid, false);
    else loadAndRenderHome(false);
  };
  window.addEventListener("popstate", handlePopState);
  return () => window.removeEventListener("popstate", handlePopState);
}, [loadAndRenderHome, navigateView, openRoomById]);

// Handlers
const handleKakaoLogin = () => {
  if (!auth.configured) {
    showToast(".env에 KAKAO_REST_API_KEY를 먼저 설정해 주세요.");
    return;
  }
  const nextPath = window.location.pathname || "/";
  window.location.href = `/auth/kakao/login?next=${encodeURIComponent(nextPath)}`;
};

const handleSubmitName = async (name: string) => {
  const data = await request<{ user: AuthState["user"] }>("/api/auth/me", {
    method: "PUT",
    body: JSON.stringify({ name }),
  });
  setAuth((prev) => ({ ...prev, user: data.user }));
  showToast("이름이 저장되었습니다!");
  const roomId = extractRoomIdFromLocation();
  if (roomId) {
    await openRoomById(roomId, false, true);
  } else {
    await loadAndRenderHome(false, "join", true);
  }
};

const handleLogout = async () => {
  const ok = await confirm({
    title: "로그아웃할까요?",
    message: "로그아웃하면 로그인 화면으로 이동합니다.",
    icon: "log-out",
    confirmLabel: "로그아웃",
  });
  if (!ok) return;
  try {
    await request("/api/auth/logout", { method: "POST" });
  } catch {
    // Ignore network errors on logout
  }
  setAuth((prev) => ({ ...prev, authenticated: false, user: null }));
  setCurrentRoom(null);
  setCurrentParticipant(null);
  setMyRooms([]);
  if (window.location.pathname !== "/") {
    window.history.pushState(null, "", "/");
  }
  setLoginError("");
  navigateView("login");
  showToast("로그아웃되었습니다.");
};

const handleJoinByLink = async (roomId: string, pw: string) => {
  const data = await request<{ room: Room }>(
    `/api/rooms/${encodeURIComponent(roomId)}/verify`,
    {
      method: "POST",
      body: JSON.stringify({ password: pw }),
    }
  );
  window.history.pushState(null, "", `/r/${encodeURIComponent(data.room.id)}`);
  enterRoom(data.room, pw);
};

const handleCreateRoom = async (payload: Record<string, any>, invitePassword: string) => {
  try {
    const data = await request<{ room: Room }>("/api/rooms", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setStoredPassword(data.room.id, invitePassword);
    const previewText = buildInviteText(data.room, invitePassword);
    setInviteModalData({ room: data.room, password: invitePassword, previewText });
    return data.room;
  } catch (err: any) {
    showToast(err?.message || "방 생성에 실패했습니다.");
    return null;
  }
};

const handleVerifyGatePassword = async (pw: string) => {
  const data = await request<{ room: Room }>(
    `/api/rooms/${encodeURIComponent(gateRoomId)}/verify`,
    {
      method: "POST",
      body: JSON.stringify({ password: pw }),
    }
  );
  enterRoom(data.room, pw);
};

const handleSubmitIdentity = async (name: string, roles: string[]) => {
  if (!currentRoom) return;
  const data = await request<{ room: Room; participant: Participant }>(
    `/api/rooms/${encodeURIComponent(currentRoom.id)}/participants`,
    {
      method: "POST",
      headers: currentRoomPassword ? { "X-Room-Password": currentRoomPassword } : {},
      body: JSON.stringify({ name, roles }),
    }
  );
  setCurrentRoom(data.room);
  activateParticipantAndEnterWorkspace(data.room, data.participant, "input");
  showToast(`${name}님으로 입장했습니다!`);
};

const handleSavePersonalSettings = async (name: string, roles: string[]) => {
  if (!currentRoom) return;
  const data = await request<{ room: Room; participant: Participant }>(
    `/api/rooms/${encodeURIComponent(currentRoom.id)}/participants`,
    {
      method: "POST",
      headers: currentRoomPassword ? { "X-Room-Password": currentRoomPassword } : {},
      body: JSON.stringify({ name, roles }),
    }
  );
  setCurrentRoom(data.room);
  setCurrentParticipant({ ...data.participant });
  setPersonalSettingsOpen(false);
  showToast("개인 설정이 저장되었습니다!");
};

const handleSetSlotState = useCallback((slotKey: string, nextState: "available" | "none") => {
  setAvailability((prev) => {
    if (nextState === "none") {
      if (!(slotKey in prev)) return prev;
      const copy = { ...prev };
      delete copy[slotKey];
      return copy;
    }
    if (prev[slotKey] === "available") return prev;
    return { ...prev, [slotKey]: "available" };
  });
}, []);

const handleChangeMemo = useCallback((day: string, value: string) => {
  setMemos((prev) => {
    if (value.trim()) return { ...prev, [day]: value };
    const copy = { ...prev };
    delete copy[day];
    return copy;
  });
}, []);

const handleSaveSchedule = async () => {
  if (!currentRoom || !currentParticipant) return;
  if (currentRoom.responsesClosed) {
    showToast("응답이 마감되어 일정을 수정할 수 없습니다.");
    return;
  }
  const ok = await confirm({
    title: "내 일정을 저장할까요?",
    message: "저장하면 결과 탭에서 팀원들과 함께 확인할 수 있습니다.",
    icon: "check-circle",
    confirmLabel: "저장",
  });
  if (!ok) return;
  setSavingSchedule(true);
  try {
    const data = await request<{ room: Room; participant: Participant }>(
      `/api/rooms/${encodeURIComponent(currentRoom.id)}/participants`,
      {
        method: "POST",
        headers: currentRoomPassword ? { "X-Room-Password": currentRoomPassword } : {},
        body: JSON.stringify({
          name: currentParticipant.name,
          roles: currentParticipant.roles,
          availability,
          memos,
        }),
      }
    );
    setCurrentRoom(data.room);
    setCurrentParticipant({ ...data.participant });
    showToast("내 일정이 저장되었습니다!");
    setActiveTab("results");
  } catch (err: any) {
    showToast(err?.message || "저장에 실패했습니다.");
  } finally {
    setSavingSchedule(false);
  }
};

const handleCopyConfirmed = (item: ConfirmedSchedule) => {
  if (!currentRoom) return;
  copyText(buildConfirmedNoticeText(currentRoom, item), "카톡 확정 공지가 복사되었습니다!");
};

const handleDeleteConfirmed = async (cid: string) => {
  if (!currentRoom) return;
  const ok = await confirm({
    title: "확정 일정을 취소할까요?",
    message: "취소한 확정 일정은 되돌릴 수 없습니다.",
    icon: "alert",
    tone: "danger",
    confirmLabel: "일정 취소",
    cancelLabel: "닫기",
  });
  if (!ok) return;
  try {
    const data = await request<{ room: Room }>(
      `/api/rooms/${encodeURIComponent(currentRoom.id)}/confirm/${encodeURIComponent(cid)}`,
      { method: "DELETE" }
    );
    setCurrentRoom(data.room);
    showToast("확정 일정이 취소되었습니다.");
  } catch (err: any) {
    showToast(err?.message || "취소에 실패했습니다.");
  }
};

const handleConfirmSchedule = async (payload: {
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  note: string;
}) => {
  if (!currentRoom) return;
  const data = await request<{ room: Room }>(
    `/api/rooms/${encodeURIComponent(currentRoom.id)}/confirm`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
  setCurrentRoom(data.room);
  setConfirmModalData(null);
  showToast("연습 일정이 확정되었습니다!");
};

const handleSaveHostSettings = async (payload: Record<string, any>, newInvitePassword: string) => {
  if (!currentRoom) return;
  const data = await request<{ room: Room }>(
    `/api/rooms/${encodeURIComponent(currentRoom.id)}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
  const updated = data.room;
  setCurrentRoom(updated);
  if (newInvitePassword) {
    setCurrentRoomPassword(newInvitePassword);
    setStoredPassword(updated.id, newInvitePassword);
  }

  const validRoleSet = new Set(updated.roles || []);
  setFilterRoles((prev) => prev.filter((r) => validRoleSet.has(r)));

  const validDateSet = new Set(updated.dates || []);
  let nextEditorDay = editorActiveDay;
  if (nextEditorDay && !validDateSet.has(nextEditorDay)) {
    nextEditorDay = (updated.dates || []).find((d) => countDaySlots(availability, d) > 0) || "";
    setEditorActiveDay(nextEditorDay);
  }
  let nextResultsDay = resultsActiveDay;
  if (nextResultsDay && !validDateSet.has(nextResultsDay)) {
    nextResultsDay = "";
    setResultsActiveDay("");
    setSelectedSlotKey("");
  }
  if (updated.scheduleMode === "dates" && (updated.dates || []).length) {
    const dt = parseLocalDate(nextEditorDay || updated.dates[0]);
    if (dt) {
      setEditorCalendarYear(dt.getFullYear());
      setEditorCalendarMonth(dt.getMonth());
    }
    const resDt = parseLocalDate(nextResultsDay || updated.dates[0]);
    if (resDt) {
      setResultsCalendarYear(resDt.getFullYear());
      setResultsCalendarMonth(resDt.getMonth());
    }
  }

  if (updated.responsesClosed) {
    setActiveTab("results");
  }
  setHostSettingsOpen(false);
  showToast("방 설정이 저장되었습니다!");
};

const handleToggleResponsesClosed = async () => {
  if (!currentRoom || !currentRoom.isHost) {
    showToast("방장만 응답 마감 상태를 변경할 수 있습니다.");
    return;
  }
  const nextClosed = !Boolean(currentRoom.responsesClosed);
  const ok = await confirm(
    nextClosed
      ? {
        title: "응답을 마감할까요?",
        message: "마감하면 새로운 참여자 등록과 기존 일정 수정이 모두 잠깁니다.",
        icon: "lock",
        confirmLabel: "응답 마감",
      }
      : {
        title: "응답을 다시 열까요?",
        message: "팀원들이 다시 일정을 등록·수정할 수 있게 됩니다.",
        icon: "lock",
        confirmLabel: "다시 열기",
      }
  );
  if (!ok) return;
  setTogglingResponsesClosed(true);
  try {
    const data = await request<{ room: Room }>(
      `/api/rooms/${encodeURIComponent(currentRoom.id)}`,
      {
        method: "PUT",
        body: JSON.stringify({ responsesClosed: nextClosed }),
      }
    );
    setCurrentRoom(data.room);
    if (nextClosed) {
      setActiveTab("results");
    }
    showToast(
      nextClosed
        ? "응답이 마감되었습니다. 더 이상 등록 및 수정이 불가합니다."
        : "응답 마감이 해제되었습니다. 다시 일정을 등록·수정할 수 있습니다."
    );
  } catch (err: any) {
    showToast(err?.message || "응답 마감 상태 변경에 실패했습니다.");
  } finally {
    setTogglingResponsesClosed(false);
  }
};

const handleDeleteRoom = async () => {
  if (!currentRoom || !currentRoom.isHost) {
    showToast("방장만 방을 삭제할 수 있습니다.");
    return;
  }
  await request(`/api/rooms/${encodeURIComponent(currentRoom.id)}`, {
    method: "DELETE",
  });
  removeStoredPassword(currentRoom.id);
  setCurrentRoom(null);
  setCurrentRoomPassword("");
  setHostSettingsOpen(false);
  await loadAndRenderHome(true);
  showToast("방이 삭제되었습니다.");
};

const handleShareInvite = async () => {
  if (!currentRoom) return;
  const inviteText = buildInviteText(currentRoom, "", currentRoomPassword);
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const choice = await openDialog<"copy" | "share" | "cancel">({
    title: "초대 링크를 공유할까요?",
    message: "아래 초대 문구를 팀원들에게 보내 방에 초대할 수 있습니다.",
    icon: "share",
    preview: inviteText,
    actions: [
      { label: "취소", value: "cancel", variant: "ghost" },
      ...(canNativeShare
        ? [{ label: "공유하기", value: "share" as const, variant: "secondary" as const, icon: "share" as const }]
        : []),
      { label: "복사하기", value: "copy", variant: "primary", icon: "copy", autoFocus: true },
    ],
  });

  if (choice === "copy") {
    await copyText(inviteText, "방 초대 문구가 클립보드에 복사되었습니다!");
    return;
  }
  if (choice === "share") {
    try {
      await navigator.share({ title: `[${currentRoom.title}] 일정 조율방`, text: inviteText });
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      await copyText(inviteText, "공유에 실패해 초대 문구를 클립보드에 복사했습니다.");
    }
  }
};

const handleLeaveRoom = async () => {
  if (!currentRoom || currentRoom.isHost) return;
  const confirmed = await confirm({
    title: "방에서 나갈까요?",
    message: `'${currentRoom.title}' 방에서 나가면 내 참여 정보와 등록한 일정이 삭제되며 내 방 목록에서도 제거됩니다.`,
    icon: "log-out",
    tone: "danger",
    confirmLabel: "나가기",
  });
  if (!confirmed) return;

  const myPid =
    (currentRoom.myParticipant && currentRoom.myParticipant.id) ||
    (currentParticipant && currentParticipant.id);

  setLeavingRoom(true);
  try {
    if (myPid) {
      await request(
        `/api/rooms/${encodeURIComponent(currentRoom.id)}/participants/${encodeURIComponent(myPid)}`,
        { method: "DELETE" }
      );
    }
    removeStoredPassword(currentRoom.id);
    setCurrentRoom(null);
    setCurrentParticipant(null);
    setCurrentRoomPassword("");
    await loadAndRenderHome(true);
    showToast("방에서 나갔습니다.");
  } catch (err: any) {
    showToast(err?.message || "방 나가기에 실패했습니다.");
  } finally {
    setLeavingRoom(false);
  }
};

return (
  <>
    <Header
      view={view}
      auth={auth}
      currentRoom={currentRoom}
      hasParticipant={Boolean(currentParticipant || currentRoom?.myParticipant)}
      leavingRoom={leavingRoom}
      onGoHome={() => {
        if (auth.authenticated) loadAndRenderHome(true);
        else {
          setLoginError("");
          navigateView("login");
        }
      }}
      onBack={() => loadAndRenderHome(true, currentRoom ? "join" : homeMode)}
      onEditName={() => {
        if (!auth.authenticated) return;
        setNameSetupIsEdit(true);
        navigateView("nameSetup");
      }}
      onLogout={handleLogout}
      onOpenPersonalSettings={() => {
        if (!currentRoom || !(currentParticipant || currentRoom.myParticipant)) return;
        setPersonalSettingsOpen(true);
      }}
      onCopyInvite={handleShareInvite}
      onOpenHostSettings={() => {
        if (!currentRoom || !currentRoom.isHost) {
          showToast("방장만 방 설정을 변경할 수 있습니다.");
          return;
        }
        setHostSettingsOpen(true);
      }}
      onLeaveRoom={handleLeaveRoom}
    />

    <main className="app-main">
      {booted && view === "login" && (
        <LoginView auth={auth} errorMsg={loginError} onKakaoLogin={handleKakaoLogin} />
      )}

      {booted && view === "nameSetup" && (
        <NameSetupView
          isEdit={nameSetupIsEdit}
          initialName={(auth.user && (auth.user.name || auth.user.nickname)) || ""}
          onSubmitName={handleSubmitName}
        />
      )}

      {booted && view === "home" && (
        <HomeView
          mode={homeMode}
          myRooms={myRooms}
          onChangeMode={setHomeMode}
          onJoinByLink={handleJoinByLink}
          onOpenRoom={(roomId) => openRoomById(roomId, true)}
          onCreateRoom={handleCreateRoom}
          showToast={showToast}
        />
      )}

      {booted && view === "gate" && gateMeta && (
        <GateView
          meta={gateMeta}
          onVerifyPassword={handleVerifyGatePassword}
          onBackToHome={() => loadAndRenderHome(true)}
        />
      )}

      {booted && view === "identity" && currentRoom && (
        <IdentityView
          room={currentRoom}
          user={auth.user}
          currentParticipant={currentParticipant}
          onSubmitIdentity={handleSubmitIdentity}
          onViewResults={() => {
            setActiveTab("results");
            navigateView("workspace");
          }}
        />
      )}

      {booted && view === "workspace" && currentRoom && (
        <WorkspaceView
          room={currentRoom}
          activeTab={activeTab}
          onSwitchTab={(tab) => {
            if (!currentParticipant && !(currentRoom.responsesClosed && tab === "results")) {
              navigateView("identity");
              return;
            }
            setActiveTab(tab);
          }}
          togglingResponsesClosed={togglingResponsesClosed}
          onToggleResponsesClosed={handleToggleResponsesClosed}
          availability={availability}
          memos={memos}
          editorActiveDay={editorActiveDay}
          editorCalendarYear={editorCalendarYear}
          editorCalendarMonth={editorCalendarMonth}
          savingSchedule={savingSchedule}
          onSelectEditorDay={setEditorActiveDay}
          onChangeEditorMonth={(y, m) => {
            setEditorCalendarYear(y);
            setEditorCalendarMonth(m);
          }}
          onSetSlotState={handleSetSlotState}
          onChangeMemo={handleChangeMemo}
          onSaveSchedule={handleSaveSchedule}
          essentialOnly={essentialOnly}
          filterRoles={filterRoles}
          rosterStatusFilter={rosterStatusFilter}
          rosterRoleFilter={rosterRoleFilter}
          resultsActiveDay={resultsActiveDay}
          selectedSlotKey={selectedSlotKey}
          resultsCalendarYear={resultsCalendarYear}
          resultsCalendarMonth={resultsCalendarMonth}
          onToggleEssentialOnly={() => setEssentialOnly((prev) => !prev)}
          onToggleFilterRole={(role) =>
            setFilterRoles((prev) =>
              prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
            )
          }
          onClearFilters={() => {
            setEssentialOnly(false);
            setFilterRoles([]);
          }}
          onChangeRosterStatus={setRosterStatusFilter}
          onChangeRosterRole={setRosterRoleFilter}
          onSelectResultsDay={(day, bestSlotKey) => {
            setResultsActiveDay(day);
            setSelectedSlotKey(bestSlotKey);
          }}
          onCloseResultsDay={() => {
            setResultsActiveDay("");
            setSelectedSlotKey("");
          }}
          onSelectSlot={setSelectedSlotKey}
          onChangeResultsMonth={(y, m) => {
            setResultsCalendarYear(y);
            setResultsCalendarMonth(m);
          }}
          onSelectRecommendation={(slotKey, dateKey, year, month) => {
            setResultsActiveDay(dateKey);
            setSelectedSlotKey(slotKey);
            if (year !== null && month !== null) {
              setResultsCalendarYear(year);
              setResultsCalendarMonth(month);
            }
          }}
          onCopyConfirmed={handleCopyConfirmed}
          onDeleteConfirmed={handleDeleteConfirmed}
          onOpenConfirmModal={(dateKey, startTime) => {
            if (!currentRoom.isHost) {
              showToast("방장만 일정을 확정할 수 있습니다.");
              return;
            }
            setConfirmModalData({ dateKey, startTime });
          }}
        />
      )}
    </main>

    {inviteModalData && (
      <InviteModal
        previewText={inviteModalData.previewText}
        onCopy={() => copyText(inviteModalData.previewText, "카톡 초대 문구가 복사되었습니다!")}
        onEnterRoom={() => {
          const { room, password } = inviteModalData;
          setInviteModalData(null);
          window.history.pushState(null, "", `/r/${encodeURIComponent(room.id)}`);
          enterRoom(room, password);
        }}
      />
    )}

    {confirmModalData && currentRoom && (
      <ConfirmModal
        room={currentRoom}
        dateKey={confirmModalData.dateKey}
        initialStartTime={confirmModalData.startTime}
        onClose={() => setConfirmModalData(null)}
        onConfirm={handleConfirmSchedule}
      />
    )}

    {hostSettingsOpen && currentRoom && (
      <HostSettingsModal
        room={currentRoom}
        onClose={() => setHostSettingsOpen(false)}
        onSaveSettings={handleSaveHostSettings}
        onDeleteRoom={handleDeleteRoom}
      />
    )}

    {personalSettingsOpen && currentRoom && (currentParticipant || currentRoom.myParticipant) && (
      <PersonalSettingsModal
        room={currentRoom}
        participant={(currentParticipant || currentRoom.myParticipant)!}
        onClose={() => setPersonalSettingsOpen(false)}
        onSavePersonalSettings={handleSavePersonalSettings}
      />
    )}

    <ToastContainer toasts={toasts} />
  </>
);
}

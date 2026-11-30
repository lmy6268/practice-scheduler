import { useRef, useState } from "react";
import type { HomeMode, Room, RoomSummary } from "../types";
import { Icon } from "../components/Icon";
import { InfoTooltip } from "../components/InfoTooltip";
import { PasswordInput } from "../components/PasswordInput";
import {
  addDaysYmd,
  extractRoomIdFromInput,
  formatDeadlineDday,
  formatHourLabel,
  generateDateRange,
  getTodayYmd,
} from "../utils/schedule";

interface HomeViewProps {
  mode: HomeMode;
  myRooms: RoomSummary[];
  onChangeMode: (mode: HomeMode) => void;
  onJoinByLink: (roomId: string, password: string) => Promise<void>;
  onOpenRoom: (roomId: string) => void;
  onCreateRoom: (payload: Record<string, any>, invitePassword: string) => Promise<Room | null>;
  showToast: (msg: string) => void;
}

const START_HOURS = Array.from({ length: 18 }, (_, i) => i + 6);
const END_HOURS = Array.from({ length: 18 }, (_, i) => i + 7);

export function HomeView({
  mode,
  myRooms,
  onChangeMode,
  onJoinByLink,
  onOpenRoom,
  onCreateRoom,
  showToast,
}: HomeViewProps) {
  // Join form state
  const [joinLink, setJoinLink] = useState("");
  const [joinPassword, setJoinPassword] = useState("");
  const [joinError, setJoinError] = useState("");
  const [joining, setJoining] = useState(false);

  // Create form state
  const todayStr = getTodayYmd();
  const [title, setTitle] = useState("");
  const [teamNameEnabled, setTeamNameEnabled] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [deadlineEnabled, setDeadlineEnabled] = useState(false);
  const [deadlineDate, setDeadlineDate] = useState(() => addDaysYmd(todayStr, 30));
  const [invitePw, setInvitePw] = useState("");
  const [roles, setRoles] = useState<string[]>([]);
  const [newRole, setNewRole] = useState("");
  const [practiceStartDate, setPracticeStartDate] = useState(todayStr);
  const [practiceEndDate, setPracticeEndDate] = useState(() => addDaysYmd(todayStr, 20));
  const [startHour, setStartHour] = useState(9);
  const [endHour, setEndHour] = useState(22);
  const [intervalMinutes, setIntervalMinutes] = useState(30);
  const [creating, setCreating] = useState(false);

  const teamNameInputRef = useRef<HTMLInputElement>(null);
  const deadlineInputRef = useRef<HTMLInputElement>(null);

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError("");
    const roomId = extractRoomIdFromInput(joinLink);
    const pw = joinPassword.trim();
    if (!roomId) {
      setJoinError("방 코드 또는 초대 링크를 입력해 주세요.");
      return;
    }
    if (!/^\d{6}$/.test(pw)) {
      setJoinError("방 비밀번호는 숫자 6자리로 입력해 주세요.");
      return;
    }
    setJoining(true);
    try {
      await onJoinByLink(roomId, pw);
      setJoinLink("");
      setJoinPassword("");
    } catch (err: any) {
      setJoinError(err?.message || "입장에 실패했습니다.");
    } finally {
      setJoining(false);
    }
  };

  const handleAddRole = () => {
    const val = newRole.trim();
    if (!val) return;
    if (!roles.includes(val)) {
      setRoles((prev) => [...prev, val]);
    }
    setNewRole("");
  };

  const handleDateRangeChange = (nextStart: string, nextEnd: string) => {
    setPracticeStartDate(nextStart);
    setPracticeEndDate(nextEnd);
    if (!nextStart || !nextEnd) return;
    if (nextStart > nextEnd) {
      showToast("연습 시작일은 종료일보다 빨라야 합니다.");
      return;
    }
    const range = generateDateRange(nextStart, nextEnd);
    if (range.length >= 120) {
      showToast("연습 기간은 최대 120일까지 설정할 수 있습니다.");
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const dates = generateDateRange(practiceStartDate, practiceEndDate);
    if (!dates.length) {
      showToast("연습 시작일과 종료일을 올바르게 입력해 주세요.");
      return;
    }
    if (startHour >= endHour) {
      showToast("시작 시각은 종료 시각보다 빨라야 합니다.");
      return;
    }
    const pw = invitePw.trim();
    if (!/^\d{6}$/.test(pw)) {
      showToast("방 비밀번호는 숫자 6자리로 입력해 주세요.");
      return;
    }

    setCreating(true);
    try {
      await onCreateRoom(
        {
          title: title.trim(),
          teamType: "combined",
          teamName: teamNameEnabled ? teamName.trim() : "",
          roles,
          essentialRoles: [],
          deadlineDate: deadlineEnabled ? deadlineDate : "",
          practiceStartDate,
          practiceEndDate,
          scheduleMode: "dates",
          dates,
          startHour,
          endHour,
          intervalMinutes,
          invitePassword: pw,
        },
        pw
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <section id="viewHome" className="view-section">
      <div className="card home-card">
        <div className="segmented-control home-mode-tabs" role="tablist">
          <button
            type="button"
            id="homeTabJoinBtn"
            className={`segment-btn${mode === "join" ? " active" : ""}`}
            role="tab"
            aria-selected={mode === "join"}
            onClick={() => {
              setJoinError("");
              onChangeMode("join");
            }}
          >
            <Icon name="log-in" className="ui-icon-sm" />
            <span>입장하기</span>
          </button>
          <button
            type="button"
            id="homeTabCreateBtn"
            className={`segment-btn${mode === "create" ? " active" : ""}`}
            role="tab"
            aria-selected={mode === "create"}
            onClick={() => {
              setJoinError("");
              onChangeMode("create");
            }}
          >
            <Icon name="plus-circle" className="ui-icon-sm" />
            <span>새로 만들기</span>
          </button>
        </div>

        {mode === "join" ? (
          <div id="homeJoinPanel" className="identity-panel">
            <form id="joinByLinkForm" className="stack-md" onSubmit={handleJoinSubmit}>
              <div className="form-group">
                <div className="label-with-info">
                  <label htmlFor="joinLinkInput" className="form-label">
                    방 코드 또는 초대 링크
                  </label>
                  <InfoTooltip
                    label="방 코드 입장 안내"
                    text="공유받은 방 코드 또는 초대 링크를 입력해 바로 입장하세요."
                  />
                </div>
                <input
                  type="text"
                  id="joinLinkInput"
                  className="input"
                  placeholder="예) room-a1b2c3... 또는 초대 링크"
                  autoComplete="off"
                  required
                  value={joinLink}
                  onChange={(e) => setJoinLink(e.target.value)}
                />
              </div>

              <div className="form-group">
                <div className="label-with-info">
                  <label htmlFor="joinPasswordInput" className="form-label">
                    방 비밀번호
                  </label>
                  <InfoTooltip
                    label="방 비밀번호 안내"
                    text="숫자 6자리 방 비밀번호를 입력해 주세요."
                  />
                </div>
                <PasswordInput
                  id="joinPasswordInput"
                  value={joinPassword}
                  onChange={setJoinPassword}
                  required
                />
              </div>

              {joinError && (
                <p id="joinErrorMsg" className="error-text">
                  {joinError}
                </p>
              )}

              <button type="submit" className="btn btn-primary btn-lg" disabled={joining}>
                <Icon name="log-in" />
                <span>입장하기</span>
              </button>
            </form>

            <div className="home-demo-row">
              <button
                type="button"
                id="openDemoRoomBtn"
                className="demo-link-btn"
                onClick={() => onOpenRoom("demo-instrument")}
              >
                <Icon name="sparkles" className="ui-icon-xs" />
                <span>데모 방 체험하기</span>
              </button>
            </div>

            {myRooms.length > 0 && (
              <div id="myRoomsSection" className="my-rooms-section">
                <div className="my-rooms-header">
                  <span className="form-label">내 연습방</span>
                </div>
                <div id="myRoomsList" className="my-rooms-list">
                  {myRooms.map((room) => {
                    const ddayInfo = formatDeadlineDday(room.deadlineDate);
                    return (
                      <button
                        key={room.id}
                        type="button"
                        className="my-room-item"
                        onClick={() => onOpenRoom(room.id)}
                      >
                        <div className="my-room-main">
                          <strong>{room.title}</strong>
                          <span className="my-room-count">
                            <Icon name="user" className="ui-icon-xs" />
                            <span>{room.participantCount}</span>
                          </span>
                        </div>
                        <div className="my-room-badges">
                          {room.isHost && <span className="meta-pill">방장</span>}
                          {ddayInfo && (
                            <span className={`dday-badge${ddayInfo.isPast ? " past" : ""}`}>
                              {ddayInfo.text}
                            </span>
                          )}
                          <Icon name="chevron-right" className="ui-icon-xs" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div id="homeCreatePanel" className="identity-panel">
            <form id="createRoomForm" className="stack-md" onSubmit={handleCreateSubmit}>
              <div className="form-group">
                <label htmlFor="createRoomTitle" className="form-label">
                  방 이름 <span className="req">*</span>
                </label>
                <input
                  type="text"
                  id="createRoomTitle"
                  className="input"
                  placeholder="예) 연습 일정"
                  maxLength={60}
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="form-group optional-field-group">
                <div className="optional-toggle-row">
                  <div className="label-with-info">
                    <label htmlFor="createTeamNameToggle" className="form-label">
                      팀명 설정
                    </label>
                    <InfoTooltip
                      label="팀명 안내"
                      text="설정하면 방 상단에 팀명 배지가 표시됩니다."
                    />
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      id="createTeamNameToggle"
                      checked={teamNameEnabled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setTeamNameEnabled(checked);
                        if (checked) {
                          setTimeout(() => teamNameInputRef.current?.focus(), 0);
                        }
                      }}
                    />
                    <span className="toggle-slider" aria-hidden="true" />
                  </label>
                </div>
                {teamNameEnabled && (
                  <div id="createTeamNameWrap" className="optional-field-body">
                    <input
                      ref={teamNameInputRef}
                      type="text"
                      id="createTeamName"
                      className="input"
                      placeholder="예) 악기팀, 찬양팀"
                      maxLength={30}
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <div className="form-group optional-field-group">
                <div className="optional-toggle-row">
                  <div className="label-with-info">
                    <label htmlFor="createDeadlineToggle" className="form-label">
                      마감일 설정
                    </label>
                    <InfoTooltip
                      label="마감일 안내"
                      text="설정하면 방 상단에 D-Day가 자동으로 표시됩니다."
                    />
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      id="createDeadlineToggle"
                      checked={deadlineEnabled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setDeadlineEnabled(checked);
                        if (checked) {
                          if (!deadlineDate) {
                            setDeadlineDate(addDaysYmd(getTodayYmd(), 30));
                          }
                          setTimeout(() => deadlineInputRef.current?.focus(), 0);
                        }
                      }}
                    />
                    <span className="toggle-slider" aria-hidden="true" />
                  </label>
                </div>
                {deadlineEnabled && (
                  <div id="createDeadlineWrap" className="optional-field-body">
                    <input
                      ref={deadlineInputRef}
                      type="date"
                      id="createDeadlineDate"
                      className="input"
                      value={deadlineDate}
                      onChange={(e) => setDeadlineDate(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <div className="form-group">
                <div className="label-with-info">
                  <label htmlFor="createInvitePw" className="form-label">
                    방 비밀번호 <span className="req">*</span>
                  </label>
                  <InfoTooltip
                    label="방 비밀번호 안내"
                    text="팀원이 방에 처음 입장할 때 사용하는 숫자 6자리 비밀번호입니다."
                  />
                </div>
                <PasswordInput
                  id="createInvitePw"
                  value={invitePw}
                  onChange={setInvitePw}
                  autoComplete="new-password"
                  required
                />
              </div>

              <div className="form-group">
                <div className="label-with-info">
                  <span className="form-label">역할</span>
                  <InfoTooltip
                    label="역할 설정 안내"
                    text="방에 입장한 팀원이 선택할 수 있는 역할을 자유롭게 추가하거나 삭제하세요."
                  />
                </div>
                {roles.length > 0 && (
                  <div id="createRolesList" className="role-editor-list">
                    {roles.map((role) => (
                      <div key={role} className="role-editor-chip">
                        <span>{role}</span>
                        <button
                          type="button"
                          className="role-del-btn"
                          title="역할 삭제"
                          aria-label="역할 삭제"
                          onClick={() => setRoles((prev) => prev.filter((r) => r !== role))}
                        >
                          <Icon name="x" className="ui-icon-xs" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="inline-input-row">
                  <input
                    type="text"
                    id="newRoleInput"
                    className="input"
                    placeholder="예: 건반"
                    maxLength={30}
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (e.nativeEvent.isComposing) return;
                        handleAddRole();
                      }
                    }}
                  />
                  <button
                    type="button"
                    id="addCreateRoleBtn"
                    className="btn btn-secondary"
                    onClick={handleAddRole}
                  >
                    <Icon name="plus" className="ui-icon-sm" />
                    <span>추가</span>
                  </button>
                </div>
              </div>

              <div className="form-group">
                <span className="form-label">연습 기간</span>
                <div id="createDatesPickerWrap" className="date-picker-panel">
                  <div className="date-range-inputs">
                    <label className="field-inline">
                      <span>시작일</span>
                      <input
                        type="date"
                        id="createPracticeStartDate"
                        className="input"
                        value={practiceStartDate}
                        onChange={(e) => handleDateRangeChange(e.target.value, practiceEndDate)}
                      />
                    </label>
                    <label className="field-inline">
                      <span>종료일</span>
                      <input
                        type="date"
                        id="createPracticeEndDate"
                        className="input"
                        value={practiceEndDate}
                        onChange={(e) => handleDateRangeChange(practiceStartDate, e.target.value)}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <span className="form-label">시간 범위</span>
                <div className="time-range-row">
                  <label className="field-inline">
                    <span>시작</span>
                    <select
                      id="createStartHour"
                      className="input"
                      value={startHour}
                      onChange={(e) => setStartHour(Number(e.target.value))}
                    >
                      {START_HOURS.map((h) => (
                        <option key={h} value={h}>
                          {formatHourLabel(h)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field-inline">
                    <span>종료</span>
                    <select
                      id="createEndHour"
                      className="input"
                      value={endHour}
                      onChange={(e) => setEndHour(Number(e.target.value))}
                    >
                      {END_HOURS.map((h) => (
                        <option key={h} value={h}>
                          {formatHourLabel(h)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field-inline">
                    <span>단위</span>
                    <select
                      id="createInterval"
                      className="input"
                      value={intervalMinutes}
                      onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                    >
                      <option value={30}>30분</option>
                      <option value={60}>1시간</option>
                    </select>
                  </label>
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-lg" disabled={creating}>
                <Icon name="plus-circle" />
                <span>연습방 만들기</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}

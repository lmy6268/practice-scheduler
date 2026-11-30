import { useRef, useState } from "react";
import type { Room } from "../types";
import { Icon } from "./Icon";
import { InfoTooltip } from "./InfoTooltip";
import { PasswordInput } from "./PasswordInput";
import { addDaysYmd, formatHourLabel, generateDateRange, getTodayYmd } from "../utils/schedule";

interface HostSettingsModalProps {
  room: Room;
  onClose: () => void;
  onSaveSettings: (payload: Record<string, any>, newInvitePassword: string) => Promise<void>;
  onDeleteRoom: () => Promise<void>;
}

const START_HOURS = Array.from({ length: 18 }, (_, i) => i + 6);
const END_HOURS = Array.from({ length: 18 }, (_, i) => i + 7);

export function HostSettingsModal({
  room,
  onClose,
  onSaveSettings,
  onDeleteRoom,
}: HostSettingsModalProps) {
  const sortedDates = [...(room.dates || [])].sort();

  const [title, setTitle] = useState(room.title || "");
  const [teamNameEnabled, setTeamNameEnabled] = useState(Boolean((room.teamName || "").trim()));
  const [teamName, setTeamName] = useState(room.teamName || "");
  const [deadlineEnabled, setDeadlineEnabled] = useState(Boolean((room.deadlineDate || "").trim()));
  const [deadlineDate, setDeadlineDate] = useState(room.deadlineDate || "");
  const [practiceStartDate, setPracticeStartDate] = useState(
    room.practiceStartDate || sortedDates[0] || ""
  );
  const [practiceEndDate, setPracticeEndDate] = useState(
    room.practiceEndDate || sortedDates[sortedDates.length - 1] || ""
  );
  const [startHour, setStartHour] = useState(room.startHour);
  const [endHour, setEndHour] = useState(room.endHour);
  const [roles, setRoles] = useState<string[]>([...(room.roles || [])]);
  const [newRole, setNewRole] = useState("");
  const [newInvitePassword, setNewInvitePassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const teamNameInputRef = useRef<HTMLInputElement>(null);
  const deadlineInputRef = useRef<HTMLInputElement>(null);

  const handleAddRole = () => {
    const val = newRole.trim();
    if (!val) return;
    if (!roles.includes(val)) {
      setRoles((prev) => [...prev, val]);
    }
    setNewRole("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (startHour >= endHour) {
      setErrorMsg("시작 시각은 종료 시각보다 빨라야 합니다.");
      return;
    }
    const pw = newInvitePassword.trim();
    if (pw && !/^\d{6}$/.test(pw)) {
      setErrorMsg("새 방 비밀번호는 숫자 6자리로 입력해 주세요.");
      return;
    }

    const payload: Record<string, any> = {
      title: title.trim(),
      teamName: teamNameEnabled ? teamName.trim() : "",
      deadlineDate: deadlineEnabled ? deadlineDate : "",
      startHour,
      endHour,
      roles,
    };
    if (pw) {
      payload.newInvitePassword = pw;
    }

    if (room.scheduleMode === "dates") {
      if (!practiceStartDate || !practiceEndDate || practiceStartDate > practiceEndDate) {
        setErrorMsg("연습 시작일과 종료일을 올바르게 입력해 주세요.");
        return;
      }
      payload.practiceStartDate = practiceStartDate;
      payload.practiceEndDate = practiceEndDate;

      const oldStart = room.practiceStartDate || sortedDates[0] || "";
      const oldEnd = room.practiceEndDate || sortedDates[sortedDates.length - 1] || "";
      if (practiceStartDate !== oldStart || practiceEndDate !== oldEnd) {
        const newRange = generateDateRange(practiceStartDate, practiceEndDate);
        const existingSet = new Set(room.dates || []);
        const nextDates = newRange.filter(
          (d) => existingSet.has(d) || !oldStart || !oldEnd || d < oldStart || d > oldEnd
        );
        payload.dates = nextDates.length ? nextDates : newRange;
      }
    }

    setSaving(true);
    try {
      await onSaveSettings(payload, pw);
    } catch (err: any) {
      setErrorMsg(err?.message || "설정 저장에 실패했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(
      `'${room.title}' 방을 삭제하시겠습니까?\n참여자 일정과 확정된 일정도 모두 삭제되며 복구할 수 없습니다.`
    );
    if (!confirmed) return;
    setErrorMsg("");
    setDeleting(true);
    try {
      await onDeleteRoom();
    } catch (err: any) {
      setErrorMsg(err?.message || "방 삭제에 실패했습니다.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div id="hostSettingsModal" className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="card-title-row">
          <h3>
            <Icon name="settings" />
            <span>방 설정</span>
          </h3>
          <button
            type="button"
            id="closeHostSettingsBtn"
            className="btn btn-ghost btn-xs icon-close-btn"
            aria-label="닫기"
            onClick={onClose}
          >
            <Icon name="x" className="ui-icon-sm" />
          </button>
        </div>

        <form id="hostSettingsForm" className="stack-md" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="editRoomTitle" className="form-label">
              방 이름
            </label>
            <input
              type="text"
              id="editRoomTitle"
              className="input"
              maxLength={60}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="form-group optional-field-group">
            <div className="optional-toggle-row">
              <div className="label-with-info">
                <label htmlFor="editTeamNameToggle" className="form-label">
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
                  id="editTeamNameToggle"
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
              <div id="editTeamNameWrap" className="optional-field-body">
                <input
                  ref={teamNameInputRef}
                  type="text"
                  id="editTeamName"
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
                <label htmlFor="editDeadlineToggle" className="form-label">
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
                  id="editDeadlineToggle"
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
              <div id="editDeadlineWrap" className="optional-field-body">
                <input
                  ref={deadlineInputRef}
                  type="date"
                  id="editDeadlineDate"
                  className="input"
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                />
              </div>
            )}
          </div>

          {room.scheduleMode === "dates" && (
            <div id="editDateRangeGroup" className="form-group">
              <div className="label-with-info">
                <span className="form-label">연습 일정 시작일 ~ 종료일</span>
                <InfoTooltip
                  label="연습 일정 기간 안내"
                  text="기간을 변경하면 해당 기간의 날짜가 캘린더에 반영됩니다."
                />
              </div>
              <div className="date-range-inputs">
                <label className="field-inline">
                  <span>시작일</span>
                  <input
                    type="date"
                    id="editPracticeStartDate"
                    className="input"
                    value={practiceStartDate}
                    onChange={(e) => setPracticeStartDate(e.target.value)}
                  />
                </label>
                <label className="field-inline">
                  <span>종료일</span>
                  <input
                    type="date"
                    id="editPracticeEndDate"
                    className="input"
                    value={practiceEndDate}
                    onChange={(e) => setPracticeEndDate(e.target.value)}
                  />
                </label>
              </div>
            </div>
          )}

          <div className="time-range-row">
            <label className="field-inline">
              <span>시작 시각</span>
              <select
                id="editStartHour"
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
              <span>종료 시각</span>
              <select
                id="editEndHour"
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
              <div id="editRolesList" className="role-editor-list">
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
                id="editNewRoleInput"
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
                id="addEditRoleBtn"
                className="btn btn-secondary"
                onClick={handleAddRole}
              >
                <Icon name="plus" className="ui-icon-sm" />
                <span>추가</span>
              </button>
            </div>
          </div>

          <div className="form-group">
            <div className="label-with-info">
              <label htmlFor="editInvitePwInput" className="form-label">
                방 비밀번호 변경 (선택)
              </label>
              <InfoTooltip
                label="방 비밀번호 변경 안내"
                text="변경하려는 경우에만 새 숫자 6자리를 입력해 주세요. 비워두면 기존 비밀번호가 유지됩니다."
              />
            </div>
            <PasswordInput
              id="editInvitePwInput"
              value={newInvitePassword}
              onChange={setNewInvitePassword}
              placeholder="변경 시에만 숫자 6자리 입력"
              autoComplete="new-password"
            />
          </div>

          {errorMsg && (
            <p id="hostSettingsErrorMsg" className="error-text">
              {errorMsg}
            </p>
          )}

          <div className="modal-actions">
            <button
              type="button"
              id="cancelHostSettingsBtn"
              className="btn btn-ghost"
              onClick={onClose}
            >
              취소
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              설정 저장하기
            </button>
          </div>

          <div className="modal-danger-zone">
            <span className="modal-danger-hint">방과 등록된 일정이 영구 삭제됩니다.</span>
            <button
              type="button"
              id="deleteRoomBtn"
              className="btn btn-danger btn-sm"
              disabled={deleting}
              onClick={handleDelete}
            >
              방 삭제하기
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

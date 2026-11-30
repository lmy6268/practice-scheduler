import { useRef, useState } from "react";
import type { Room } from "../types";
import { Icon } from "./Icon";
import { useDialog } from "./DialogProvider";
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
  const { confirm } = useDialog();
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
  const [fieldErrors, setFieldErrors] = useState<{
    title?: string;
    dates?: string;
    time?: string;
    password?: string;
  }>({});
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const titleInputRef = useRef<HTMLInputElement>(null);
  const pwInputRef = useRef<HTMLInputElement>(null);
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

  const applyDeadlineConstraint = (nextDeadline: string) => {
    if (room.scheduleMode !== "dates" || !nextDeadline || !practiceEndDate) return;
    if (practiceEndDate > nextDeadline) {
      if (!practiceStartDate || nextDeadline >= practiceStartDate) {
        setPracticeEndDate(nextDeadline);
        setFieldErrors((prev) => ({ ...prev, dates: undefined }));
      } else {
        setFieldErrors((prev) => ({
          ...prev,
          dates: "연습 종료일은 마감일을 넘길 수 없습니다.",
        }));
      }
    } else if (fieldErrors.dates) {
      setFieldErrors((prev) => ({ ...prev, dates: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    const errs: { title?: string; dates?: string; time?: string; password?: string } = {};
    const cleanTitle = title.trim();
    const pw = newInvitePassword.trim();

    if (!cleanTitle) {
      errs.title = "방 이름을 입력해 주세요.";
    }
    if (room.scheduleMode === "dates") {
      if (!practiceStartDate || !practiceEndDate || practiceStartDate > practiceEndDate) {
        errs.dates = "연습 시작일과 종료일을 올바르게 선택해 주세요.";
      } else if (deadlineEnabled && deadlineDate && practiceEndDate > deadlineDate) {
        errs.dates = "연습 종료일은 마감일을 넘길 수 없습니다.";
      }
    }
    if (startHour >= endHour) {
      errs.time = "시작 시각은 종료 시각보다 빨라야 합니다.";
    }
    if (pw && !/^\d{6}$/.test(pw)) {
      errs.password = "새 방 비밀번호는 숫자 6자리로 입력해 주세요.";
    }

    if (errs.title || errs.dates || errs.time || errs.password) {
      setFieldErrors(errs);
      if (errs.title) titleInputRef.current?.focus();
      else if (errs.password) pwInputRef.current?.focus();
      return;
    }

    setFieldErrors({});
    const ok = await confirm({
      title: "방 설정을 저장할까요?",
      message: "변경한 설정이 방의 모든 참여자에게 바로 반영됩니다.",
      icon: "settings",
      confirmLabel: "저장",
    });
    if (!ok) return;
    const payload: Record<string, any> = {
      title: cleanTitle,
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
    const confirmed = await confirm({
      title: "방을 삭제할까요?",
      message: `'${room.title}' 방의 참여자 일정과 확정된 일정이 모두 삭제되며 복구할 수 없습니다.`,
      icon: "alert",
      tone: "danger",
      confirmLabel: "삭제하기",
    });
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

        <form id="hostSettingsForm" className="stack-md" noValidate onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="editRoomTitle" className="form-label">
              방 이름 <span className="req">*</span>
            </label>
            <input
              ref={titleInputRef}
              type="text"
              id="editRoomTitle"
              className={`input${fieldErrors.title ? " input-error" : ""}`}
              maxLength={60}
              aria-invalid={Boolean(fieldErrors.title) || undefined}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: undefined }));
              }}
            />
            {fieldErrors.title && (
              <p className="field-error" role="alert">
                {fieldErrors.title}
              </p>
            )}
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
                  text="설정하면 방 상단에 D-Day가 표시되며, 마감일이 되면 응답이 자동으로 마감됩니다. 연습 종료일은 마감일을 넘길 수 없습니다."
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
                      const nextDeadline = deadlineDate || addDaysYmd(getTodayYmd(), 30);
                      if (!deadlineDate) {
                        setDeadlineDate(nextDeadline);
                      }
                      applyDeadlineConstraint(nextDeadline);
                      setTimeout(() => deadlineInputRef.current?.focus(), 0);
                    } else if (fieldErrors.dates) {
                      setFieldErrors((prev) => ({ ...prev, dates: undefined }));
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
                  onChange={(e) => {
                    const nextDeadline = e.target.value;
                    setDeadlineDate(nextDeadline);
                    applyDeadlineConstraint(nextDeadline);
                  }}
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
                    className={`input${fieldErrors.dates ? " input-error" : ""}`}
                    value={practiceStartDate}
                    max={deadlineEnabled && deadlineDate ? deadlineDate : undefined}
                    onChange={(e) => {
                      setPracticeStartDate(e.target.value);
                      if (fieldErrors.dates) setFieldErrors((prev) => ({ ...prev, dates: undefined }));
                    }}
                  />
                </label>
                <label className="field-inline">
                  <span>종료일</span>
                  <input
                    type="date"
                    id="editPracticeEndDate"
                    className={`input${fieldErrors.dates ? " input-error" : ""}`}
                    value={practiceEndDate}
                    max={deadlineEnabled && deadlineDate ? deadlineDate : undefined}
                    onChange={(e) => {
                      setPracticeEndDate(e.target.value);
                      if (fieldErrors.dates) setFieldErrors((prev) => ({ ...prev, dates: undefined }));
                    }}
                  />
                </label>
              </div>
              {fieldErrors.dates && (
                <p className="field-error" role="alert">
                  {fieldErrors.dates}
                </p>
              )}
            </div>
          )}

          <div className="form-group">
            <div className="time-range-row">
              <label className="field-inline">
                <span>시작 시각</span>
                <select
                  id="editStartHour"
                  className={`input${fieldErrors.time ? " input-error" : ""}`}
                  value={startHour}
                  onChange={(e) => {
                    setStartHour(Number(e.target.value));
                    if (fieldErrors.time) setFieldErrors((prev) => ({ ...prev, time: undefined }));
                  }}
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
                  className={`input${fieldErrors.time ? " input-error" : ""}`}
                  value={endHour}
                  onChange={(e) => {
                    setEndHour(Number(e.target.value));
                    if (fieldErrors.time) setFieldErrors((prev) => ({ ...prev, time: undefined }));
                  }}
                >
                  {END_HOURS.map((h) => (
                    <option key={h} value={h}>
                      {formatHourLabel(h)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {fieldErrors.time && (
              <p className="field-error" role="alert">
                {fieldErrors.time}
              </p>
            )}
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
              hasError={Boolean(fieldErrors.password)}
              inputRef={pwInputRef}
              onChange={(val) => {
                setNewInvitePassword(val);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder="변경 시에만 숫자 6자리 입력"
              autoComplete="new-password"
            />
            {fieldErrors.password && (
              <p className="field-error" role="alert">
                {fieldErrors.password}
              </p>
            )}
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

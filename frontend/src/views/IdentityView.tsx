import { useEffect, useState } from "react";
import type { AuthUser, Participant, Room } from "../types";
import { Icon } from "../components/Icon";
import { InfoTooltip } from "../components/InfoTooltip";
import { formatDeadlineDday } from "../utils/schedule";

interface IdentityViewProps {
  room: Room;
  user: AuthUser | null;
  currentParticipant: Participant | null;
  onSubmitIdentity: (name: string, roles: string[]) => Promise<void>;
  onViewResults: () => void;
}

export function IdentityView({
  room,
  user,
  currentParticipant,
  onSubmitIdentity,
  onViewResults,
}: IdentityViewProps) {
  const existing = room.myParticipant || currentParticipant;
  const defaultName =
    (existing && existing.name) || (user && (user.name || user.nickname)) || "";
  const defaultRole = (existing && existing.roles && existing.roles[0]) || "";

  const [name, setName] = useState(defaultName);
  const [selectedRole, setSelectedRole] = useState(defaultRole);
  const [nameError, setNameError] = useState("");
  const [roleError, setRoleError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setName(defaultName);
    setSelectedRole(defaultRole);
    setNameError("");
    setRoleError("");
    setSubmitError("");
  }, [room.id, defaultName, defaultRole]);

  const teamName = String(room.teamName || "").trim();
  const ddayInfo = formatDeadlineDday(room.deadlineDate);
  const isClosed = Boolean(room.responsesClosed);
  const hasBadges = Boolean(teamName || ddayInfo || isClosed);
  const roomRoles = room.roles || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameError("");
    setRoleError("");
    setSubmitError("");
    const trimmed = name.trim();
    let invalid = false;
    if (!trimmed) {
      setNameError("방에서 표시할 이름을 입력해 주세요. (예: 홍길동)");
      invalid = true;
    }
    if (roomRoles.length > 0 && !selectedRole) {
      setRoleError("참여할 역할을 하나 선택해 주세요.");
      invalid = true;
    }
    if (invalid) return;

    setSubmitting(true);
    try {
      await onSubmitIdentity(trimmed, selectedRole ? [selectedRole] : []);
    } catch (err: any) {
      setSubmitError(err?.message || "입장에 실패했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="viewIdentity" className="view-section">
      <div className="card identity-card">
        <div className="card-title-row">
          <div>
            {hasBadges && (
              <div className="workspace-badges">
                {teamName && (
                  <span id="identityRoomBadge" className="team-pill team-combined">
                    <Icon name="users" className="ui-icon-xs" />
                    <span>{teamName}</span>
                  </span>
                )}
                {ddayInfo && (
                  <span
                    id="identityDdayBadge"
                    className={`dday-badge${ddayInfo.isPast ? " past" : ""}`}
                  >
                    <Icon name="flag" className="ui-icon-xs" />
                    <span>{ddayInfo.fullLabel}</span>
                  </span>
                )}
                {isClosed && (
                  <span className="closed-badge">
                    <Icon name="lock" className="ui-icon-xs" />
                    <span>응답 마감</span>
                  </span>
                )}
              </div>
            )}
            <h2 id="identityRoomTitle">{room.title}</h2>
          </div>
        </div>

        <div className="identity-panel">
          {isClosed ? (
            <div className="stack-md">
              <div className="closed-notice-banner" role="status">
                <div className="closed-notice-text">
                  <strong>
                    <Icon name="lock" className="ui-icon-sm" />
                    <span>응답이 마감된 방입니다</span>
                  </strong>
                  <p className="muted-text">
                    방장이 응답을 마감하여 새로 참여하거나 일정을 등록할 수 없습니다.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={onViewResults}
              >
                <Icon name="bar-chart" />
                <span>참여 현황 보기</span>
              </button>
            </div>
          ) : (
            <form id="identitySetupForm" className="stack-md" noValidate onSubmit={handleSubmit}>
            <div className="form-group">
              <div className="label-with-info">
                <label htmlFor="participantNameInput" className="form-label">
                  표시 이름 <span className="req">*</span>
                </label>
                <InfoTooltip
                  label="표시 이름 안내"
                  text="카카오 닉네임이 기본 입력되며, 방에서 표시할 이름으로 수정할 수 있습니다."
                />
              </div>
              <input
                type="text"
                id="participantNameInput"
                className={`input${nameError ? " input-error" : ""}`}
                placeholder="예) 홍길동"
                maxLength={30}
                aria-invalid={Boolean(nameError) || undefined}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError("");
                }}
              />
              {nameError && (
                <p className="field-error" role="alert">
                  {nameError}
                </p>
              )}
            </div>

            {roomRoles.length > 0 && (
              <div id="identityRoleGroup" className="form-group">
                <span className="form-label">
                  내 역할 선택 <span className="req">*</span>
                </span>
                <div id="identityRolePicker" className="role-picker-grid">
                  {roomRoles.map((role) => (
                    <button
                      key={role}
                      type="button"
                      className={`role-pick-btn${selectedRole === role ? " selected" : ""}`}
                      onClick={() => {
                        setSelectedRole(role);
                        if (roleError) setRoleError("");
                      }}
                    >
                      {role}
                    </button>
                  ))}
                </div>
                {roleError && (
                  <p className="field-error" role="alert">
                    {roleError}
                  </p>
                )}
              </div>
            )}

            {submitError && (
              <p id="identityNewError" className="error-text" role="alert">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              id="identitySubmitBtn"
              className="btn btn-primary btn-lg"
              disabled={submitting}
            >
              <Icon name="edit" />
              <span>일정 등록하기</span>
            </button>
          </form>
          )}
        </div>
      </div>
    </section>
  );
}

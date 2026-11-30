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
}

export function IdentityView({
  room,
  user,
  currentParticipant,
  onSubmitIdentity,
}: IdentityViewProps) {
  const existing = room.myParticipant || currentParticipant;
  const defaultName =
    (existing && existing.name) || (user && (user.name || user.nickname)) || "";
  const defaultRole = (existing && existing.roles && existing.roles[0]) || "";

  const [name, setName] = useState(defaultName);
  const [selectedRole, setSelectedRole] = useState(defaultRole);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setName(defaultName);
    setSelectedRole(defaultRole);
    setErrorMsg("");
  }, [room.id, defaultName, defaultRole]);

  const teamName = String(room.teamName || "").trim();
  const ddayInfo = formatDeadlineDday(room.deadlineDate);
  const hasBadges = Boolean(teamName || ddayInfo);
  const roomRoles = room.roles || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg("표시 이름을 입력해 주세요.");
      return;
    }
    if (roomRoles.length > 0 && !selectedRole) {
      setErrorMsg("역할을 선택해 주세요.");
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitIdentity(trimmed, selectedRole ? [selectedRole] : []);
    } catch (err: any) {
      setErrorMsg(err?.message || "입장에 실패했습니다.");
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
              </div>
            )}
            <h2 id="identityRoomTitle">{room.title}</h2>
          </div>
        </div>

        <div className="identity-panel">
          <form id="identitySetupForm" className="stack-md" onSubmit={handleSubmit}>
            <div className="form-group">
              <div className="label-with-info">
                <label htmlFor="participantNameInput" className="form-label">
                  표시 이름
                </label>
                <InfoTooltip
                  label="표시 이름 안내"
                  text="카카오 닉네임이 기본 입력되며, 방에서 표시할 이름으로 수정할 수 있습니다."
                />
              </div>
              <input
                type="text"
                id="participantNameInput"
                className="input"
                placeholder="예) 홍길동"
                maxLength={30}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            {roomRoles.length > 0 && (
              <div id="identityRoleGroup" className="form-group">
                <span className="form-label">내 역할 선택</span>
                <div id="identityRolePicker" className="role-picker-grid">
                  {roomRoles.map((role) => (
                    <button
                      key={role}
                      type="button"
                      className={`role-pick-btn${selectedRole === role ? " selected" : ""}`}
                      onClick={() => setSelectedRole(role)}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {errorMsg && (
              <p id="identityNewError" className="error-text">
                {errorMsg}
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
        </div>
      </div>
    </section>
  );
}

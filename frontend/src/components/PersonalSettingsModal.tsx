import { useRef, useState } from "react";
import type { Participant, Room } from "../types";
import { Icon } from "./Icon";
import { InfoTooltip } from "./InfoTooltip";
import { useDialog } from "./DialogProvider";

interface PersonalSettingsModalProps {
  room: Room;
  participant: Participant;
  onClose: () => void;
  onSavePersonalSettings: (name: string, roles: string[]) => Promise<void>;
}

export function PersonalSettingsModal({
  room,
  participant,
  onClose,
  onSavePersonalSettings,
}: PersonalSettingsModalProps) {
  const { confirm } = useDialog();
  const roomRoles = room.roles || [];
  const existingRole = (participant.roles && participant.roles[0]) || "";
  const initialRole = roomRoles.includes(existingRole) ? existingRole : "";

  const [name, setName] = useState(participant.name || "");
  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [nameError, setNameError] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameError("");
    setErrorMsg("");

    const trimmed = name.trim();
    if (!trimmed) {
      setNameError("방에서 표시할 이름을 입력해 주세요.");
      nameInputRef.current?.focus();
      return;
    }

    const ok = await confirm({
      title: "개인 설정을 저장할까요?",
      message: "변경한 이름과 역할이 이 방에 바로 반영됩니다.",
      icon: "user",
      confirmLabel: "저장",
    });
    if (!ok) return;

    setSaving(true);
    try {
      await onSavePersonalSettings(trimmed, selectedRole ? [selectedRole] : []);
    } catch (err: any) {
      setErrorMsg(err?.message || "개인 설정 저장에 실패했습니다.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div id="personalSettingsModal" className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="card-title-row">
          <h3>
            <Icon name="user" />
            <span>개인 설정</span>
          </h3>
          <button
            type="button"
            id="closePersonalSettingsBtn"
            className="btn btn-ghost btn-xs icon-close-btn"
            aria-label="닫기"
            onClick={onClose}
          >
            <Icon name="x" className="ui-icon-sm" />
          </button>
        </div>

        <form id="personalSettingsForm" className="stack-md" noValidate onSubmit={handleSubmit}>
          <div className="form-group">
            <div className="label-with-info">
              <label htmlFor="personalNameInput" className="form-label">
                표시 이름 <span className="req">*</span>
              </label>
              <InfoTooltip
                label="표시 이름 안내"
                text="이 방에서 다른 참여자에게 표시되는 이름입니다."
              />
            </div>
            <input
              ref={nameInputRef}
              type="text"
              id="personalNameInput"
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
            <div id="personalRoleGroup" className="form-group">
              <span className="form-label">내 역할 선택</span>
              <div id="personalRolePicker" className="role-picker-grid">
                {roomRoles.map((role) => (
                  <button
                    key={role}
                    type="button"
                    className={`role-pick-btn${selectedRole === role ? " selected" : ""}`}
                    onClick={() => setSelectedRole((prev) => (prev === role ? "" : role))}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>
          )}

          {errorMsg && (
            <p id="personalSettingsErrorMsg" className="error-text" role="alert">
              {errorMsg}
            </p>
          )}

          <div className="modal-actions">
            <button
              type="button"
              id="cancelPersonalSettingsBtn"
              className="btn btn-ghost"
              onClick={onClose}
            >
              취소
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              저장하기
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

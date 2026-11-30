import { useEffect, useRef, useState } from "react";
import type { RoomMeta } from "../types";
import { Icon } from "../components/Icon";
import { InfoTooltip } from "../components/InfoTooltip";
import { PasswordInput } from "../components/PasswordInput";
import { formatDeadlineDday } from "../utils/schedule";

interface GateViewProps {
  meta: RoomMeta;
  onVerifyPassword: (pw: string) => Promise<void>;
  onBackToHome: () => void;
}

export function GateView({ meta, onVerifyPassword, onBackToHome }: GateViewProps) {
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPassword("");
    setErrorMsg("");
    inputRef.current?.focus();
  }, [meta.id, meta.title]);

  const ddayInfo = formatDeadlineDday(meta.deadlineDate);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    const pw = password.trim();
    if (!pw) {
      setErrorMsg("숫자 6자리 방 비밀번호를 입력해 주세요.");
      inputRef.current?.focus();
      return;
    }
    if (!/^\d{6}$/.test(pw)) {
      setErrorMsg("방 비밀번호는 숫자 6자리로 입력해 주세요.");
      inputRef.current?.focus();
      return;
    }
    setSubmitting(true);
    try {
      await onVerifyPassword(pw);
    } catch (err: any) {
      setErrorMsg(err?.message || "비밀번호 확인에 실패했습니다.");
      inputRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="viewGate" className="view-section">
      <div className="card gate-card">
        <div id="gateRoomMeta" className="gate-meta">
          <span className="meta-pill">
            <Icon name="lock" className="ui-icon-xs" />
            <span>비공개 방</span>
          </span>
          {ddayInfo && (
            <span className={`dday-badge${ddayInfo.isPast ? " past" : ""}`}>
              <Icon name="flag" className="ui-icon-xs" />
              <span>{ddayInfo.text}</span>
            </span>
          )}
          <strong>{meta.title}</strong>
        </div>

        <div className="label-with-info">
          <h2>방 비밀번호를 입력해 주세요</h2>
          <InfoTooltip
            label="방 비밀번호 입력 안내"
            text="숫자 6자리 방 비밀번호를 입력해 주세요. 참여 후에는 다시 묻지 않습니다."
          />
        </div>

        <form id="gatePasswordForm" className="stack-md" noValidate onSubmit={handleSubmit}>
          <div className="form-group">
            <PasswordInput
              id="gatePasswordInput"
              className="input input-lg"
              value={password}
              hasError={Boolean(errorMsg)}
              onChange={(val) => {
                setPassword(val);
                if (errorMsg) setErrorMsg("");
              }}
              inputRef={inputRef}
            />
            {errorMsg && (
              <p id="gateErrorMsg" className="field-error" role="alert">
                {errorMsg}
              </p>
            )}
          </div>
          <div className="gate-actions">
            <button type="button" id="gateBackBtn" className="btn btn-ghost" onClick={onBackToHome}>
              목록으로
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              방 입장하기
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

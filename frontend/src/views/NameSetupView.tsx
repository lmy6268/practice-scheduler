import { useEffect, useRef, useState } from "react";

interface NameSetupViewProps {
  isEdit: boolean;
  initialName: string;
  onSubmitName: (name: string) => Promise<void>;
}

export function NameSetupView({ isEdit, initialName, onSubmitName }: NameSetupViewProps) {
  const [name, setName] = useState(initialName);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(initialName);
    setErrorMsg("");
    inputRef.current?.focus();
  }, [initialName, isEdit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg("이름을 입력해 주세요.");
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitName(trimmed);
    } catch (err: any) {
      setErrorMsg(err?.message || "이름 저장에 실패했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="viewNameSetup" className="view-section">
      <div className="card login-card">
        <div className="login-hero">
          <h2 id="nameSetupTitle">
            {isEdit ? "내 이름 변경" : "사용할 이름을 입력해 주세요"}
          </h2>
          <p className="muted-text">
            설정한 이름은 내 계정에 저장되어 방 생성 및 참여 시 자동으로 사용됩니다.
          </p>
        </div>
        <form id="nameSetupForm" className="stack-md" style={{ textAlign: "left" }} onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="accountNameInput" className="form-label">
              이름 <span className="req">*</span>
            </label>
            <input
              ref={inputRef}
              type="text"
              id="accountNameInput"
              className="input"
              placeholder="예) 홍길동"
              maxLength={30}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          {errorMsg && (
            <p id="nameSetupError" className="error-text">
              {errorMsg}
            </p>
          )}
          <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
            <span>저장하고 계속하기</span>
          </button>
        </form>
      </div>
    </section>
  );
}

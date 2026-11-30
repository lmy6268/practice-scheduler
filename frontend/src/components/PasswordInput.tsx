import { useRef, useState } from "react";
import { Icon } from "./Icon";

interface PasswordInputProps {
  id: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
  className?: string;
  hasError?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export function PasswordInput({
  id,
  value,
  onChange,
  placeholder = "숫자 6자리 입력",
  required = false,
  autoComplete = "off",
  className = "input",
  hasError = false,
  inputRef,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const internalRef = useRef<HTMLInputElement>(null);
  const resolvedRef = inputRef || internalRef;

  return (
    <div className="password-input-wrap">
      <input
        ref={resolvedRef}
        type={visible ? "text" : "password"}
        id={id}
        className={`${className}${hasError ? " input-error" : ""}`}
        placeholder={placeholder}
        inputMode="numeric"
        maxLength={6}
        autoComplete={autoComplete}
        aria-invalid={hasError || undefined}
        required={required}
        value={value}
        onChange={(e) => {
          const cleaned = e.target.value.replace(/\D/g, "").slice(0, 6);
          onChange(cleaned);
        }}
      />
      <button
        type="button"
        className="pw-toggle-btn"
        aria-label={visible ? "비밀번호 숨기기" : "비밀번호 보기"}
        aria-pressed={visible}
        onClick={() => {
          setVisible((prev) => !prev);
          resolvedRef.current?.focus();
        }}
      >
        <Icon name={visible ? "eye" : "eye-off"} className="ui-icon-sm" />
      </button>
    </div>
  );
}

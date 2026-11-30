import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Icon, type IconName } from "./Icon";
import { formatGuideText } from "../utils/text";

export type DialogActionVariant = "primary" | "secondary" | "ghost" | "danger";

export interface DialogAction<T extends string = string> {
  label: string;
  value: T;
  variant?: DialogActionVariant;
  icon?: IconName;
  autoFocus?: boolean;
}

export interface DialogOptions<T extends string = string> {
  title: string;
  message?: ReactNode;
  icon?: IconName;
  tone?: "default" | "danger";
  /** 미리보기 박스로 보여줄 텍스트 (예: 초대 문구) */
  preview?: string;
  actions: DialogAction<T>[];
}

export interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  icon?: IconName;
  tone?: "default" | "danger";
  confirmLabel?: string;
  cancelLabel?: string;
}

interface DialogContextValue {
  /** 사용자가 고른 action 의 value 를 반환. 닫기/ESC/바깥 클릭은 null. */
  openDialog: <T extends string>(options: DialogOptions<T>) => Promise<T | null>;
  /** 확인 → true, 취소/닫기 → false */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const DialogContext = createContext<DialogContextValue | null>(null);

interface ActiveDialog {
  options: DialogOptions<string>;
  resolve: (value: string | null) => void;
}

const VARIANT_CLASS: Record<DialogActionVariant, string> = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  ghost: "btn-ghost",
  danger: "btn-danger",
};

export function DialogProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ActiveDialog | null>(null);
  const activeRef = useRef<ActiveDialog | null>(null);
  activeRef.current = active;

  const close = useCallback((value: string | null) => {
    const current = activeRef.current;
    if (!current) return;
    activeRef.current = null;
    setActive(null);
    current.resolve(value);
  }, []);

  const openDialog = useCallback(<T extends string>(options: DialogOptions<T>) => {
    return new Promise<T | null>((resolve) => {
      // 이미 열린 다이얼로그가 있으면 취소 처리 후 교체
      activeRef.current?.resolve(null);
      const next: ActiveDialog = {
        options: options as DialogOptions<string>,
        resolve: resolve as (value: string | null) => void,
      };
      activeRef.current = next;
      setActive(next);
    });
  }, []);

  const confirm = useCallback(
    async (options: ConfirmOptions) => {
      const result = await openDialog<"confirm" | "cancel">({
        title: options.title,
        message: options.message,
        icon: options.icon,
        tone: options.tone,
        actions: [
          { label: options.cancelLabel || "취소", value: "cancel", variant: "ghost" },
          {
            label: options.confirmLabel || "확인",
            value: "confirm",
            variant: options.tone === "danger" ? "danger" : "primary",
            autoFocus: true,
          },
        ],
      });
      return result === "confirm";
    },
    [openDialog]
  );

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close(null);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [active, close]);

  const value = useMemo(() => ({ openDialog, confirm }), [openDialog, confirm]);

  const opts = active?.options;
  const isDanger = opts?.tone === "danger";

  return (
    <DialogContext.Provider value={value}>
      {children}
      {opts && (
        <div
          className="modal-backdrop app-dialog-backdrop"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="appDialogTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) close(null);
          }}
        >
          <div className="modal-card modal-sm app-dialog-card">
            <div className={`app-dialog-head${isDanger ? " danger" : ""}`}>
              {opts.icon && (
                <span className="app-dialog-icon" aria-hidden="true">
                  <Icon name={opts.icon} className="ui-icon-sm" />
                </span>
              )}
              <h3 id="appDialogTitle">{opts.title}</h3>
            </div>
            {opts.message && (
              <div className="app-dialog-message">
                {typeof opts.message === "string" ? formatGuideText(opts.message) : opts.message}
              </div>
            )}
            {opts.preview && <pre className="invite-preview-box">{opts.preview}</pre>}
            <div className="modal-actions">
              {opts.actions.map((action) => (
                <button
                  key={action.value}
                  type="button"
                  className={`btn ${VARIANT_CLASS[action.variant || "ghost"]}`}
                  autoFocus={action.autoFocus}
                  onClick={() => close(action.value)}
                >
                  {action.icon && <Icon name={action.icon} className="ui-icon-sm" />}
                  <span>{action.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error("useDialog must be used within DialogProvider");
  return ctx;
}

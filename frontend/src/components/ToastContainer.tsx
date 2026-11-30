import type { ToastItem } from "../types";

export function ToastContainer({ toasts }: { toasts: ToastItem[] }) {
  return (
    <div id="toastContainer" className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          {t.message}
        </div>
      ))}
    </div>
  );
}

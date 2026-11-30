import type { ToastItem } from "../types";
import { formatGuideText } from "../utils/text";

export function ToastContainer({ toasts }: { toasts: ToastItem[] }) {
  return (
    <div id="toastContainer" className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          {formatGuideText(t.message)}
        </div>
      ))}
    </div>
  );
}

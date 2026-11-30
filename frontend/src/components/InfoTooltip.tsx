import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { formatGuideText } from "../utils/text";

interface InfoTooltipProps {
  label: string;
  text: string;
}

export function InfoTooltip({ label, text }: InfoTooltipProps) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [align, setAlign] = useState<"" | "align-left" | "align-right">("");

  const updateAlignment = () => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    let boundsLeft = 0;
    let boundsRight = window.innerWidth;

    const clipParent = el.closest(".modal-card, .card");
    if (clipParent) {
      const parentRect = clipParent.getBoundingClientRect();
      boundsLeft = Math.max(boundsLeft, parentRect.left);
      boundsRight = Math.min(boundsRight, parentRect.right);
    }

    const spaceLeft = rect.left - boundsLeft;
    const spaceRight = boundsRight - rect.right;

    if (spaceLeft < 140 && spaceRight >= spaceLeft) {
      setAlign("align-left");
    } else if (spaceRight < 140 && spaceLeft > spaceRight) {
      setAlign("align-right");
    } else {
      setAlign("");
    }
  };

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (wrapRef.current && e.target instanceof Node && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.blur();
      }
    };
    document.addEventListener("click", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("click", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const cls = ["info-tooltip-wrap", open ? "open" : "", align].filter(Boolean).join(" ");

  return (
    <span
      ref={wrapRef}
      className={cls}
      onPointerEnter={updateAlignment}
      onFocus={updateAlignment}
    >
      <button
        ref={btnRef}
        type="button"
        className="info-icon-btn"
        aria-label={label}
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const next = !open;
          setOpen(next);
          if (next) {
            updateAlignment();
          } else {
            btnRef.current?.blur();
          }
        }}
      >
        <Icon name="info" className="ui-icon-sm" />
      </button>
      <span className="info-tooltip" role="tooltip">
        {formatGuideText(text)}
      </span>
    </span>
  );
}

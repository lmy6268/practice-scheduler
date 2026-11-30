import { useMemo, useState } from "react";
import type { Room } from "../types";
import { Icon } from "./Icon";
import { addMinutesToTimeStr, buildTimeSlots, formatDateShort } from "../utils/schedule";

interface ConfirmModalProps {
  room: Room;
  dateKey: string;
  initialStartTime: string;
  onClose: () => void;
  onConfirm: (payload: {
    date: string;
    startTime: string;
    endTime: string;
    location: string;
    note: string;
  }) => Promise<void>;
}

export function ConfirmModal({
  room,
  dateKey,
  initialStartTime,
  onClose,
  onConfirm,
}: ConfirmModalProps) {
  const startOptions = useMemo(
    () => buildTimeSlots(room.startHour, room.endHour, room.intervalMinutes),
    [room.startHour, room.endHour, room.intervalMinutes]
  );

  const endOptions = useMemo(() => {
    const list: string[] = [];
    for (
      let mins = room.startHour * 60 + room.intervalMinutes;
      mins <= room.endHour * 60;
      mins += room.intervalMinutes
    ) {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      list.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    }
    return list;
  }, [room.startHour, room.endHour, room.intervalMinutes]);

  const defaultEnd = useMemo(() => {
    const [h, m] = initialStartTime.split(":").map(Number);
    const remaining = room.endHour * 60 - (h * 60 + m);
    return addMinutesToTimeStr(initialStartTime, Math.min(120, remaining));
  }, [initialStartTime, room.endHour]);

  const [startTime, setStartTime] = useState(initialStartTime);
  const [endTime, setEndTime] = useState(defaultEnd);
  const [location, setLocation] = useState("");
  const [note, setNote] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (startTime >= endTime) {
      setErrorMsg("종료 시간은 시작 시간보다 늦어야 합니다.");
      return;
    }
    setSubmitting(true);
    try {
      await onConfirm({
        date: dateKey,
        startTime,
        endTime,
        location: location.trim(),
        note: note.trim(),
      });
    } catch (err: any) {
      setErrorMsg(err?.message || "일정 확정에 실패했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div id="confirmModal" className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="card-title-row">
          <h3>
            <Icon name="calendar" />
            <span>연습 일정 확정하기</span>
          </h3>
          <button
            type="button"
            id="closeConfirmModalBtn"
            className="btn btn-ghost btn-xs icon-close-btn"
            aria-label="닫기"
            onClick={onClose}
          >
            <Icon name="x" className="ui-icon-sm" />
          </button>
        </div>

        <form id="confirmScheduleForm" className="stack-md" noValidate onSubmit={handleSubmit}>
          <div className="form-group">
            <span className="form-label">선택 날짜 / 요일</span>
            <div id="confirmDateDisplay" className="readonly-pill">
              {formatDateShort(dateKey, room.scheduleMode)}
            </div>
          </div>

          <div className="time-range-row">
            <label className="field-inline">
              <span>시작 시간</span>
              <select
                id="confirmStartTime"
                className="input"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              >
                {startOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-inline">
              <span>종료 시간</span>
              <select
                id="confirmEndTime"
                className="input"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              >
                {endOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="form-group">
            <label htmlFor="confirmLocationInput" className="form-label">
              연습 장소
            </label>
            <input
              type="text"
              id="confirmLocationInput"
              className="input"
              placeholder="예) 본당 지하 연습실 / 3층 찬양실"
              maxLength={60}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="confirmNoteInput" className="form-label">
              공지 메모
            </label>
            <input
              type="text"
              id="confirmNoteInput"
              className="input"
              placeholder="예) 악보 출력해 오세요!"
              maxLength={120}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {errorMsg && (
            <p id="confirmErrorMsg" className="error-text">
              {errorMsg}
            </p>
          )}

          <div className="modal-actions">
            <button type="button" id="cancelConfirmBtn" className="btn btn-ghost" onClick={onClose}>
              취소
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              확정 저장하기
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

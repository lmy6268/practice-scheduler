import { useEffect, useRef } from "react";
import type { Room } from "../types";
import { Icon } from "../components/Icon";
import {
  WEEKLY_ORDER,
  buildTimeSlots,
  countDaySlots,
  formatDateLong,
  getRoomYearMonths,
} from "../utils/schedule";

interface ScheduleInputTabProps {
  room: Room;
  availability: Record<string, string>;
  memos: Record<string, string>;
  activeDay: string;
  calendarYear: number | null;
  calendarMonth: number | null;
  saving: boolean;
  onSelectDay: (day: string) => void;
  onChangeCalendarMonth: (year: number, month: number) => void;
  onSetSlotState: (slotKey: string, state: "available" | "none") => void;
  onChangeMemo: (day: string, value: string) => void;
  onSave: () => void;
}

export function ScheduleInputTab({
  room,
  availability,
  memos,
  activeDay,
  calendarYear,
  calendarMonth,
  saving,
  onSelectDay,
  onChangeCalendarMonth,
  onSetSlotState,
  onChangeMemo,
  onSave,
}: ScheduleInputTabProps) {
  const paintListRef = useRef<HTMLDivElement>(null);
  const paintingRef = useRef<{
    active: boolean;
    targetState: "available" | "none";
    lastKey: string;
  }>({ active: false, targetState: "available", lastKey: "" });

  const onSetSlotStateRef = useRef(onSetSlotState);
  onSetSlotStateRef.current = onSetSlotState;

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!paintingRef.current.active) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const bar = el ? el.closest<HTMLElement>("[data-slot-key]") : null;
      if (bar && paintListRef.current && paintListRef.current.contains(bar)) {
        const key = bar.dataset.slotKey || "";
        if (key && key !== paintingRef.current.lastKey) {
          paintingRef.current.lastKey = key;
          onSetSlotStateRef.current(key, paintingRef.current.targetState);
        }
      }
    };

    const stopPainting = () => {
      paintingRef.current.active = false;
      paintingRef.current.lastKey = "";
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopPainting);
    window.addEventListener("pointercancel", stopPainting);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopPainting);
      window.removeEventListener("pointercancel", stopPainting);
    };
  }, []);

  const renderCalendar = () => {
    const openSet = new Set(room.dates || []);
    if (room.scheduleMode === "weekly") {
      return (
        <div className="weekly-cal-grid">
          {WEEKLY_ORDER.map((dayName) => {
            if (!openSet.has(dayName)) {
              return (
                <div key={dayName} className="cal-day-cell disabled">
                  <span className="cal-day-num">{dayName}</span>
                  <span className="cal-day-sub">미모집</span>
                </div>
              );
            }
            const isRegistered = countDaySlots(availability, dayName) > 0;
            const editing = activeDay === dayName;
            const cls = [
              "cal-day-cell open",
              dayName === "주일" ? "sunday" : dayName === "토" ? "saturday" : "",
              isRegistered ? "selected done" : "",
              editing ? "editing" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <button
                key={dayName}
                type="button"
                className={cls}
                onClick={() => onSelectDay(dayName)}
              >
                <span className="cal-day-num">
                  {dayName === "주일" ? "주일" : `${dayName}요일`}
                </span>
                {isRegistered && (
                  <span className="cal-day-sub done">
                    <Icon name="check" className="ui-icon-xxs" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      );
    }

    const months = getRoomYearMonths(room);
    if (!months.length) {
      return <div className="empty-box">등록된 후보 날짜가 없습니다.</div>;
    }

    let curIdx = months.findIndex((m) => m.year === calendarYear && m.month === calendarMonth);
    if (curIdx < 0) curIdx = 0;
    const { year, month } = months[curIdx];
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingBlanks = firstDay.getDay();

    const cells: React.ReactNode[] = [];
    for (let i = 0; i < leadingBlanks; i += 1) {
      cells.push(<div key={`blank-${i}`} className="cal-day-cell blank" />);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (!openSet.has(dateStr)) {
        cells.push(
          <div key={dateStr} className="cal-day-cell disabled">
            <span className="cal-day-num">{day}</span>
          </div>
        );
        continue;
      }
      const wd = new Date(year, month, day).getDay();
      const isRegistered = countDaySlots(availability, dateStr) > 0;
      const editing = activeDay === dateStr;
      const cls = [
        "cal-day-cell open",
        wd === 0 ? "sunday" : wd === 6 ? "saturday" : "",
        isRegistered ? "selected done" : "",
        editing ? "editing" : "",
      ]
        .filter(Boolean)
        .join(" ");
      cells.push(
        <button
          key={dateStr}
          type="button"
          className={cls}
          onClick={() => onSelectDay(dateStr)}
        >
          <span className="cal-day-num">{day}</span>
          {isRegistered && (
            <span className="cal-day-sub done">
              <Icon name="check" className="ui-icon-xxs" />
            </span>
          )}
        </button>
      );
    }

    return (
      <>
        <div className="month-cal-header">
          <span className="month-cal-title">
            {year}년 {month + 1}월
          </span>
          <div className="month-cal-nav">
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              aria-label="이전 달"
              disabled={curIdx === 0}
              onClick={() => {
                if (curIdx > 0) {
                  onChangeCalendarMonth(months[curIdx - 1].year, months[curIdx - 1].month);
                }
              }}
            >
              <Icon name="chevron-left" className="ui-icon-xs" />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              aria-label="다음 달"
              disabled={curIdx === months.length - 1}
              onClick={() => {
                if (curIdx < months.length - 1) {
                  onChangeCalendarMonth(months[curIdx + 1].year, months[curIdx + 1].month);
                }
              }}
            >
              <Icon name="chevron-right" className="ui-icon-xs" />
            </button>
          </div>
        </div>
        <div className="month-cal-weekdays">
          <span className="sunday">일</span>
          <span>월</span>
          <span>화</span>
          <span>수</span>
          <span>목</span>
          <span>금</span>
          <span className="saturday">토</span>
        </div>
        <div className="month-cal-grid">{cells}</div>
      </>
    );
  };

  const slots = buildTimeSlots(room.startHour, room.endHour, room.intervalMinutes);

  return (
    <div id="workspaceTabInput" className="tab-panel">
      <div className="card step-card schedule-input-card">
        <div className="step-header">
          <div>
            <h3>날짜 선택</h3>
            <p className="muted-text">
              날짜를 눌러 가능한 시간을 등록하면 해당 날짜가 선택됩니다.
            </p>
          </div>
        </div>

        <div id="step1CalendarMount">{renderCalendar()}</div>

        {!activeDay ? (
          <div id="step2EmptyNotice" className="empty-box">
            캘린더에서 날짜를 선택하면 메모와 시간 선택 영역이 나타납니다.
          </div>
        ) : (
          <div id="step2EditorBody" className="day-detail-section">
            <h3 id="step2ActiveDayTitle">{formatDateLong(activeDay, room.scheduleMode)}</h3>

            <div className="memo-input-wrap">
              <label htmlFor="dayMemoInput" className="form-label">
                메모
              </label>
              <input
                type="text"
                id="dayMemoInput"
                className="input"
                placeholder="예) 저녁 7시 30분부터 합류 가능합니다"
                maxLength={120}
                value={memos[activeDay] || ""}
                onChange={(e) => onChangeMemo(activeDay, e.target.value)}
              />
            </div>

            <div className="form-group">
              <span className="form-label">시간 선택</span>
              <div id="timePaintList" ref={paintListRef} className="time-paint-list">
                {slots.map((timeStr) => {
                  const slotKey = `${activeDay}|${timeStr}`;
                  const rawState = availability[slotKey];
                  const slotState =
                    rawState === "available" || rawState === "maybe" ? "available" : "none";
                  return (
                    <div key={slotKey} className="time-paint-row">
                      <div className="time-label-cell">{timeStr}</div>
                      <div
                        className="time-slot-bar"
                        data-slot-key={slotKey}
                        data-state={slotState}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          const nextState = slotState === "available" ? "none" : "available";
                          paintingRef.current = {
                            active: true,
                            targetState: nextState,
                            lastKey: slotKey,
                          };
                          onSetSlotState(slotKey, nextState);
                        }}
                      >
                        <span>{slotState === "available" ? "가능" : "터치/드래그로 선택"}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div className="save-bar">
          <button
            type="button"
            id="saveAvailabilityBtn"
            className="btn btn-primary btn-lg"
            disabled={saving}
            onClick={onSave}
          >
            {saving ? "저장 중..." : "저장"}
          </button>
        </div>
      </div>
    </div>
  );
}

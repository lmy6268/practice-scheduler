import type { Room } from "../types";
import { Icon } from "../components/Icon";
import {
  WEEKLY_ORDER,
  buildTimeSlots,
  countDaySlots,
  formatDateLong,
  formatTimeSlotRange,
  getRoomYearMonths,
} from "../utils/schedule";
import { useMonthSwipe } from "../utils/useMonthSwipe";

interface ScheduleInputTabProps {
  room: Room;
  availability: Record<string, string>;
  memos: Record<string, string>;
  activeDay: string;
  calendarYear: number | null;
  calendarMonth: number | null;
  saving: boolean;
  togglingResponsesClosed: boolean;
  onToggleResponsesClosed: () => void;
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
  togglingResponsesClosed,
  onToggleResponsesClosed,
  onSelectDay,
  onChangeCalendarMonth,
  onSetSlotState,
  onChangeMemo,
  onSave,
}: ScheduleInputTabProps) {
  const months = room.scheduleMode === "dates" ? getRoomYearMonths(room) : [];
  let curIdx = months.findIndex((m) => m.year === calendarYear && m.month === calendarMonth);
  if (curIdx < 0 && months.length > 0) curIdx = 0;

  const canPrev = room.scheduleMode === "dates" && curIdx > 0;
  const canNext = room.scheduleMode === "dates" && curIdx >= 0 && curIdx < months.length - 1;

  const goPrevMonth = () => {
    if (canPrev) {
      onChangeCalendarMonth(months[curIdx - 1].year, months[curIdx - 1].month);
    }
  };
  const goNextMonth = () => {
    if (canNext) {
      onChangeCalendarMonth(months[curIdx + 1].year, months[curIdx + 1].month);
    }
  };

  const swipeHandlers = useMonthSwipe({
    canPrev,
    canNext,
    onPrev: goPrevMonth,
    onNext: goNextMonth,
  });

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

    if (!months.length) {
      return <div className="empty-box">등록된 후보 날짜가 없습니다.</div>;
    }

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
      <div {...swipeHandlers}>
        <div className="month-cal-header">
          <span className="month-cal-title">
            {year}년 {month + 1}월
          </span>
          <div className="month-cal-nav">
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              aria-label="이전 달"
              disabled={!canPrev}
              onClick={goPrevMonth}
            >
              <Icon name="chevron-left" className="ui-icon-xs" />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              aria-label="다음 달"
              disabled={!canNext}
              onClick={goNextMonth}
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
      </div>
    );
  };

  const slots = buildTimeSlots(room.startHour, room.endHour, room.intervalMinutes);
  const isClosed = Boolean(room.responsesClosed);

  return (
    <div id="workspaceTabInput" className="tab-panel">
      <div className="card step-card schedule-input-card">
        {isClosed && (
          <div className="closed-notice-banner" role="status">
            <div className="closed-notice-text">
              <strong>
                <Icon name="lock" className="ui-icon-sm" />
                <span>응답이 마감되었습니다</span>
              </strong>
              <p className="muted-text">
                방장이 응답을 마감하여 더 이상 일정을 수정할 수 없습니다. 등록한 일정은 읽기 전용으로 확인할 수 있습니다.
              </p>
            </div>
            {room.isHost && (
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                disabled={togglingResponsesClosed}
                onClick={onToggleResponsesClosed}
              >
                {togglingResponsesClosed ? "변경 중..." : "응답 다시 열기"}
              </button>
            )}
          </div>
        )}

        <div className="step-header">
          <div>
            <h3>날짜 선택</h3>
            <p className="muted-text">
              {isClosed
                ? "날짜를 누르면 내가 등록한 시간과 메모를 확인할 수 있습니다."
                : "날짜를 눌러 가능한 시간을 등록하면 해당 날짜가 선택됩니다."}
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
                placeholder={isClosed ? "등록된 메모 없음" : "예) 저녁 7시 30분부터 합류 가능합니다"}
                maxLength={120}
                value={memos[activeDay] || ""}
                disabled={isClosed}
                readOnly={isClosed}
                onChange={(e) => {
                  if (!isClosed) onChangeMemo(activeDay, e.target.value);
                }}
              />
            </div>

            <div className="form-group">
              <span className="form-label">시간 선택</span>
              <div id="timePaintList" className="time-paint-list">
                {slots.map((timeStr) => {
                  const slotKey = `${activeDay}|${timeStr}`;
                  const timeRange = formatTimeSlotRange(timeStr, room.intervalMinutes);
                  const rawState = availability[slotKey];
                  const slotState =
                    rawState === "available" || rawState === "maybe" ? "available" : "none";
                  return (
                    <div key={slotKey} className="time-paint-row">
                      <div className="time-label-cell">{timeRange}</div>
                      <button
                        type="button"
                        className="time-slot-bar"
                        data-slot-key={slotKey}
                        data-state={slotState}
                        disabled={isClosed}
                        onClick={() => {
                          if (isClosed) return;
                          onSetSlotState(slotKey, slotState === "available" ? "none" : "available");
                        }}
                      >
                        <span>
                          {slotState === "available"
                            ? "가능"
                            : isClosed
                              ? "미선택"
                              : "터치하여 선택"}
                        </span>
                      </button>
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
            disabled={saving || isClosed}
            onClick={onSave}
          >
            {isClosed ? (
              <>
                <Icon name="lock" className="ui-icon-sm" />
                <span>응답 마감됨</span>
              </>
            ) : saving ? (
              "저장 중..."
            ) : (
              "저장"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

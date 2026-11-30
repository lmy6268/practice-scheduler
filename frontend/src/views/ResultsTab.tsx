import { useMemo, useRef } from "react";
import type { ConfirmedSchedule, Participant, Room, RosterStatusFilter } from "../types";
import { Icon } from "../components/Icon";
import { RoleTag } from "../components/RoleTag";
import {
  WEEKLY_ORDER,
  addMinutesToTimeStr,
  buildTimeSlots,
  computeDaySummary,
  computeSlotSummary,
  formatDateLong,
  formatDateShort,
  formatTimeSlotRange,
  getResultsDayLevel,
  getRoomYearMonths,
  hasParticipantResponded,
  isSlotConfirmed,
  parseLocalDate,
} from "../utils/schedule";
import { useMonthSwipe } from "../utils/useMonthSwipe";

interface ResultsTabProps {
  room: Room;
  essentialOnly: boolean;
  filterRoles: string[];
  rosterStatusFilter: RosterStatusFilter;
  rosterRoleFilter: string;
  activeDay: string;
  selectedSlotKey: string;
  calendarYear: number | null;
  calendarMonth: number | null;
  onToggleEssentialOnly: () => void;
  onToggleFilterRole: (role: string) => void;
  onClearFilters: () => void;
  onChangeRosterStatus: (status: RosterStatusFilter) => void;
  onChangeRosterRole: (role: string) => void;
  onSelectDay: (day: string, bestSlotKey: string) => void;
  onCloseDay: () => void;
  onSelectSlot: (slotKey: string) => void;
  onChangeCalendarMonth: (year: number, month: number) => void;
  onSelectRecommendation: (slotKey: string, dateKey: string, year: number | null, month: number | null) => void;
  onCopyConfirmed: (item: ConfirmedSchedule) => void;
  onDeleteConfirmed: (cid: string) => void;
  onOpenConfirmModal: (dateKey: string, startTime: string) => void;
  togglingResponsesClosed: boolean;
  onToggleResponsesClosed: () => void;
}

export function ResultsTab({
  room,
  essentialOnly,
  filterRoles,
  rosterStatusFilter,
  rosterRoleFilter,
  activeDay,
  selectedSlotKey,
  calendarYear,
  calendarMonth,
  onToggleEssentialOnly,
  onToggleFilterRole,
  onClearFilters,
  onChangeRosterStatus,
  onChangeRosterRole,
  onSelectDay,
  onCloseDay,
  onSelectSlot,
  onChangeCalendarMonth,
  onSelectRecommendation,
  onCopyConfirmed,
  onDeleteConfirmed,
  onOpenConfirmModal: _onOpenConfirmModal,
  togglingResponsesClosed,
  onToggleResponsesClosed,
}: ResultsTabProps) {
  const detailWrapRef = useRef<HTMLDivElement>(null);

  const months = useMemo(
    () => (room.scheduleMode === "dates" ? getRoomYearMonths(room) : []),
    [room]
  );
  let curMonthIdx = months.findIndex((m) => m.year === calendarYear && m.month === calendarMonth);
  if (curMonthIdx < 0 && months.length > 0) curMonthIdx = 0;

  const canPrevMonth = room.scheduleMode === "dates" && curMonthIdx > 0;
  const canNextMonth =
    room.scheduleMode === "dates" && curMonthIdx >= 0 && curMonthIdx < months.length - 1;

  const goPrevMonth = () => {
    if (canPrevMonth) {
      onChangeCalendarMonth(months[curMonthIdx - 1].year, months[curMonthIdx - 1].month);
    }
  };
  const goNextMonth = () => {
    if (canNextMonth) {
      onChangeCalendarMonth(months[curMonthIdx + 1].year, months[curMonthIdx + 1].month);
    }
  };

  const resultsSwipeHandlers = useMonthSwipe({
    canPrev: canPrevMonth,
    canNext: canNextMonth,
    onPrev: goPrevMonth,
    onNext: goNextMonth,
  });

  const participants = room.participants || [];
  const total = Math.max(1, participants.length);
  const essentialRoles = room.essentialRoles || [];
  const roomRoles = room.roles || [];
  const slots = useMemo(
    () => buildTimeSlots(room.startHour, room.endHour, room.intervalMinutes),
    [room.startHour, room.endHour, room.intervalMinutes]
  );

  // Roster calculations
  const respondedCount = participants.filter(hasParticipantResponded).length;
  const pendingCount = participants.length - respondedCount;

  const rosterRoles = useMemo(() => {
    const list: string[] = [];
    const seen = new Set<string>();
    roomRoles.forEach((r) => {
      if (!seen.has(r)) {
        seen.add(r);
        list.push(r);
      }
    });
    participants.forEach((p) => {
      (p.roles || []).forEach((r) => {
        if (!seen.has(r)) {
          seen.add(r);
          list.push(r);
        }
      });
    });
    return list;
  }, [roomRoles, participants]);

  const effectiveRosterRole =
    rosterRoleFilter && rosterRoles.includes(rosterRoleFilter) ? rosterRoleFilter : "";

  const filteredRoster = useMemo(() => {
    const byStatus = participants.filter((p) => {
      if (rosterStatusFilter === "responded") return hasParticipantResponded(p);
      if (rosterStatusFilter === "pending") return !hasParticipantResponded(p);
      return true;
    });
    return effectiveRosterRole
      ? byStatus.filter((p) => (p.roles || []).includes(effectiveRosterRole))
      : byStatus;
  }, [participants, rosterStatusFilter, effectiveRosterRole]);

  // Top 3 recommendations
  const top3 = useMemo(() => {
    if (!participants.length) return [];
    const candidates: Array<{
      dateKey: string;
      firstSlotKey: string;
      startTime: string;
      endTime: string;
      availCount: number;
      unavailCount: number;
      activeCount: number;
      score: number;
      essentialCovered: boolean;
    }> = [];

    (room.dates || []).forEach((dateKey) => {
      let currentBlock: (typeof candidates)[number] | null = null;
      slots.forEach((timeStr) => {
        const summary = computeSlotSummary(room, `${dateKey}|${timeStr}`, filterRoles, essentialOnly);
        if (summary.activeCount === 0) {
          if (currentBlock) {
            candidates.push(currentBlock);
            currentBlock = null;
          }
          return;
        }
        if (
          currentBlock &&
          currentBlock.availCount === summary.available.length &&
          currentBlock.essentialCovered === summary.essentialCovered
        ) {
          currentBlock.endTime = addMinutesToTimeStr(timeStr, room.intervalMinutes);
        } else {
          if (currentBlock) candidates.push(currentBlock);
          currentBlock = {
            dateKey,
            firstSlotKey: summary.slotKey,
            startTime: timeStr,
            endTime: addMinutesToTimeStr(timeStr, room.intervalMinutes),
            availCount: summary.available.length,
            unavailCount: summary.unavailable.length,
            activeCount: summary.activeCount,
            score: summary.score + (summary.essentialCovered ? 0.5 : 0),
            essentialCovered: summary.essentialCovered,
          };
        }
      });
      if (currentBlock) candidates.push(currentBlock);
    });

    candidates.sort((a, b) => b.score - a.score || b.activeCount - a.activeCount);
    return candidates.slice(0, 3);
  }, [room, participants.length, slots, filterRoles, essentialOnly]);

  // Day summaries cache
  const daySummaries = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeDaySummary>>();
    (room.dates || []).forEach((d) => {
      map.set(d, computeDaySummary(room, d, filterRoles, essentialOnly));
    });
    return map;
  }, [room, filterRoles, essentialOnly]);

  // Effective active day (close if filtered out)
  const effectiveActiveDay = useMemo(() => {
    if (!activeDay) return "";
    const sum = daySummaries.get(activeDay);
    if (!sum || sum.displayCount <= 0) return "";
    return activeDay;
  }, [activeDay, daySummaries]);

  const effectiveSelectedSlotKey = useMemo(() => {
    if (!effectiveActiveDay) return "";
    if (selectedSlotKey && selectedSlotKey.startsWith(`${effectiveActiveDay}|`)) {
      return selectedSlotKey;
    }
    const daySum = daySummaries.get(effectiveActiveDay);
    return (daySum && daySum.bestSlotKey) || (slots.length ? `${effectiveActiveDay}|${slots[0]}` : "");
  }, [effectiveActiveDay, selectedSlotKey, daySummaries, slots]);

  const hasEssential = essentialRoles.length > 0;
  const hasAnyFilterUi = hasEssential || roomRoles.length > 0;
  const activeFilterTexts: string[] = [];
  if (essentialOnly) activeFilterTexts.push("필수 역할 포함");
  if (filterRoles.length) {
    activeFilterTexts.push(`선택 역할(${filterRoles.join(" + ")}) 모두 가능`);
  }

  const anyAvailDay = (room.dates || []).some((d) => (daySummaries.get(d)?.displayCount || 0) > 0);

  const renderMemberList = (members: Participant[], dateKey: string, showMemo: boolean) => {
    if (!members.length) {
      return <span className="muted-text">없음</span>;
    }
    return members.map((p) => {
      const memoText = showMemo && p.memos ? p.memos[dateKey] || "" : "";
      return (
        <div key={p.id || p.name} className="detail-member-row">
          <div className="detail-member-main">
            <strong>{p.name}</strong>
            {(p.roles || []).map((r) => (
              <RoleTag key={r} roleName={r} isEssential={essentialRoles.includes(r)} />
            ))}
          </div>
          {memoText && (
            <span className="detail-member-memo">
              <Icon name="message" className="ui-icon-xs" />
              <span>{memoText}</span>
            </span>
          )}
        </div>
      );
    });
  };

  const renderResultsCalendar = () => {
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
            const daySum = daySummaries.get(dayName) || computeDaySummary(room, dayName, filterRoles, essentialOnly);
            const hasAvail = daySum.displayCount > 0;
            const level = getResultsDayLevel(daySum.displayCount, total);
            const isActive = effectiveActiveDay === dayName;
            const cls = [
              "cal-day-cell results-cal-day",
              hasAvail ? `open has-avail res-hm-${level}` : "open no-avail",
              dayName === "주일" ? "sunday" : dayName === "토" ? "saturday" : "",
              daySum.filteredOut ? "filter-dimmed" : "",
              daySum.isConfirmed ? "confirmed-day" : "",
              isActive ? "editing" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <button
                key={dayName}
                type="button"
                className={cls}
                disabled={!hasAvail}
                title={`${formatDateShort(dayName, room.scheduleMode)} (${daySum.displayCount}명 가능)`}
                onClick={() => onSelectDay(dayName, daySum.bestSlotKey)}
              >
                <span className="cal-day-num">
                  {dayName === "주일" ? "주일" : `${dayName}요일`}
                </span>
                <span className={`cal-day-sub results-count${hasAvail ? "" : " zero"}`}>
                  <Icon name="user" className="ui-icon-xxs" />
                  <span>{daySum.displayCount}</span>
                </span>
              </button>
            );
          })}
        </div>
      );
    }

    if (!months.length) {
      return <div className="empty-box">등록된 후보 날짜가 없습니다.</div>;
    }
    const { year, month } = months[curMonthIdx];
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
      const daySum = daySummaries.get(dateStr) || computeDaySummary(room, dateStr, filterRoles, essentialOnly);
      const hasAvail = daySum.displayCount > 0;
      const level = getResultsDayLevel(daySum.displayCount, total);
      const isActive = effectiveActiveDay === dateStr;
      const cls = [
        "cal-day-cell results-cal-day",
        hasAvail ? `open has-avail res-hm-${level}` : "open no-avail",
        wd === 0 ? "sunday" : wd === 6 ? "saturday" : "",
        daySum.filteredOut ? "filter-dimmed" : "",
        daySum.isConfirmed ? "confirmed-day" : "",
        isActive ? "editing" : "",
      ]
        .filter(Boolean)
        .join(" ");
      cells.push(
        <button
          key={dateStr}
          type="button"
          className={cls}
          disabled={!hasAvail}
          title={`${formatDateShort(dateStr, room.scheduleMode)} (${daySum.displayCount}명 가능)`}
          onClick={() => onSelectDay(dateStr, daySum.bestSlotKey)}
        >
          <span className="cal-day-num">{day}</span>
          <span className={`cal-day-sub results-count${hasAvail ? "" : " zero"}`}>
            <Icon name="user" className="ui-icon-xxs" />
            <span>{daySum.displayCount}</span>
          </span>
        </button>
      );
    }

    return (
      <div {...resultsSwipeHandlers}>
        <div className="month-cal-header">
          <span className="month-cal-title">
            {year}년 {month + 1}월
          </span>
          <div className="month-cal-nav">
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              aria-label="이전 달"
              disabled={!canPrevMonth}
              onClick={goPrevMonth}
            >
              <Icon name="chevron-left" className="ui-icon-xs" />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              aria-label="다음 달"
              disabled={!canNextMonth}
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

  const renderSlotDetail = () => {
    if (!effectiveSelectedSlotKey || !effectiveSelectedSlotKey.includes("|")) {
      return (
        <div className="empty-box">
          시간을 선택하면 해당 시간의 역할별 가능 명단이 표시됩니다.
        </div>
      );
    }
    const [dateKey, timeStr] = effectiveSelectedSlotKey.split("|");
    const endTime = addMinutesToTimeStr(timeStr, room.intervalMinutes);
    const sum = computeSlotSummary(room, effectiveSelectedSlotKey, filterRoles, essentialOnly);

    return (
      <>
        <div className="section-header-row">
          <div>
            <h4>
              <Icon name="calendar" className="ui-icon-sm" />
              <span>
                {formatDateShort(dateKey, room.scheduleMode)} {timeStr} ~ {endTime}
              </span>
            </h4>
            <p className="muted-text">
              가능 {sum.available.length} · 불가능 {sum.unavailable.length}
            </p>
          </div>
          {essentialRoles.length > 0 && (
            <span className="meta-pill">
              <Icon name={sum.essentialCovered ? "star" : "alert"} className="ui-icon-xs" />
              <span>{sum.essentialCovered ? "필수 역할 충족" : "필수 역할 일부 미포함"}</span>
            </span>
          )}
        </div>

        <div className="detail-group">
          <div className="detail-group-title">
            <span className="status-dot dot-avail" />
            <span>가능 ({sum.available.length})</span>
          </div>
          {renderMemberList(sum.available, dateKey, true)}
        </div>

        <div className="detail-group">
          <div className="detail-group-title">
            <span className="status-dot dot-none" />
            <span>불가능 ({sum.unavailable.length})</span>
          </div>
          {renderMemberList(sum.unavailable, dateKey, false)}
        </div>

        {/* 임시 숨김: 연습 일정 확정하기 버튼
        {room.isHost && (
          <button
            type="button"
            id="openConfirmModalBtn"
            className="btn btn-primary"
            onClick={() => _onOpenConfirmModal(dateKey, timeStr)}
          >
            <Icon name="calendar" className="ui-icon-sm" />
            <span>이 시간으로 연습 확정하기</span>
          </button>
        )}
        */}
      </>
    );
  };

  const confirmedList = room.confirmedSchedules || [];

  let rosterEmptyMsg = "아직 참여한 사람이 없습니다.";
  if (participants.length > 0) {
    if (effectiveRosterRole) rosterEmptyMsg = "해당 조건의 참여자가 없습니다.";
    else if (rosterStatusFilter === "responded") rosterEmptyMsg = "아직 일정을 등록한 응답자가 없습니다.";
    else if (rosterStatusFilter === "pending") rosterEmptyMsg = "미응답자가 없습니다.";
  }

  return (
    <div id="workspaceTabResults" className="tab-panel">
      {confirmedList.length > 0 && (
        <div id="confirmedBannerContainer">
          <div className="confirmed-banner">
            <strong>
              <Icon name="calendar" className="ui-icon-sm" />
              <span>확정된 연습 일정</span>
            </strong>
            {confirmedList.map((item) => (
              <div key={item.id} className="confirmed-item-row">
                <div className="confirmed-item-main">
                  <strong>
                    {formatDateShort(item.date, room.scheduleMode)} {item.startTime} ~{" "}
                    {item.endTime}
                  </strong>
                  <span className="confirmed-meta-list">
                    {item.location && (
                      <span className="confirmed-meta-item">
                        <Icon name="pin" className="ui-icon-xs" />
                        <span>{item.location}</span>
                      </span>
                    )}
                    {item.note && (
                      <span className="confirmed-meta-item">
                        <Icon name="message" className="ui-icon-xs" />
                        <span>{item.note}</span>
                      </span>
                    )}
                  </span>
                </div>
                <div className="ws-btn-row">
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs copy-confirmed-btn"
                    onClick={() => onCopyConfirmed(item)}
                  >
                    <Icon name="copy" className="ui-icon-xs" />
                    <span>카톡 공지 복사</span>
                  </button>
                  {room.isHost && (
                    <button
                      type="button"
                      className="btn btn-danger btn-xs del-confirmed-btn"
                      onClick={() => onDeleteConfirmed(item.id)}
                    >
                      취소
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="section-header-row">
          <h3>
            <Icon name="users" />
            <span>참여 현황</span>
          </h3>
          {room.isHost && (
            <button
              type="button"
              id="toggleResponsesClosedBtn"
              className={`btn btn-xs ${room.responsesClosed ? "btn-secondary" : "btn-ghost"}`}
              disabled={togglingResponsesClosed}
              onClick={onToggleResponsesClosed}
            >
              <Icon name="lock" className="ui-icon-xs" />
              <span>
                {togglingResponsesClosed
                  ? "변경 중..."
                  : room.responsesClosed
                    ? "응답 다시 열기"
                    : "응답 마감"}
              </span>
            </button>
          )}
        </div>
        <div id="rosterStatusStrip" className="roster-status-strip">
          {(
            [
              { key: "all", label: `참여자 전체 ${participants.length}` },
              { key: "responded", label: `응답자 ${respondedCount}` },
              { key: "pending", label: `미응답자 ${pendingCount}` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`filter-chip${rosterStatusFilter === tab.key ? " active" : ""}`}
              onClick={() => onChangeRosterStatus(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {rosterRoles.length > 0 && (
          <div id="roleSummaryStrip" className="role-summary-strip">
            <button
              type="button"
              className={`filter-chip${effectiveRosterRole === "" ? " active" : ""}`}
              onClick={() => onChangeRosterRole("")}
            >
              전체
            </button>
            {rosterRoles.map((role) => (
              <button
                key={role}
                type="button"
                className={`filter-chip${effectiveRosterRole === role ? " active" : ""}`}
                onClick={() => onChangeRosterRole(role)}
              >
                {role}
              </button>
            ))}
          </div>
        )}

        <div id="rosterMemberList" className="roster-member-list">
          {filteredRoster.length === 0 ? (
            <span className="muted-text">{rosterEmptyMsg}</span>
          ) : (
            filteredRoster.map((p) => {
              const responded = hasParticipantResponded(p);
              return (
                <div
                  key={p.id || p.name}
                  className={`roster-member-pill${responded ? "" : " is-pending"}`}
                >
                  <span
                    className={`status-dot ${responded ? "dot-avail" : "dot-none"}`}
                    aria-hidden="true"
                  />
                  <strong>{p.name}</strong>
                  {(p.roles || []).map((r) => (
                    <RoleTag key={r} roleName={r} isEssential={essentialRoles.includes(r)} />
                  ))}
                  {!responded && <span className="roster-pending-tag">미응답</span>}
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="card">
        <div className="section-header-row">
          <h3>
            <Icon name="award" />
            <span>최적 연습 시간 Top 3</span>
          </h3>
        </div>
        <div id="topRecommendationsGrid" className="top-rec-grid">
          {!participants.length ? (
            <div className="empty-box">
              응답 데이터가 쌓이면 추천 시간 TOP 3가 표시됩니다.
            </div>
          ) : !top3.length ? (
            <div className="empty-box">아직 선택된 가능 시간이 없습니다.</div>
          ) : (
            top3.map((item, idx) => (
              <button
                key={`${item.firstSlotKey}-${idx}`}
                type="button"
                className="top-rec-card"
                onClick={() => {
                  let y: number | null = null;
                  let m: number | null = null;
                  if (room.scheduleMode === "dates") {
                    const dt = parseLocalDate(item.dateKey);
                    if (dt) {
                      y = dt.getFullYear();
                      m = dt.getMonth();
                    }
                  }
                  onSelectRecommendation(item.firstSlotKey, item.dateKey, y, m);
                  setTimeout(() => {
                    detailWrapRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "nearest",
                    });
                  }, 0);
                }}
              >
                <span className="top-rec-rank">추천 {idx + 1}순위</span>
                <span className="top-rec-time">
                  {formatDateShort(item.dateKey, room.scheduleMode)} {item.startTime} ~{" "}
                  {item.endTime}
                </span>
                <span className="top-rec-stats">
                  <span className="status-dot dot-avail" /> 가능 {item.availCount}명 ·{" "}
                  <span className="status-dot dot-none" /> 불가능 {item.unavailCount}명
                </span>
                {essentialRoles.length > 0 && item.essentialCovered && (
                  <span className="meta-pill">
                    <Icon name="star" className="ui-icon-xs" />
                    <span>필수 역할 충족</span>
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>

      <div className="card">
        <div className="section-header-row">
          <h3>
            <Icon name="calendar" />
            <span id="resultsCalendarCardTitle">
              {hasAnyFilterUi ? "날짜별 현황 & 역할 필터링" : "날짜별 현황"}
            </span>
          </h3>
          {activeFilterTexts.length > 0 && (
            <button
              type="button"
              id="clearFiltersBtn"
              className="btn btn-ghost btn-xs"
              onClick={onClearFilters}
            >
              필터 초기화
            </button>
          )}
        </div>

        {hasAnyFilterUi && (
          <div id="resultsFilterBar" className="filter-bar">
            {hasEssential && (
              <button
                type="button"
                id="essentialFilterBtn"
                className={`filter-chip essential-chip${essentialOnly ? " active" : ""}`}
                onClick={onToggleEssentialOnly}
              >
                <Icon name="star" className="ui-icon-xs" />
                <span>필수 역할({essentialRoles.join(", ")}) 모두 포함</span>
              </button>
            )}
            {roomRoles.length > 0 && (
              <div id="roleFilterChips" className="role-filter-chips">
                {roomRoles.map((role) => (
                  <button
                    key={role}
                    type="button"
                    className={`filter-chip${filterRoles.includes(role) ? " active" : ""}`}
                    onClick={() => onToggleFilterRole(role)}
                  >
                    {role}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activeFilterTexts.length > 0 && (
          <p id="filterStatusHint" className="help-text">
            필터 적용 중: {activeFilterTexts.join(" · ")}
          </p>
        )}

        <div id="resultsCalendarMount" className="results-calendar-mount">
          {renderResultsCalendar()}
        </div>

        {!effectiveActiveDay ? (
          <div id="resultsDayEmptyNotice" className="empty-box results-day-empty">
            {anyAvailDay
              ? "가능한 인원이 표시된 날짜를 클릭하면 아래에 시간별 현황과 상세 명단이 표시됩니다."
              : "아직 조건에 맞는 가능 시간이 없습니다."}
          </div>
        ) : (
          <div
            ref={detailWrapRef}
            id="resultsDayDetailWrap"
            className="day-detail-section results-day-detail"
          >
            <div className="section-header-row">
              <h4 id="resultsActiveDayTitle" className="results-active-day-title">
                <Icon name="clock" className="ui-icon-sm" />
                <span>{formatDateLong(effectiveActiveDay, room.scheduleMode)} 시간별 현황</span>
              </h4>
              <button
                type="button"
                id="closeResultsDayBtn"
                className="btn btn-ghost btn-xs icon-close-btn"
                aria-label="시간 보기 닫기"
                onClick={onCloseDay}
              >
                <Icon name="x" className="ui-icon-sm" />
              </button>
            </div>

            <div className="results-split-layout">
              <div id="resultsTimeList" className="results-time-list">
                {slots.map((timeStr) => {
                  const slotKey = `${effectiveActiveDay}|${timeStr}`;
                  const sum = computeSlotSummary(room, slotKey, filterRoles, essentialOnly);
                  let level = 0;
                  if (sum.activeCount > 0) {
                    const ratio = sum.activeCount / total;
                    if (ratio >= 0.9) level = 5;
                    else if (ratio >= 0.7) level = 4;
                    else if (ratio >= 0.5) level = 3;
                    else if (ratio >= 0.25) level = 2;
                    else level = 1;
                  }
                  const selected = effectiveSelectedSlotKey === slotKey;
                  const dimmed = !sum.passesFilter;
                  const confirmed = isSlotConfirmed(room, effectiveActiveDay, timeStr);
                  const cls = [
                    "results-time-slot-btn",
                    `hm-${level}`,
                    selected ? "selected" : "",
                    dimmed ? "filter-dimmed" : "",
                    confirmed ? "confirmed-cell" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  const timeRange = formatTimeSlotRange(timeStr, room.intervalMinutes);

                  return (
                    <div key={slotKey} className="time-paint-row results-time-row">
                      <div className="time-label-cell">{timeRange}</div>
                      <button
                        type="button"
                        className={cls}
                        title={`${formatDateShort(effectiveActiveDay, room.scheduleMode)} ${timeRange} (${sum.activeCount}명)`}
                        onClick={() => onSelectSlot(slotKey)}
                      >
                        {sum.activeCount > 0 ? (
                          <span className="results-slot-count">
                            <Icon name="user" className="ui-icon-xs" />
                            <span>{sum.activeCount}명</span>
                            {essentialRoles.length > 0 && sum.essentialCovered && (
                              <span className="results-slot-badge">
                                <Icon name="star" className="ui-icon-xxs" />
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="results-slot-zero">0명</span>
                        )}
                        {confirmed && <span className="results-slot-confirmed-tag">확정</span>}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div id="slotDetailPanel" className="slot-detail-panel">
                {renderSlotDetail()}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

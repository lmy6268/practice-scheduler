import type { ConfirmedSchedule, Room, RosterStatusFilter, WorkspaceTab } from "../types";
import { Icon } from "../components/Icon";
import { ScheduleInputTab } from "./ScheduleInputTab";
import { ResultsTab } from "./ResultsTab";

interface WorkspaceViewProps {
  room: Room;
  activeTab: WorkspaceTab;
  onSwitchTab: (tab: WorkspaceTab) => void;
  togglingResponsesClosed: boolean;
  onToggleResponsesClosed: () => void;
  // Editor props
  availability: Record<string, string>;
  memos: Record<string, string>;
  editorActiveDay: string;
  editorCalendarYear: number | null;
  editorCalendarMonth: number | null;
  savingSchedule: boolean;
  onSelectEditorDay: (day: string) => void;
  onChangeEditorMonth: (year: number, month: number) => void;
  onSetSlotState: (slotKey: string, state: "available" | "none") => void;
  onChangeMemo: (day: string, value: string) => void;
  onSaveSchedule: () => void;
  // Results props
  essentialOnly: boolean;
  filterRoles: string[];
  rosterStatusFilter: RosterStatusFilter;
  rosterRoleFilter: string;
  resultsActiveDay: string;
  selectedSlotKey: string;
  resultsCalendarYear: number | null;
  resultsCalendarMonth: number | null;
  onToggleEssentialOnly: () => void;
  onToggleFilterRole: (role: string) => void;
  onClearFilters: () => void;
  onChangeRosterStatus: (status: RosterStatusFilter) => void;
  onChangeRosterRole: (role: string) => void;
  onSelectResultsDay: (day: string, bestSlotKey: string) => void;
  onCloseResultsDay: () => void;
  onSelectSlot: (slotKey: string) => void;
  onChangeResultsMonth: (year: number, month: number) => void;
  onSelectRecommendation: (slotKey: string, dateKey: string, year: number | null, month: number | null) => void;
  onCopyConfirmed: (item: ConfirmedSchedule) => void;
  onDeleteConfirmed: (cid: string) => void;
  onOpenConfirmModal: (dateKey: string, startTime: string) => void;
}

export function WorkspaceView(props: WorkspaceViewProps) {
  const isClosed = Boolean(props.room.responsesClosed);
  const effectiveTab: WorkspaceTab = isClosed ? "results" : props.activeTab;

  return (
    <section id="viewWorkspace" className="view-section">
      {!isClosed && (
        <div className="segmented-control workspace-mode-tabs" role="tablist">
          <button
            type="button"
            id="wsTabInputBtn"
            className={`segment-btn${effectiveTab === "input" ? " active" : ""}`}
            role="tab"
            aria-selected={effectiveTab === "input"}
            onClick={() => props.onSwitchTab("input")}
          >
            <Icon name="edit" className="ui-icon-sm" />
            <span>내 일정</span>
          </button>
          <button
            type="button"
            id="wsTabResultsBtn"
            className={`segment-btn${effectiveTab === "results" ? " active" : ""}`}
            role="tab"
            aria-selected={effectiveTab === "results"}
            onClick={() => props.onSwitchTab("results")}
          >
            <Icon name="bar-chart" className="ui-icon-sm" />
            <span>참여 현황</span>
          </button>
        </div>
      )}

      {effectiveTab === "input" ? (
        <ScheduleInputTab
          room={props.room}
          availability={props.availability}
          memos={props.memos}
          activeDay={props.editorActiveDay}
          calendarYear={props.editorCalendarYear}
          calendarMonth={props.editorCalendarMonth}
          saving={props.savingSchedule}
          togglingResponsesClosed={props.togglingResponsesClosed}
          onToggleResponsesClosed={props.onToggleResponsesClosed}
          onSelectDay={props.onSelectEditorDay}
          onChangeCalendarMonth={props.onChangeEditorMonth}
          onSetSlotState={props.onSetSlotState}
          onChangeMemo={props.onChangeMemo}
          onSave={props.onSaveSchedule}
        />
      ) : (
        <ResultsTab
          room={props.room}
          essentialOnly={props.essentialOnly}
          filterRoles={props.filterRoles}
          rosterStatusFilter={props.rosterStatusFilter}
          rosterRoleFilter={props.rosterRoleFilter}
          activeDay={props.resultsActiveDay}
          selectedSlotKey={props.selectedSlotKey}
          calendarYear={props.resultsCalendarYear}
          calendarMonth={props.resultsCalendarMonth}
          onToggleEssentialOnly={props.onToggleEssentialOnly}
          onToggleFilterRole={props.onToggleFilterRole}
          onClearFilters={props.onClearFilters}
          onChangeRosterStatus={props.onChangeRosterStatus}
          onChangeRosterRole={props.onChangeRosterRole}
          onSelectDay={props.onSelectResultsDay}
          onCloseDay={props.onCloseResultsDay}
          onSelectSlot={props.onSelectSlot}
          onChangeCalendarMonth={props.onChangeResultsMonth}
          onSelectRecommendation={props.onSelectRecommendation}
          onCopyConfirmed={props.onCopyConfirmed}
          onDeleteConfirmed={props.onDeleteConfirmed}
          onOpenConfirmModal={props.onOpenConfirmModal}
          togglingResponsesClosed={props.togglingResponsesClosed}
          onToggleResponsesClosed={props.onToggleResponsesClosed}
        />
      )}
    </section>
  );
}

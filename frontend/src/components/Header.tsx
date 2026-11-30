import type { AuthState, Room, ViewName } from "../types";
import { formatDeadlineDday } from "../utils/schedule";
import { BrandLogoSvg, Icon } from "./Icon";

interface HeaderProps {
  view: ViewName;
  auth: AuthState;
  currentRoom: Room | null;
  hasParticipant: boolean;
  leavingRoom: boolean;
  onGoHome: () => void;
  onBack: () => void;
  onEditName: () => void;
  onLogout: () => void;
  onOpenPersonalSettings: () => void;
  onCopyInvite: () => void;
  onOpenHostSettings: () => void;
  onLeaveRoom: () => void;
}

export function Header({
  view,
  auth,
  currentRoom,
  hasParticipant,
  leavingRoom,
  onGoHome,
  onBack,
  onEditName,
  onLogout,
  onOpenPersonalSettings,
  onCopyInvite,
  onOpenHostSettings,
  onLeaveRoom,
}: HeaderProps) {
  const isWorkspace = view === "workspace" && Boolean(currentRoom);
  const teamName = String((currentRoom && currentRoom.teamName) || "").trim();
  const ddayInfo = currentRoom ? formatDeadlineDday(currentRoom.deadlineDate) : null;
  const isClosed = Boolean(currentRoom && currentRoom.responsesClosed);
  const hasBadges = Boolean(teamName || ddayInfo || isClosed);

  const user = auth.user;
  const displayName = user ? String(user.name || user.nickname || "").trim() : "";

  return (
    <header className="app-header">
      <div id="headerInner" className={`header-inner${isWorkspace ? " workspace-mode" : ""}`}>
        <div className="header-left">
          {isWorkspace ? (
            <button
              type="button"
              id="headerBackBtn"
              className="ws-icon-btn"
              title="이전 화면"
              aria-label="이전 화면으로 돌아가기"
              onClick={onBack}
            >
              <Icon name="chevron-left" className="ui-icon-sm" />
            </button>
          ) : (
            <button
              type="button"
              id="brandHomeBtn"
              className="brand-btn"
              aria-label="홈으로 이동"
              onClick={onGoHome}
            >
              <span className="brand-icon" aria-hidden="true">
                <BrandLogoSvg gradientId="brandIconBg" />
              </span>
              <span className="brand-text">
                <strong>언제보자고?</strong>
              </span>
            </button>
          )}
        </div>

        {isWorkspace && currentRoom && (
          <div id="headerWorkspaceTitle" className="header-workspace-title">
            <h2 id="wsRoomTitle">{currentRoom.title}</h2>
            {hasBadges && (
              <div className="workspace-badges">
                {teamName && (
                  <span id="wsTeamBadge" className="team-pill team-combined">
                    <Icon name="users" className="ui-icon-xs" />
                    <span>{teamName}</span>
                  </span>
                )}
                {ddayInfo && (
                  <span
                    id="wsDdayBadge"
                    className={`dday-badge${ddayInfo.isPast ? " past" : ""}`}
                  >
                    <Icon name="flag" className="ui-icon-xs" />
                    <span>{ddayInfo.fullLabel}</span>
                  </span>
                )}
                {isClosed && (
                  <span id="wsClosedBadge" className="closed-badge">
                    <Icon name="lock" className="ui-icon-xs" />
                    <span>응답 마감</span>
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        <div className="header-right">
          {auth.authenticated && user && (
            <div id="headerUserBox" className="header-user-box">
              <button
                type="button"
                id="editMyNameBtn"
                className="header-user-profile-btn"
                title="내 이름 변경"
                aria-label="내 이름 변경"
                onClick={onEditName}
              >
                <span id="headerUserAvatar" className="user-avatar" aria-hidden="true">
                  {user.profileImage ? (
                    <img src={user.profileImage} alt="" />
                  ) : (
                    (displayName || "나").charAt(0)
                  )}
                </span>
                <span id="headerUserName" className="header-user-name">
                  {displayName || "이름 설정"}
                </span>
              </button>
              <button
                type="button"
                id="logoutBtn"
                className="ws-icon-btn"
                title="로그아웃"
                aria-label="로그아웃"
                onClick={onLogout}
              >
                <Icon name="log-out" className="ui-icon-sm" />
              </button>
            </div>
          )}

          {isWorkspace && currentRoom && (
            <div id="headerWorkspaceActions" className="header-actions">
              {hasParticipant && (
                <button
                  type="button"
                  id="openPersonalSettingsBtn"
                  className="ws-icon-btn"
                  title="개인 설정"
                  aria-label="개인 설정"
                  onClick={onOpenPersonalSettings}
                >
                  <Icon name="user" className="ui-icon-sm" />
                </button>
              )}
              <button
                type="button"
                id="copyInviteBtn"
                className="ws-icon-btn"
                title="링크 공유"
                aria-label="링크 공유"
                onClick={onCopyInvite}
              >
                <Icon name="share" className="ui-icon-sm" />
              </button>
              {currentRoom.isHost ? (
                <button
                  type="button"
                  id="openHostSettingsBtn"
                  className="ws-icon-btn"
                  title="방 설정"
                  aria-label="방 설정"
                  onClick={onOpenHostSettings}
                >
                  <Icon name="settings" className="ui-icon-sm" />
                </button>
              ) : (
                <button
                  type="button"
                  id="leaveRoomBtn"
                  className="ws-icon-btn"
                  title="방 나가기"
                  aria-label="방 나가기"
                  disabled={leavingRoom}
                  onClick={onLeaveRoom}
                >
                  <Icon name="log-out" className="ui-icon-sm" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

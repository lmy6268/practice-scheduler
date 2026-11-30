import { Icon } from "./Icon";

interface InviteModalProps {
  previewText: string;
  onCopy: () => void;
  onEnterRoom: () => void;
}

export function InviteModal({ previewText, onCopy, onEnterRoom }: InviteModalProps) {
  return (
    <div id="inviteModal" className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <h3>
          <Icon name="check-circle" />
          <span>연습방이 개설되었습니다</span>
        </h3>
        <p className="muted-text">
          아래 초대 문구를 카톡 단톡방에 복사해서 팀원들을 초대해 보세요.
        </p>
        <pre id="inviteModalPreview" className="invite-preview-box">
          {previewText}
        </pre>
        <div className="modal-actions">
          <button
            type="button"
            id="inviteModalCopyBtn"
            className="btn btn-secondary"
            onClick={onCopy}
          >
            <Icon name="copy" className="ui-icon-sm" />
            <span>카톡 초대장 복사</span>
          </button>
          <button
            type="button"
            id="inviteModalEnterBtn"
            className="btn btn-primary"
            onClick={onEnterRoom}
          >
            <span>방으로 입장하기</span>
            <Icon name="arrow-right" className="ui-icon-sm" />
          </button>
        </div>
      </div>
    </div>
  );
}

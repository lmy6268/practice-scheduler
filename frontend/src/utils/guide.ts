import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";

const STORAGE_PREFIX = "workspace-guide-done:";

function storageKey(userId: string) {
  return `${STORAGE_PREFIX}${userId}`;
}

export function hasSeenGuide(userId: string): boolean {
  try {
    return localStorage.getItem(storageKey(userId)) === "1";
  } catch {
    return true; // 저장소를 쓸 수 없으면 반복 노출 방지
  }
}

function markGuideSeen(userId: string) {
  try {
    localStorage.setItem(storageKey(userId), "1");
  } catch {
    // ignore
  }
}

/**
 * 방에 처음 들어갔을 때(내 일정 탭) 보여주는 사용 가이드.
 * 건너뛰기/완료/닫기 시 이후 다시 표시되지 않습니다.
 * 화면에 없는 요소의 단계는 자동으로 제외됩니다.
 * 가이드를 시작했다면 true를 반환합니다.
 */
// 헤더/탭처럼 화면 위쪽에 있는 요소를 가리킬 때는 먼저 맨 위로 스크롤
const scrollToTop = () => {
  window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
};

export function startWorkspaceGuide(userId: string): boolean {
  const candidates: DriveStep[] = [
    {
      popover: {
        title: "연습방에 오신 걸 환영해요! 👋",
        description:
          "팀원들과 연습 가능한 시간을 맞추는 방법을 간단히 안내해 드릴게요.",
      },
    },
    {
      element: "#step1CalendarMount",
      popover: {
        title: "1. 날짜 선택",
        description:
          "참여 가능한 날짜를 눌러 선택하세요. 날짜를 누르면 아래에서 그날의 시간을 고를 수 있어요.",
        side: "bottom",
      },
    },
    {
      element: "#dayMemoInput",
      popover: {
        title: "2. 메모 (선택)",
        description:
          "‘저녁 7시 30분부터 합류 가능’처럼 팀원에게 전하고 싶은 내용을 적어둘 수 있어요.",
        side: "top",
      },
    },
    {
      element: "#timePaintList",
      popover: {
        title: "3. 가능한 시간 선택",
        description:
          "‘터치하여 선택’ 칸을 누르거나 드래그하면 ‘가능’으로 바뀌어요. 다시 누르면 취소돼요.",
        side: "top",
      },
    },
    {
      element: "#saveAvailabilityBtn",
      popover: {
        title: "4. 저장하기",
        description:
          "다 골랐다면 꼭 저장을 눌러 주세요! 저장해야 팀원들과 함께 볼 수 있어요.",
        side: "top",
      },
    },
    {
      element: "#wsTabResultsBtn",
      scrollIntoView: false,
      onHighlightStarted: scrollToTop,
      popover: {
        title: "참여 현황",
        description:
          "여기서 팀원들의 응답을 모아 모두가 가능한 시간을 확인할 수 있어요.",
        side: "bottom",
      },
    },
    {
      element: "#copyInviteBtn",
      scrollIntoView: false,
      onHighlightStarted: scrollToTop,
      popover: {
        title: "초대 링크 공유",
        description: "팀원이 아직 입장하지 않았다면 이 버튼으로 초대 문구를 보내 보세요.",
        side: "bottom",
        align: "end",
      },
    },
  ];

  const steps = candidates.filter(
    (s) => !s.element || document.querySelector(s.element as string)
  );
  if (steps.length < 2) return false;

  const d = driver({
    showProgress: true,
    allowClose: true,
    nextBtnText: "다음",
    prevBtnText: "이전",
    doneBtnText: "완료",
    closeBtnLabel: "닫기",
    progressText: "{{current}} / {{total}}",
    popoverClass: "guide-popover",
    onPopoverRender: (popover) => {
      const skip = document.createElement("button");
      skip.type = "button";
      skip.className = "guide-skip-btn";
      skip.textContent = "건너뛰기";
      skip.addEventListener("click", () => d.destroy());
      popover.footerButtons.prepend(skip);
    },
    onDestroyed: () => markGuideSeen(userId),
    steps,
  });
  d.drive();
  return true;
}

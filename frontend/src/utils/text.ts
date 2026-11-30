/**
 * 안내 문구의 문장 끝(. ! ?) 뒤 공백을 줄바꿈으로 바꿔
 * 한 문장씩 줄이 나뉘어 보이도록 한다.
 * (화면에서는 white-space: pre-line 과 함께 사용)
 */
export function formatGuideText(text: string): string {
  return String(text ?? "")
    .replace(/([.!?])[ \t]+(?=\S)/g, "$1\n")
    .trim();
}

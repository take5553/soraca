// アカウントを削除する前に、知らせてから待つ日数（docs/guarantees.md の P2-1）。
// 管理画面の API（消せる条件）と画面（削除できる日の表示）で使う
export const NOTICE_DAYS = 7;
export const NOTICE_MS = NOTICE_DAYS * 24 * 60 * 60 * 1000;

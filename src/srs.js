// 間隔反復（SM-2 を簡略化したもの）のスケジューリング。
// 純粋関数のみ。DOM や localStorage には触らない。

export const GRADES = ["again", "hard", "good", "easy"];

export function newSrs() {
  return { reps: 0, lapses: 0, interval: 0, ease: 2.5, due: 0 };
}

function startOfDay(t) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// t の日の 0:00 から n 日後（ローカル時刻・夏時間でもずれない）
export function addDays(t, n) {
  const d = new Date(startOfDay(t));
  d.setDate(d.getDate() + n);
  return d.getTime();
}

// 評価ごとの次回までの日数（0 = このセッション中にもう一度）
export function nextInterval(srs, grade) {
  const { reps, interval, ease } = srs;
  switch (grade) {
    case "again":
      return 0;
    case "hard":
      return reps === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
    case "good":
      if (reps === 0) return 1;
      if (reps === 1) return 3;
      return Math.max(interval + 1, Math.round(interval * ease));
    case "easy":
      return reps === 0
        ? 4
        : Math.max(interval + 2, Math.round(interval * ease * 1.3));
    default:
      throw new Error(`unknown grade: ${grade}`);
  }
}

export function review(srs, grade, now = Date.now()) {
  const interval = nextInterval(srs, grade);
  const delta = { again: -0.2, hard: -0.15, good: 0, easy: 0.15 }[grade];
  const ease = Math.max(1.3, Math.round((srs.ease + delta) * 100) / 100);
  const forgot = grade === "again";
  return {
    reps: forgot ? 0 : srs.reps + 1,
    lapses: srs.lapses + (forgot && srs.reps > 0 ? 1 : 0),
    interval,
    ease,
    due: forgot ? now : addDays(now, interval),
    lastReviewed: now,
  };
}

export function isDue(srs, now = Date.now()) {
  return srs.due <= now;
}

export function isNew(srs) {
  return srs.reps === 0 && !srs.lastReviewed;
}

export function formatInterval(days) {
  if (days <= 0) return "今すぐ";
  if (days < 30) return `${days}日`;
  if (days < 365) return `${Math.round(days / 30)}ヶ月`;
  return `${(days / 365).toFixed(1)}年`;
}

// 2 けたにそろえる（月・日・時・分）
export const pad2 = (value: number) => String(value).padStart(2, "0");

// 曜日の名前（Date の getDay() の順）
export const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"] as const;

const DAY_MS = 86_400_000;

// この PC の日付を YYYY-MM-DD の文字にする（タスクの期限・テンプレートの {{日付}}・時報など、日付だけを扱う所で使う）
export function dateText(date: Date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

// YYYY-MM-DD をこの PC の日付（その日の 0 時）にする
export function parseDate(text: string) {
  const [y, m, d] = text.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// YYYY-MM-DD の days 日後（前なら負の数）
export function shiftDate(text: string, days: number) {
  const date = parseDate(text);
  date.setDate(date.getDate() + days);
  return dateText(date);
}

// from から to まで何日か（YYYY-MM-DD。to が前なら負の数）
export function daysBetween(from: string, to: string) {
  return Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / DAY_MS);
}

// 今日（この PC の日付。YYYY-MM-DD）
export function today() {
  return dateText(new Date());
}

// 今日から days 日後（YYYY-MM-DD）
export function dateAfter(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return dateText(date);
}

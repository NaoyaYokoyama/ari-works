// 三点見積もり（FN0602-BR16）。楽観・最頻・悲観の日数から、期待値（PERT: (楽観＋4×最頻＋悲観)÷6）と幅を出す。
// 親は子の合計（期待値の合計と、楽観の合計〜悲観の合計）。DOM に頼らないので node でも試せる

export type Estimate = [number, number, number];

export type EstimateSum = {
  // 期待値（日）
  expected: number;
  // 幅（楽観〜悲観の日数）
  low: number;
  high: number;
  // 見積もりを入れたタスクの数
  count: number;
};

export const ESTIMATE_MAX = 9999;

export function expectedOf([o, m, p]: Estimate) {
  return (o + 4 * m + p) / 6;
}

export function sumEstimates(list: (Estimate | null | undefined)[]): EstimateSum {
  const sum: EstimateSum = { expected: 0, low: 0, high: 0, count: 0 };
  for (const estimate of list) {
    if (estimate) {
      sum.expected += expectedOf(estimate);
      sum.low += estimate[0];
      sum.high += estimate[2];
      sum.count += 1;
    }
  }
  return sum;
}

export function addSums(a: EstimateSum, b: EstimateSum): EstimateSum {
  return {
    expected: a.expected + b.expected,
    low: a.low + b.low,
    high: a.high + b.high,
    count: a.count + b.count,
  };
}

// 日数の表示（小数 1 けたまで。2.0 は 2）
export function daysText(days: number) {
  return String(Math.round(days * 10) / 10);
}

// 「期待 3.2 日（2〜6 日）」
export function estimateText(sum: Pick<EstimateSum, "expected" | "low" | "high">) {
  return `期待 ${daysText(sum.expected)} 日（${daysText(sum.low)}〜${daysText(sum.high)} 日）`;
}

// 入力欄の 3 つの文字から見積もりを作る。すべて空なら []（消す）。正しくなければ error
export function parseEstimate(texts: [string, string, string]): { value: Estimate | []; error: string } {
  const trimmed = texts.map((text) => text.trim());
  if (trimmed.every((text) => text === "")) {
    return { value: [], error: "" };
  }
  if (trimmed.some((text) => text === "")) {
    return { value: [], error: "楽観・最頻・悲観の 3 つとも入れてください" };
  }
  const numbers = trimmed.map(Number);
  if (numbers.some((days) => !Number.isFinite(days) || days < 0 || days > ESTIMATE_MAX)) {
    return { value: [], error: `日数は 0〜${ESTIMATE_MAX} で入れてください` };
  }
  const [o, m, p] = numbers;
  if (!(o <= m && m <= p)) {
    return { value: [], error: "楽観 ≦ 最頻 ≦ 悲観 になるように入れてください" };
  }
  return { value: [o, m, p], error: "" };
}

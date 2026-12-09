import { findTable, isBlankRow, type Parsed, table } from "@/pages/tool/markdownTable";

// リスク管理表（FN1011）。リスクごとに起こりやすさ・影響（各 3 段階）・対策・担当・状態を持ち、
// 起こりやすさ×影響で重さ（1〜9）を出して重い順に並べる。DOM に頼らないので node でも試せる

export type Grade = 1 | 2 | 3;
export type RiskStatus = "open" | "doing" | "closed" | "occurred";

export type Risk = {
  id: string;
  content: string;
  likelihood: Grade;
  impact: Grade;
  response: string;
  owner: string;
  status: RiskStatus;
};

export const GRADES: { value: Grade; label: string }[] = [
  { value: 1, label: "低" },
  { value: 2, label: "中" },
  { value: 3, label: "高" },
];

export const RISK_STATUSES: { value: RiskStatus; label: string }[] = [
  { value: "open", label: "未対応" },
  { value: "doing", label: "対応中" },
  { value: "closed", label: "済み" },
  { value: "occurred", label: "起きた" },
];

export function gradeLabel(grade: Grade) {
  return GRADES.find((item) => item.value === grade)?.label ?? "";
}

export function statusLabel(status: RiskStatus) {
  return RISK_STATUSES.find((item) => item.value === status)?.label ?? "";
}

export function scoreOf(risk: Pick<Risk, "likelihood" | "impact">) {
  return risk.likelihood * risk.impact;
}

// 重さの段階。6 以上は重い、3〜4 は中くらい
export function severityOf(score: number): "high" | "medium" | "low" {
  return score >= 6 ? "high" : score >= 3 ? "medium" : "low";
}

// 重さの色（画面）
export const SEVERITY_COLORS = {
  high: "bg-destructive/15 text-destructive border-destructive/40",
  medium: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40",
  low: "bg-muted text-muted-foreground border-border",
} as const;

export const SEVERITY_LABEL = { high: "重い", medium: "中くらい", low: "軽い" } as const;

export function newRisk(id: string): Risk {
  return { id, content: "", likelihood: 2, impact: 2, response: "", owner: "", status: "open" };
}

// 重い順（同じ重さなら影響の大きい順、それも同じなら今の並び）
export function byWeight(risks: Risk[]) {
  return risks
    .map((risk, index) => ({ risk, index }))
    .sort(
      (a, b) => scoreOf(b.risk) - scoreOf(a.risk) || b.risk.impact - a.risk.impact || a.index - b.index,
    )
    .map(({ risk }) => risk);
}

export function riskMarkdown(risks: Risk[], date: string) {
  const list = byWeight(risks.filter((risk) => risk.content.trim()));
  return [
    `- 作った日: ${date}`,
    "- 重さ = 起こりやすさ × 影響（高 3・中 2・低 1）。6 以上は重い",
    "",
    table(
      ["重さ", "リスク", "起こりやすさ", "影響", "対策", "担当", "状態"],
      list.map((risk) => {
        const score = scoreOf(risk);
        const label = `${score}（${SEVERITY_LABEL[severityOf(score)]}）`;
        return [
          severityOf(score) === "high" ? `**${label}**` : label,
          risk.content,
          gradeLabel(risk.likelihood),
          gradeLabel(risk.impact),
          risk.response,
          risk.owner,
          statusLabel(risk.status),
        ];
      }),
    ),
    "",
  ].join("\n");
}

// 残した Markdown（riskMarkdown）を読み込み直す。リスクの表が無ければ null
// 残した表を読み込む。重さ・起こりやすさ・影響・状態が読めない行は数えて知らせる（起こりやすさ・影響は「中」、状態は「未対応」にする）
export function parseRisks(markdown: string, newId: () => string): Parsed<Risk[]> | null {
  const rows = findTable(markdown, ["リスク", "起こりやすさ", "影響"]);
  if (!rows) {
    return null;
  }
  const grade = (label: string | undefined) => GRADES.find((item) => item.label === label)?.value;
  let skipped = 0;
  const value: Risk[] = [];
  for (const row of rows) {
    const { cells } = row;
    if (!cells["リスク"]) {
      skipped += isBlankRow(row) ? 0 : 1;
      continue;
    }
    const likelihood = grade(cells["起こりやすさ"]);
    const impact = grade(cells["影響"]);
    const status = cells["状態"] ? RISK_STATUSES.find((item) => item.label === cells["状態"])?.value : "open";
    if (!likelihood || !impact || !status || row.extra) {
      skipped += 1;
    }
    value.push({
      id: newId(),
      content: cells["リスク"],
      likelihood: likelihood ?? 2,
      impact: impact ?? 2,
      response: cells["対策"] ?? "",
      owner: cells["担当"] ?? "",
      status: status ?? "open",
    });
  }
  return { value, skipped };
}

export function isRisks(value: unknown): value is Risk[] {
  return (
    Array.isArray(value) &&
    value.every((item) => {
      if (typeof item !== "object" || item === null) {
        return false;
      }
      const risk = item as Record<string, unknown>;
      return (
        ["id", "content", "response", "owner"].every((key) => typeof risk[key] === "string") &&
        [1, 2, 3].includes(risk.likelihood as number) &&
        [1, 2, 3].includes(risk.impact as number) &&
        RISK_STATUSES.some((status) => status.value === risk.status)
      );
    })
  );
}

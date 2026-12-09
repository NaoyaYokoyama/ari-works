import { findTable, isBlankRow, type Parsed, table } from "@/pages/tool/markdownTable";

// 意思決定の表（FN1014）。選択肢（列）と評価軸（行）の表に、軸ごとの重み（1〜5）と点（1〜5）を入れ、
// 重み × 点の合計で比べる。選んだものと理由を書いて Wiki・Note に残す。DOM に頼らないので node でも試せる

// memo: 選択肢ごとのメモ（良い点・気になる点・あきらめたことなど。前の版の下書きには無い）
export type DecisionOption = { id: string; name: string; memo?: string };
export type Criterion = {
  id: string;
  name: string;
  // 測り方（例: 月額の合計で比べる。任意。前の版の下書きには無い）
  note?: string;
  weight: number;
  // 選択肢の id → 点（1〜5。まだ付けていなければ無い）
  scores: Record<string, number>;
};
export type Decision = {
  question: string;
  options: DecisionOption[];
  criteria: Criterion[];
  // 選んだ選択肢の id（まだなら空）
  chosen: string;
};

export const POINTS = [1, 2, 3, 4, 5] as const;
export const OPTIONS_MAX = 6;
export const CRITERIA_MAX = 12;

export function newDecision(newId: () => string): Decision {
  return {
    question: "",
    options: [
      { id: newId(), name: "" },
      { id: newId(), name: "" },
    ],
    criteria: [{ id: newId(), name: "", weight: 3, scores: {} }],
    chosen: "",
  };
}

// 選択肢ごとの合計（重み × 点）
export function totalOf(decision: Pick<Decision, "criteria">, optionId: string) {
  return decision.criteria.reduce((sum, criterion) => sum + criterion.weight * (criterion.scores[optionId] ?? 0), 0);
}

// 合計がいちばん大きい選択肢の id（同点なら全部。点が 1 つも無ければ空）
export function bestOf(decision: Pick<Decision, "criteria" | "options">) {
  const totals = decision.options.map((option) => ({ id: option.id, total: totalOf(decision, option.id) }));
  const max = Math.max(0, ...totals.map((item) => item.total));
  return max === 0 ? [] : totals.filter((item) => item.total === max).map((item) => item.id);
}

// 書いた選択肢・評価軸だけ
export const namedOptions = (decision: Decision) => decision.options.filter((option) => option.name.trim());
export const namedCriteria = (decision: Decision) => decision.criteria.filter((criterion) => criterion.name.trim());

const QUESTION = "- 決めること: ";
const TOTAL = "合計";
const NOTE = "測り方";
const MEMOS = "選択肢のメモ";

export function decisionMarkdown(decision: Decision, date: string) {
  const options = namedOptions(decision);
  const criteria = namedCriteria(decision);
  const best = bestOf({ options, criteria });
  const chosen = options.find((option) => option.id === decision.chosen);
  const mark = (id: string, text: string) => (best.includes(id) ? `**${text}**` : text);
  // 測り方は書いたときだけ列にする
  const notes = criteria.some((criterion) => criterion.note?.trim());
  const memos = options.filter((option) => option.memo?.trim());
  return [
    `- 作った日: ${date}`,
    `${QUESTION}${decision.question.trim()}`,
    "- 点は 1〜5（5 がいちばん良い）。重みは 1〜5（5 がいちばん大事）。合計 = 重み × 点 の和",
    "",
    "## 比べる表",
    "",
    table(
      ["評価軸", "重み", ...(notes ? [NOTE] : []), ...options.map((option) => option.name)],
      [
        ...criteria.map((criterion) => [
          criterion.name,
          String(criterion.weight),
          ...(notes ? [criterion.note?.trim() ?? ""] : []),
          ...options.map((option) => String(criterion.scores[option.id] ?? "")),
        ]),
        [
          `**${TOTAL}**`,
          "",
          ...(notes ? [""] : []),
          ...options.map((option) => mark(option.id, String(totalOf({ criteria }, option.id)))),
        ],
      ],
    ),
    "",
    ...(memos.length
      ? [`## ${MEMOS}`, "", ...memos.flatMap((option) => [`### ${option.name}`, "", option.memo?.trim() ?? "", ""])]
      : []),
    "## 選んだもの",
    "",
    chosen?.name ?? "",
    "",
  ].join("\n");
}

// 見出し（## name）の下の文（次の ## 見出しまで）
function section(markdown: string, name: string) {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `## ${name}`);
  if (start === -1) {
    return "";
  }
  // 中の ### （選択肢のメモ）は含める
  const end = lines.findIndex((line, index) => index > start && /^#{1,2}\s/.test(line.trim()));
  return lines
    .slice(start + 1, end === -1 ? undefined : end)
    .join("\n")
    .trim();
}

// 「### name」の下の文（次の ### まで）
function subsection(text: string, name: string) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `### ${name}`);
  if (start === -1) {
    return "";
  }
  const end = lines.findIndex((line, index) => index > start && /^###\s/.test(line.trim()));
  return lines
    .slice(start + 1, end === -1 ? undefined : end)
    .join("\n")
    .trim();
}

// 1〜5 の数（読めなければ null）
function pointOf(text: string | undefined) {
  const value = Number((text ?? "").trim());
  return Number.isInteger(value) && value >= 1 && value <= 5 ? value : null;
}

// 残した Markdown（decisionMarkdown）を読み込み直す。比べる表が無ければ null。
// 重み・点が 1〜5 で読めない行は数えて知らせる（重みは 3、点は付けていないことにする）
export function parseDecision(markdown: string, newId: () => string): Parsed<Decision> | null {
  const rows = findTable(markdown, ["評価軸", "重み"]);
  if (!rows) {
    return null;
  }
  const header = Object.keys(rows[0]?.cells ?? {});
  // 表に行が無いと列の名前が取れないので、見出しの行から取り直す
  const headerLine = markdown.split(/\r?\n/).find((line) => line.includes("評価軸") && line.includes("重み")) ?? "";
  const names = header.length
    ? header
    : headerLine
        .split("|")
        .map((text) => text.trim())
        .filter(Boolean);
  const memoText = section(markdown, MEMOS);
  const options = names
    .filter((name) => name !== "評価軸" && name !== "重み" && name !== NOTE)
    .map((name) => ({ id: newId(), name, memo: subsection(memoText, name) }));
  let skipped = 0;
  const criteria: Criterion[] = [];
  for (const row of rows) {
    const { cells } = row;
    if (cells["評価軸"] === TOTAL) {
      continue;
    }
    if (!cells["評価軸"]) {
      skipped += isBlankRow(row) ? 0 : 1;
      continue;
    }
    const weight = pointOf(cells["重み"]);
    const scores: Record<string, number> = {};
    let bad = weight === null || row.extra;
    for (const option of options) {
      const text = cells[option.name];
      const point = pointOf(text);
      if (point !== null) {
        scores[option.id] = point;
      } else if (text) {
        bad = true;
      }
    }
    skipped += bad ? 1 : 0;
    criteria.push({ id: newId(), name: cells["評価軸"], note: cells[NOTE] ?? "", weight: weight ?? 3, scores });
  }
  const question = markdown
    .split(/\r?\n/)
    .find((line) => line.trim().startsWith(QUESTION.trim()))
    ?.trim()
    .slice(QUESTION.trim().length)
    .trim();
  const chosenName = section(markdown, "選んだもの").split(/\r?\n/)[0]?.trim() ?? "";
  const chosen = options.find((option) => option.name === chosenName);
  if (chosenName && !chosen) {
    skipped += 1;
  }
  // 前の版の「選んだ理由」は、選んだもののメモに移す（選んだものが無ければ捨てずに 1 つ目へ）
  const reason = section(markdown, "選んだ理由");
  const target = chosen ?? options[0];
  if (reason && target) {
    target.memo = [target.memo, reason].filter(Boolean).join("\n\n");
  }
  return {
    value: { question: question ?? "", options, criteria, chosen: chosen?.id ?? "" },
    skipped,
  };
}

// この PC に残した下書きを確かめる（形が違うものは捨てる）
export function isDecision(value: unknown): value is Decision {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const decision = value as Record<string, unknown>;
  const isText = (item: unknown, key: string) => typeof (item as Record<string, unknown>)[key] === "string";
  return (
    ["question", "chosen"].every((key) => isText(decision, key)) &&
    Array.isArray(decision.options) &&
    decision.options.every((option: unknown) => typeof option === "object" && option !== null && isText(option, "id") && isText(option, "name")) &&
    Array.isArray(decision.criteria) &&
    decision.criteria.every(
      (criterion: unknown) =>
        typeof criterion === "object" &&
        criterion !== null &&
        isText(criterion, "id") &&
        isText(criterion, "name") &&
        typeof (criterion as Record<string, unknown>).weight === "number" &&
        typeof (criterion as Record<string, unknown>).scores === "object" &&
        (criterion as Record<string, unknown>).scores !== null,
    )
  );
}

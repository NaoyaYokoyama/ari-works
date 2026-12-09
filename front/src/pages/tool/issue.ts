import { findTable, isBlankRow, type Parsed, table } from "@/pages/tool/markdownTable";

// 課題管理表（FN1013）。決まっていないこと・困っていることを、担当と期限つきで解決まで追う。
// 期限切れを目立たせ、まだ解決していないものを上に並べる。Wiki のテンプレート「課題管理表」と同じ表の形。
// DOM に頼らないので node でも試せる

export type IssuePriority = "high" | "medium" | "low";
export type IssueStatus = "open" | "doing" | "onHold" | "solved";

export type Issue = {
  id: string;
  // 表の No（足した順の番号。並べ替えても変えない）
  no: number;
  content: string;
  // 起票日・期限（YYYY-MM-DD。無ければ空）
  raisedOn: string;
  raisedBy: string;
  owner: string;
  due: string;
  priority: IssuePriority;
  status: IssueStatus;
  result: string;
};

export const ISSUE_PRIORITIES: { value: IssuePriority; label: string }[] = [
  { value: "high", label: "高" },
  { value: "medium", label: "中" },
  { value: "low", label: "低" },
];

export const ISSUE_STATUSES: { value: IssueStatus; label: string }[] = [
  { value: "open", label: "未対応" },
  { value: "doing", label: "対応中" },
  { value: "onHold", label: "保留" },
  { value: "solved", label: "解決" },
];

const priorityLabel = (priority: IssuePriority) => ISSUE_PRIORITIES.find((item) => item.value === priority)?.label ?? "";
const statusLabel = (status: IssueStatus) => ISSUE_STATUSES.find((item) => item.value === status)?.label ?? "";

// まだ動いている（未対応・対応中）
export const isActive = (issue: Pick<Issue, "status">) => issue.status === "open" || issue.status === "doing";

// 期限切れ（まだ動いていて、期限が今日より前）
export function isOverdue(issue: Pick<Issue, "status" | "due">, today: string) {
  return isActive(issue) && !!issue.due && issue.due < today;
}

// raisedBy は起票した人（はじめはログインしている人の名前）
export function newIssue(id: string, no: number, today: string, raisedBy = ""): Issue {
  return {
    id,
    no,
    content: "",
    raisedOn: today,
    raisedBy,
    owner: "",
    due: "",
    priority: "medium",
    status: "open",
    result: "",
  };
}

// 表示する No（3 桁にそろえる。1000 からはそのまま）
export const formatNo = (no: number) => String(no).padStart(3, "0");

export const nextNo = (issues: Issue[]) => Math.max(0, ...issues.map((issue) => issue.no)) + 1;

const STATUS_ORDER: Record<IssueStatus, number> = { open: 0, doing: 0, onHold: 1, solved: 2 };
const PRIORITY_ORDER: Record<IssuePriority, number> = { high: 0, medium: 1, low: 2 };

// 未解決を上に。動いているものは期限の近い順（期限の無いものは後）→ 優先度 → No
export function ordered(issues: Issue[]) {
  return [...issues].sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      (a.due || "9999").localeCompare(b.due || "9999") ||
      PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
      a.no - b.no,
  );
}

// 対応・結果は長く・複数行になるので表に入れず、表の下の「## 対応・結果」に課題ごとの見出し（### No 1 課題）で書く
const HEADER = ["No", "課題", "起票日", "起票した人", "担当", "期限", "優先度", "状態"];
const RESULTS = "## 対応・結果";
export const RESULT_MAX = 5000;
const OVERDUE = "（期限切れ）";

export function issueMarkdown(issues: Issue[], date: string) {
  const list = ordered(issues.filter((issue) => issue.content.trim()));
  return [
    `- 作った日: ${date}`,
    `- 状態の書き方: ${ISSUE_STATUSES.map((item) => item.label).join("・")}`,
    `- 優先度の書き方: ${ISSUE_PRIORITIES.map((item) => item.label).join("・")}`,
    "",
    "## 課題",
    "",
    table(
      HEADER,
      list.map((issue) => [
        formatNo(issue.no),
        issue.content,
        issue.raisedOn,
        issue.raisedBy,
        issue.owner,
        isOverdue(issue, date) ? `**${issue.due}${OVERDUE}**` : issue.due,
        priorityLabel(issue.priority),
        statusLabel(issue.status),
      ]),
    ),
    "",
    ...resultSection(list),
  ].join("\n");
}

function resultSection(list: Issue[]) {
  const written = list.filter((issue) => issue.result.trim());
  if (written.length === 0) {
    return [];
  }
  return [
    RESULTS,
    "",
    // 見出しは 1 行なので、課題の改行は空白にする
    ...written.flatMap((issue) => [`### No ${formatNo(issue.no)} ${issue.content.replace(/\s+/g, " ").trim()}`, "", issue.result.trim(), ""]),
  ];
}

// 「## 対応・結果」の下の「### No 1 …」ごとの文（No → 文）
function readResults(markdown: string) {
  const results = new Map<number, string>();
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === RESULTS);
  if (start === -1) {
    return results;
  }
  let no: number | null = null;
  let body: string[] = [];
  const flush = () => {
    if (no !== null) {
      results.set(no, body.join("\n").trim());
    }
  };
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,2}\s/.test(line.trim())) {
      break;
    }
    const heading = /^###\s+No\s*(\d+)/.exec(line.trim());
    if (heading) {
      flush();
      no = Number(heading[1]);
      body = [];
    } else if (no !== null) {
      body.push(line);
    }
  }
  flush();
  return results;
}

// 日付の欄を YYYY-MM-DD にする（2026/12/1 なども読む）。空は ""、読めなければ null
function dateOf(text: string | undefined): string | null {
  const value = (text ?? "").replace(OVERDUE, "").trim();
  if (!value) {
    return "";
  }
  const match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(value);
  if (!match) {
    return null;
  }
  return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
}

// 残した表（issueMarkdown・Wiki のテンプレート「課題管理表」）を読み込む。
// 日付・優先度・状態が読めない行は数えて知らせる（日付は空、優先度は「中」、状態は「未対応」にする）
export function parseIssues(markdown: string, newId: () => string): Parsed<Issue[]> | null {
  const rows = findTable(markdown, ["課題", "期限", "状態"]);
  if (!rows) {
    return null;
  }
  let skipped = 0;
  const value: Issue[] = [];
  const results = readResults(markdown);
  for (const row of rows) {
    const { cells } = row;
    if (!cells["課題"]) {
      // No・起票日・状態だけが入った、まだ書いていない行は数えない（テンプレートの空の行）
      const filled = Object.entries(cells).some(
        ([name, text]) => text && !["No", "起票日", "優先度", "状態"].includes(name),
      );
      skipped += !isBlankRow(row) && (filled || row.extra) ? 1 : 0;
      continue;
    }
    const raisedOn = dateOf(cells["起票日"]);
    const due = dateOf(cells["期限"]);
    const priority = cells["優先度"]
      ? ISSUE_PRIORITIES.find((item) => item.label === cells["優先度"])?.value
      : "medium";
    const status = cells["状態"] ? ISSUE_STATUSES.find((item) => item.label === cells["状態"])?.value : "open";
    if (raisedOn === null || due === null || !priority || !status || row.extra) {
      skipped += 1;
    }
    const no = Number(cells["No"]);
    value.push({
      id: newId(),
      no: Number.isInteger(no) && no > 0 ? no : 0,
      content: cells["課題"],
      raisedOn: raisedOn ?? "",
      raisedBy: cells["起票した人"] ?? "",
      owner: cells["担当"] ?? "",
      due: due ?? "",
      priority: priority ?? "medium",
      status: status ?? "open",
      // 前の形（表の列）でも読む。下の「## 対応・結果」に同じ No があればそちら
      result: (Number.isInteger(no) && results.get(no)) || cells["対応・結果"] || "",
    });
  }
  // No が無い・重なる行には、続きの番号を振る
  const used = new Set<number>();
  for (const issue of value) {
    if (!issue.no || used.has(issue.no)) {
      issue.no = 0;
    } else {
      used.add(issue.no);
    }
  }
  for (const issue of value) {
    if (!issue.no) {
      issue.no = nextNo(value);
    }
  }
  return { value, skipped };
}

// この PC に残した下書きを確かめる（形が違うものは捨てる）
export function isIssues(value: unknown): value is Issue[] {
  return (
    Array.isArray(value) &&
    value.every((item) => {
      if (typeof item !== "object" || item === null) {
        return false;
      }
      const issue = item as Record<string, unknown>;
      return (
        ["id", "content", "raisedOn", "raisedBy", "owner", "due", "result"].every(
          (key) => typeof issue[key] === "string",
        ) &&
        typeof issue.no === "number" &&
        ISSUE_PRIORITIES.some((priority) => priority.value === issue.priority) &&
        ISSUE_STATUSES.some((status) => status.value === issue.status)
      );
    })
  );
}

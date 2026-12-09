// ロジックツリー（FN1012）。問い（いちばん左）から、右へ分けて書く木。
// 書くのは箇条書きと同じ（行ごとの段）。残すときは入れ子の箇条書き（読み込み直しに使う）と mermaid の図にする。
// DOM に頼らないので node でも試せる

import type { Parsed } from "@/pages/tool/markdownTable";

export type TreeKind = "why" | "how" | "what";

export const TREE_KINDS: { value: TreeKind; label: string; hint: string; description: string }[] = [
  { value: "why", label: "なぜ", hint: "原因を探す", description: "なぜそうなったのかを、右へ分けていきます" },
  { value: "how", label: "どうやって", hint: "手段を出す", description: "どうすればできるかを、右へ分けていきます" },
  { value: "what", label: "何で", hint: "中身を分ける", description: "何でできているかを、右へ分けていきます" },
];

// 問いの下の行。depth は 1 から（1 が問いのすぐ右）
export const kindOf = (kind: TreeKind) => TREE_KINDS.find((item) => item.value === kind) ?? TREE_KINDS[0];

export type TreeLine = { id: string; text: string; depth: number };

export type LogicTree = { kind: TreeKind; question: string; lines: TreeLine[] };

export const DEPTH_MAX = 5;

export type TreeNode = { id: string; text: string; children: TreeNode[] };

// 行の並びから木にする（段が飛んでいたら、すぐ上の段の子にする）
export function toNodes(lines: TreeLine[]): TreeNode[] {
  const roots: TreeNode[] = [];
  const stack: { depth: number; node: TreeNode }[] = [];
  for (const line of lines) {
    const node: TreeNode = { id: line.id, text: line.text.trim(), children: [] };
    while (stack.length && stack[stack.length - 1].depth >= line.depth) {
      stack.pop();
    }
    (stack.length ? stack[stack.length - 1].node.children : roots).push(node);
    stack.push({ depth: line.depth, node });
  }
  return roots;
}

// 段を前の行に合わせて直す（前の行より 2 段以上深くしない。1〜DEPTH_MAX）
export function normalizeDepths(lines: TreeLine[]): TreeLine[] {
  let previous = 0;
  return lines.map((line) => {
    const depth = Math.max(1, Math.min(line.depth, previous + 1, DEPTH_MAX));
    previous = depth;
    return depth === line.depth ? line : { ...line, depth };
  });
}

function label(text: string) {
  // mermaid の文字の中の " と改行
  return text.replace(/\r?\n/g, " ").replace(/"/g, "#quot;");
}

// 図（左から右へ）
export function treeMermaid(tree: LogicTree) {
  const written = tree.lines.filter((line) => line.text.trim());
  const out = ["flowchart LR", `  q["${label(tree.question.trim() || "問い")}"]`];
  const ids = new Map(written.map((line, index) => [line.id, `n${index + 1}`]));
  const walk = (parent: string, nodes: TreeNode[]) => {
    for (const node of nodes) {
      const id = ids.get(node.id)!;
      out.push(`  ${parent} --> ${id}["${label(node.text)}"]`);
      walk(id, node.children);
    }
  };
  walk("q", toNodes(written));
  return out.join("\n");
}

export function treeMarkdown(tree: LogicTree, date: string) {
  const kind = kindOf(tree.kind);
  const written = tree.lines.filter((line) => line.text.trim());
  return [
    `- 作った日: ${date}`,
    `- 種類: ${kind.label}（${kind.hint}）`,
    "",
    "## 木",
    "",
    `- ${tree.question.trim() || "問い"}`,
    ...written.map((line) => `${"  ".repeat(line.depth)}- ${line.text.trim().replace(/\r?\n/g, " ")}`),
    "",
    "## 図",
    "",
    "```mermaid",
    treeMermaid(tree),
    "```",
    "",
  ].join("\n");
}

// 残した Markdown（treeMarkdown）を読み込み直す。「## 木」の箇条書きが無ければ null
// 残したページを読み込む。箇条書きでない行・段を詰めた行・読めない種類の行は数えて知らせる
export function parseTree(markdown: string, newId: () => string): Parsed<LogicTree> | null {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => /^##\s+木\s*$/.test(line.trim()));
  if (start === -1) {
    return null;
  }
  let skipped = 0;
  const items: { indent: number; text: string }[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,6}\s/.test(line.trim())) {
      break;
    }
    const match = /^(\s*)[-*+]\s+(.*)$/.exec(line.replace(/\t/g, "  "));
    if (match && match[2].trim()) {
      items.push({ indent: match[1].length, text: match[2].trim() });
    } else if (line.trim()) {
      skipped += 1;
    }
  }
  if (items.length === 0) {
    return null;
  }
  // 字下げの幅は人によって違う（2 つ・4 つなど）ので、出てくる字下げの順で段にする
  const indents = [...new Set(items.map((item) => item.indent))].sort((a, b) => a - b);
  const [question, ...rest] = items;
  const kindLine = lines.find((line) => line.trim().startsWith("- 種類:"));
  const kind = TREE_KINDS.find((item) => kindLine?.includes(`種類: ${item.label}`))?.value;
  if (!kind) {
    skipped += 1;
  }
  const read = rest.map((item) => ({ id: newId(), text: item.text, depth: indents.indexOf(item.indent) }));
  const normalized = normalizeDepths(read);
  // 問いより浅い・段を飛ばした・深すぎる行は詰めたので数える
  skipped += normalized.filter((line, index) => line !== read[index]).length;
  return { value: { kind: kind ?? "why", question: question.text, lines: normalized }, skipped };
}

export function isLogicTree(value: unknown): value is LogicTree {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const tree = value as Record<string, unknown>;
  return (
    TREE_KINDS.some((kind) => kind.value === tree.kind) &&
    typeof tree.question === "string" &&
    Array.isArray(tree.lines) &&
    tree.lines.every(
      (line: unknown) =>
        typeof line === "object" &&
        line !== null &&
        typeof (line as TreeLine).id === "string" &&
        typeof (line as TreeLine).text === "string" &&
        typeof (line as TreeLine).depth === "number",
    )
  );
}

// 選んだ行をタスクにする（FN0404-BR13）。議事録の ToDo・ふりかえりの Try などを、そのままタスクにして追いかける。
// エディタには依存しない（DOM に頼らないので node でも試せる）
import type { Selection } from "@/pages/content/markdown/commands";

// 一度に作るタスクの数の上限（本文をまるごと選んでしまったときに、大量に作らないため）
export const TASK_LINES_MAX = 30;
// タスクのタイトルの長さの上限（サーバーの service/task.rs の TITLE_MAX と同じ）
const TITLE_MAX = 100;

// 1 行からタスクのタイトルを取り出す。引用・箇条書き・番号・チェックの印は外す。
// 見出し（まとまりの名前でやることではない）・済んだもの（- [x]）・空の行・表の行・コードの区切りは null
export function taskTitleOf(line: string): string | null {
  let text = line.trim();
  if (!text || text.startsWith("|") || text.startsWith("```") || /^(-{3,}|\*{3,})$/.test(text)) {
    return null;
  }
  text = text.replace(/^(>\s*)+/, "");
  if (/^#{1,6}\s/.test(text)) {
    return null;
  }
  text = text.replace(/^([-*+]|\d+[.)])\s+/, "");
  const check = /^\[([ xX])\]\s*/.exec(text);
  if (check) {
    if (check[1] !== " ") {
      return null;
    }
    text = text.slice(check[0].length);
  }
  text = text.trim();
  if (!text) {
    return null;
  }
  return [...text].slice(0, TITLE_MAX).join("");
}

// 選んでいる範囲にかかる行（選んでいなければカーソルの行）から、タスクのタイトルを取り出す
export function taskTitlesIn({ text, from, to }: Selection): string[] {
  const start = text.lastIndexOf("\n", from - 1) + 1;
  // 次の行の頭までを選んでいるとき（行をまるごと選んだとき）は、その行を含めない
  const last = to > from && text[to - 1] === "\n" ? to - 1 : to;
  const endIndex = text.indexOf("\n", last);
  const end = endIndex === -1 ? text.length : endIndex;
  return text
    .slice(start, end)
    .split("\n")
    .map(taskTitleOf)
    .filter((title): title is string => title !== null);
}

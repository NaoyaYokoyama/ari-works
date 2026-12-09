// 道具が Note・Wiki に残す Markdown の表と見出し（FN1010〜FN1014）。DOM に頼らないので node でも試せる

// 「## name」の下の文（次の # か ## の見出しまで。中の ### は含める）。見出しが無ければ null
export function sectionOf(markdown: string, name: string): string | null {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `## ${name}`);
  if (start === -1) {
    return null;
  }
  const end = lines.findIndex((line, index) => index > start && /^#{1,2}\s/.test(line.trim()));
  return lines
    .slice(start + 1, end === -1 ? undefined : end)
    .join("\n")
    .trim();
}

// 文を「### 見出し」ごとに分ける（最初の ### より前は読まない）
export function subsectionsOf(text: string): { heading: string; body: string }[] {
  const result: { heading: string; body: string[] }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const heading = /^###\s+(.*)$/.exec(line.trim());
    if (heading) {
      result.push({ heading: heading[1].trim(), body: [] });
    } else {
      result.at(-1)?.body.push(line);
    }
  }
  return result.map(({ heading, body }) => ({ heading, body: body.join("\n").trim() }));
}

// 表のセルに入れる文字（| と改行で表が崩れないように）
export function cell(text: string) {
  return text.replace(/\r?\n/g, " ").replace(/\|/g, "\\|").trim();
}

export function table(header: string[], rows: string[][]) {
  const line = (cells: string[]) => `| ${cells.map(cell).join(" | ")} |`;
  return [line(header), `| ${header.map(() => "---").join(" | ")} |`, ...rows.map(line)].join("\n");
}

// 表の 1 行をセルに分ける（\| はセルの中の |）。** の太字は外す
function splitRow(line: string) {
  const body = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
  let current = "";
  for (let index = 0; index < body.length; index += 1) {
    const char = body[index];
    if (char === "\\" && body[index + 1] === "|") {
      current += "|";
      index += 1;
    } else if (char === "|") {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells.map((text) => text.trim().replace(/^\*\*(.*)\*\*$/, "$1").trim());
}

const isTableLine = (line: string) => line.trim().startsWith("|");
const isDivider = (line: string) => /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/.test(line.trim());

// 読み込んだ結果と、正しく読めなかった行の数（読み込んだ後に知らせる）
export type Parsed<T> = { value: T; skipped: number };

// 表の 1 行。extra は見出しより右にもセルの中身があった（その中身は読まない）
export type TableRow = { cells: Record<string, string>; extra: boolean };

// 中身が 1 つも無い行（数えない）
export const isBlankRow = (row: TableRow) => !row.extra && Object.values(row.cells).every((text) => !text);

// 本文から、見出しの列に want の名前がすべてある最初の表を探し、行を { 列の名前: 中身 } で返す。無ければ null。
// 人が Wiki で行を足したり、列を並べ替えたりしても読めるように、列は名前で引く
export function findTable(markdown: string, want: string[]): TableRow[] | null {
  const lines = markdown.split(/\r?\n/);
  for (let index = 0; index + 1 < lines.length; index += 1) {
    if (!isTableLine(lines[index]) || !isDivider(lines[index + 1])) {
      continue;
    }
    const header = splitRow(lines[index]);
    if (!want.every((name) => header.includes(name))) {
      continue;
    }
    const rows: TableRow[] = [];
    for (let row = index + 2; row < lines.length && isTableLine(lines[row]); row += 1) {
      const cells = splitRow(lines[row]);
      rows.push({
        cells: Object.fromEntries(header.map((name, column) => [name, cells[column] ?? ""])),
        extra: cells.slice(header.length).some((text) => text),
      });
    }
    return rows;
  }
  return null;
}

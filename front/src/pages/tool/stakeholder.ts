import { findTable, isBlankRow, type Parsed, table } from "@/pages/tool/markdownTable";

// ステークホルダー分析（FN1010）。関わる人を、関わりの深さと影響の 2 軸の表（4 つの枠）に置き、期待・懸念を書く。
// Wiki に残して関わる本人も見るので、人を評価するような言葉（関心が無い・影響力が弱いなど）は使わず、こちらの動き方で書く。
// DOM に頼らないので node でも試せる

export type Level = "high" | "low";

export type Stakeholder = {
  id: string;
  name: string;
  // 立場・役割
  role: string;
  // 関わりの深さ（この仕事でどれだけ動いてもらうか・変わることがあるか）
  involvement: Level;
  // 影響（この人の判断・動きで、仕事がどれだけ変わるか）
  impact: Level;
  expectation: string;
  concern: string;
};

export type Quadrant = { id: string; label: string; hint: string };

// 影響（上が大きい）× 関わり（右が深い）。並びは表の左上から。名前はこちらがどう進めるか
export const QUADRANTS: Record<"consult" | "decideTogether" | "informWhenNeeded" | "informOften", Quadrant> = {
  consult: { id: "consult", label: "要所で相談する", hint: "大事な決めごとの前に相談する" },
  decideTogether: { id: "decideTogether", label: "一緒に決める", hint: "こまめに話し、決めることに加わってもらう" },
  informWhenNeeded: { id: "informWhenNeeded", label: "節目で知らせる", hint: "始まり・大きな変更・終わりなどの節目で知らせる" },
  informOften: { id: "informOften", label: "こまめに知らせる", hint: "進み具合や変わることを早めに知らせる" },
};

export function quadrantOf(person: Pick<Stakeholder, "involvement" | "impact">): Quadrant {
  if (person.impact === "high") {
    return person.involvement === "high" ? QUADRANTS.decideTogether : QUADRANTS.consult;
  }
  return person.involvement === "high" ? QUADRANTS.informOften : QUADRANTS.informWhenNeeded;
}

export function newStakeholder(id: string): Stakeholder {
  return { id, name: "", role: "", involvement: "high", impact: "high", expectation: "", concern: "" };
}

// 名前の入っているものだけ
export function namedOnly(people: Stakeholder[]) {
  return people.filter((person) => person.name.trim());
}

// 表の枠には名前だけ（枠の進め方は「関わる人」の表の「進め方」に出す）
function names(people: Stakeholder[], quadrant: Quadrant) {
  return people
    .filter((person) => quadrantOf(person).id === quadrant.id)
    .map((person) => person.name.trim())
    .join("、");
}

export function stakeholderMarkdown(people: Stakeholder[], date: string) {
  const list = namedOnly(people);
  return [
    `- 作った日: ${date}`,
    "",
    "## 関わり方の表",
    "",
    table(
      ["", "関わりが浅い", "関わりが深い"],
      [
        ["**影響が大きい**", names(list, QUADRANTS.consult), names(list, QUADRANTS.decideTogether)],
        ["**影響が小さい**", names(list, QUADRANTS.informWhenNeeded), names(list, QUADRANTS.informOften)],
      ],
    ),
    "",
    "## 関わる人",
    "",
    table(
      PEOPLE_COLUMNS,
      list.map((person) => [person.name, person.role, quadrantOf(person).label, person.expectation, person.concern]),
    ),
    "",
  ].join("\n");
}

const PEOPLE_COLUMNS = ["人・部署", "役割", "進め方", "期待していること", "気にしていること"];

// 残した Markdown（stakeholderMarkdown）を読み込み直す。「関わる人」の表が無ければ null
export function parseStakeholders(markdown: string, newId: () => string): Parsed<Stakeholder[]> | null {
  const rows = findTable(markdown, ["人・部署", "進め方"]);
  if (!rows) {
    return null;
  }
  let skipped = 0;
  const value: Stakeholder[] = [];
  for (const row of rows) {
    const { cells } = row;
    if (!cells["人・部署"]) {
      skipped += isBlankRow(row) ? 0 : 1;
      continue;
    }
    const found = Object.values(QUADRANTS).find((item) => item.label === cells["進め方"]);
    if (!found || row.extra) {
      skipped += 1;
    }
    // 進め方が読めなければ「一緒に決める」にする
    const quadrant = found ?? QUADRANTS.decideTogether;
    value.push({
      id: newId(),
      name: cells["人・部署"],
      role: cells["役割"] ?? "",
      involvement: quadrant === QUADRANTS.decideTogether || quadrant === QUADRANTS.informOften ? "high" : "low",
      impact: quadrant === QUADRANTS.decideTogether || quadrant === QUADRANTS.consult ? "high" : "low",
      expectation: cells["期待していること"] ?? "",
      concern: cells["気にしていること"] ?? "",
    });
  }
  return { value, skipped };
}

// この PC に残した下書きを確かめる（形が違うものは捨てる）
export function isStakeholders(value: unknown): value is Stakeholder[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        ["id", "name", "role", "expectation", "concern"].every(
          (key) => typeof (item as Record<string, unknown>)[key] === "string",
        ) &&
        ["high", "low"].includes((item as Stakeholder).involvement) &&
        ["high", "low"].includes((item as Stakeholder).impact),
    )
  );
}

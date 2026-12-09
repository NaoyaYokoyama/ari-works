import { Plus, Trash2 } from "lucide-react";
import { twMerge } from "tailwind-merge";

import Button from "@/components/common/Button";
import { today } from "@/lib/date";
import { fillTemplate } from "@/pages/content/contentTemplates";
import LoadFromContent, { type ContentSource, isContentSource } from "@/pages/tool/LoadFromContent";
import SaveToContent from "@/pages/tool/SaveToContent";
import {
  isStakeholders,
  type Level,
  namedOnly,
  newStakeholder,
  parseStakeholders,
  type Quadrant,
  quadrantOf,
  QUADRANTS,
  type Stakeholder,
  stakeholderMarkdown,
} from "@/pages/tool/stakeholder";
import { ClearButton, Field, Segmented } from "@/pages/tool/ToolParts";
import { newId, useDraft } from "@/pages/tool/useDraft";

const INVOLVEMENTS: { value: Level; label: string }[] = [
  { value: "high", label: "深い" },
  { value: "low", label: "浅い" },
];

const IMPACTS: { value: Level; label: string }[] = [
  { value: "high", label: "大きい" },
  { value: "low", label: "小さい" },
];

// 表の並び（上が影響の大きい人、右が関わりの深い人）
const GRID: Quadrant[] = [QUADRANTS.consult, QUADRANTS.decideTogether, QUADRANTS.informWhenNeeded, QUADRANTS.informOften];

const QUADRANT_COLORS: Record<string, string> = {
  decideTogether: "border-brand/60 bg-brand/10",
  consult: "border-border bg-muted/60",
  informOften: "border-border bg-muted/60",
  informWhenNeeded: "border-border bg-background",
};

// ステークホルダー分析（FN1010）。関わる人を関わりの深さと影響の表に置き、人ごとの期待・気にしていることを書いて Wiki・Note に残す
export default function StakeholderTool() {
  const [people, setPeople] = useDraft("stakeholder", isStakeholders, () => [newStakeholder(newId())]);
  // 読み込んだ元の Wiki・Note（上書きの先。FN1001-BR05）
  const [source, setSource] = useDraft("stakeholder:source", isSourceOrNull, () => null);
  const load = (markdown: string, from: ContentSource | null) => {
    const loaded = parseStakeholders(markdown, newId);
    if (!loaded) {
      return null;
    }
    setPeople(loaded.value.length ? loaded.value : [newStakeholder(newId())]);
    setSource(from);
    return loaded.skipped;
  };
  const named = namedOnly(people);

  const change = (id: string, patch: Partial<Stakeholder>) =>
    setPeople((current) => current.map((person) => (person.id === id ? { ...person, ...patch } : person)));

  const add = () => {
    const person = newStakeholder(newId());
    setPeople((current) => [...current, person]);
    requestAnimationFrame(() => document.getElementById(`stakeholder-${person.id}`)?.focus());
  };

  const focus = (id: string) => document.getElementById(`stakeholder-${id}`)?.focus();

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="関わり方の表" className="flex flex-col gap-1">
        <div className="grid grid-cols-[auto_1fr_1fr] gap-2 text-sm">
          <span />
          <span className="text-center text-xs text-muted-foreground">関わりが浅い</span>
          <span className="text-center text-xs text-muted-foreground">関わりが深い</span>
          {GRID.map((quadrant, index) => (
            <QuadrantCell
              key={quadrant.id}
              quadrant={quadrant}
              rowLabel={index === 0 ? "影響が大きい" : index === 2 ? "影響が小さい" : null}
              people={named.filter((person) => quadrantOf(person).id === quadrant.id)}
              onPick={focus}
            />
          ))}
        </div>
      </section>

      <section aria-label="関わる人" className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold">関わる人（{named.length} 人）</h2>
          <span className="ml-auto" />
          <LoadFromContent tool="stakeholder" onLoad={load} missing="「関わる人」の表" />
          <ClearButton disabled={people.length === 0} onClear={() => {
              setPeople([newStakeholder(newId())]);
              setSource(null);
            }} />
        </div>
        {people.map((person, index) => (
          <div key={person.id} className="flex flex-col gap-3 rounded-lg border border-border p-4">
            <div className="flex items-start gap-2">
              <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
                <Field
                  label={`人・部署 ${index + 1}`}
                  inputId={`stakeholder-${person.id}`}
                  value={person.name}
                  placeholder="例: 営業部の山田さん"
                  onChange={(name) => change(person.id, { name })}
                />
                <Field
                  label="役割"
                  value={person.role}
                  placeholder="例: 予算を決める・画面を使う"
                  onChange={(role) => change(person.id, { role })}
                />
              </div>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`${person.name || `${index + 1} 人目`}を消す`}
                title="この人を消す"
                onClick={() => setPeople((current) => current.filter((item) => item.id !== person.id))}
                className="mt-5"
              >
                <Trash2 size={15} />
              </Button>
            </div>
            <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
              <div
                className="flex flex-col gap-1 text-xs text-muted-foreground"
                title="この仕事で動いてもらうこと・この人の仕事が変わることがどれだけあるか"
              >
                関わりの深さ
                <Segmented
                  label="関わり"
                  value={person.involvement}
                  options={INVOLVEMENTS}
                  onChange={(involvement) => change(person.id, { involvement })}
                />
              </div>
              <div
                className="flex flex-col gap-1 text-xs text-muted-foreground"
                title="この人の判断・動きで、この仕事がどれだけ変わるか"
              >
                影響の大きさ
                <Segmented
                  label="影響"
                  value={person.impact}
                  options={IMPACTS}
                  onChange={(impact) => change(person.id, { impact })}
                />
              </div>
              <span
                className="rounded-md bg-muted px-2 py-1.5 text-xs font-medium"
                title={quadrantOf(person).hint}
              >
                {quadrantOf(person).label}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field
                label="期待していること"
                value={person.expectation}
                onChange={(expectation) => change(person.id, { expectation })}
              />
              <Field
                label="気にしていること"
                value={person.concern}
                onChange={(concern) => change(person.id, { concern })}
              />
            </div>
          </div>
        ))}
        <Button variant="secondary" onClick={add} className="self-start">
          <Plus size={15} />
          人を足す
        </Button>
      </section>

      <SaveToContent
        defaultTitle={fillTemplate("ステークホルダー分析 {{日付}}")}
        markdown={() => stakeholderMarkdown(people, today())}
        source={source}
        onSaved={setSource}
        disabledReason={named.length === 0 ? "人・部署を 1 人以上入れると残せます" : ""}
      />
    </div>
  );
}

function QuadrantCell({
  quadrant,
  rowLabel,
  people,
  onPick,
}: {
  quadrant: Quadrant;
  rowLabel: string | null;
  people: Stakeholder[];
  onPick: (id: string) => void;
}) {
  return (
    <>
      {rowLabel !== null && (
        <span className="row-span-1 flex items-center text-xs text-muted-foreground [writing-mode:vertical-rl]">
          {rowLabel}
        </span>
      )}
      <div className={twMerge("flex min-h-24 flex-col gap-1.5 rounded-lg border p-3", QUADRANT_COLORS[quadrant.id])}>
        <span className="text-sm font-semibold" title={quadrant.hint}>
          {quadrant.label}
        </span>
        <div className="flex flex-wrap gap-1">
          {people.map((person) => (
            <button
              key={person.id}
              type="button"
              onClick={() => onPick(person.id)}
              title={person.role || "押すとこの人の欄へ"}
              className="rounded-full border border-border bg-background px-2 py-0.5 text-xs hover:bg-accent"
            >
              {person.name}
            </button>
          ))}
        </div>
        <span className="mt-auto text-xs text-muted-foreground">{quadrant.hint}</span>
      </div>
    </>
  );
}

function isSourceOrNull(value: unknown): value is ContentSource | null {
  return value === null || isContentSource(value);
}

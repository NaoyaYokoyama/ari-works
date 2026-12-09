import { twMerge } from "tailwind-merge";

import { type Grade, GRADES, type Risk, SEVERITY_COLORS, severityOf } from "@/pages/tool/risk";
import { type Quadrant, quadrantOf, QUADRANTS, type Stakeholder } from "@/pages/tool/stakeholder";

// 道具の図の部分。編集の画面と、図だけを出す窓（ToolPresent.tsx。FN1001-BR09）で同じものを使う。
// onPick が無ければ押せない（図だけの窓は見るだけ）。large は図だけの窓で大きく出す

const GRID: Quadrant[] = [QUADRANTS.consult, QUADRANTS.decideTogether, QUADRANTS.informWhenNeeded, QUADRANTS.informOften];

const QUADRANT_COLORS: Record<string, string> = {
  decideTogether: "border-brand/60 bg-brand/10",
  consult: "border-border bg-muted/60",
  informOften: "border-border bg-muted/60",
  informWhenNeeded: "border-border bg-background",
};

// ステークホルダー分析の関わり方の表（FN1010）
export function StakeholderGrid({
  people,
  onPick,
  large = false,
}: {
  people: Stakeholder[];
  onPick?: (id: string) => void;
  large?: boolean;
}) {
  const axis = large ? "text-base text-muted-foreground" : "text-xs text-muted-foreground";
  return (
    <section aria-label="関わり方の表" className="flex flex-col gap-1">
      <div className={twMerge("grid grid-cols-[auto_1fr_1fr] gap-2 text-sm", large && "gap-3")}>
        <span />
        <span className={twMerge("text-center", axis)}>関わりが浅い</span>
        <span className={twMerge("text-center", axis)}>関わりが深い</span>
        {GRID.map((quadrant, index) => (
          <QuadrantCell
            key={quadrant.id}
            quadrant={quadrant}
            rowLabel={index === 0 ? "影響が大きい" : index === 2 ? "影響が小さい" : null}
            people={people.filter((person) => quadrantOf(person).id === quadrant.id)}
            onPick={onPick}
            large={large}
          />
        ))}
      </div>
    </section>
  );
}

function QuadrantCell({
  quadrant,
  rowLabel,
  people,
  onPick,
  large,
}: {
  quadrant: Quadrant;
  rowLabel: string | null;
  people: Stakeholder[];
  onPick?: (id: string) => void;
  large: boolean;
}) {
  const chip = twMerge(
    "rounded-full border border-border bg-background px-2 py-0.5 text-xs",
    large && "px-3 py-1 text-lg",
  );
  return (
    <>
      {rowLabel !== null && (
        <span
          className={twMerge(
            "row-span-1 flex items-center text-xs text-muted-foreground [writing-mode:vertical-rl]",
            large && "text-base",
          )}
        >
          {rowLabel}
        </span>
      )}
      <div
        className={twMerge(
          "flex min-h-24 flex-col gap-1.5 rounded-lg border p-3",
          large && "min-h-48 gap-3 p-5",
          QUADRANT_COLORS[quadrant.id],
        )}
      >
        <span className={twMerge("text-sm font-semibold", large && "text-xl")} title={quadrant.hint}>
          {quadrant.label}
        </span>
        <div className={twMerge("flex flex-wrap gap-1", large && "gap-2")}>
          {people.map((person) =>
            onPick ? (
              <button
                key={person.id}
                type="button"
                onClick={() => onPick(person.id)}
                title={person.role || "押すとこの人の欄へ"}
                className={twMerge(chip, "hover:bg-accent")}
              >
                {person.name}
              </button>
            ) : (
              <span key={person.id} className={chip} title={person.role}>
                {person.name}
              </span>
            ),
          )}
        </div>
        <span className={twMerge("mt-auto text-xs text-muted-foreground", large && "text-sm")}>{quadrant.hint}</span>
      </div>
    </>
  );
}

// 表の行（上が影響の大きいもの）
const IMPACTS: Grade[] = [3, 2, 1];
const LIKELIHOODS: Grade[] = [1, 2, 3];

// リスク管理表の重さの表（FN1011）。数字はリスクの番号
export function RiskHeatMap({
  risks,
  numberOf,
  onPick,
  large = false,
}: {
  risks: Risk[];
  numberOf: (id: string) => number;
  onPick?: (id: string) => void;
  large?: boolean;
}) {
  return (
    <div className={twMerge("grid grid-cols-[auto_repeat(3,1fr)] gap-1.5 text-sm", large && "gap-3 text-base")}>
      {IMPACTS.map((impact) => (
        <HeatRow key={impact} impact={impact} risks={risks} numberOf={numberOf} onPick={onPick} large={large} />
      ))}
      <span />
      {LIKELIHOODS.map((likelihood) => (
        <span
          key={likelihood}
          className={twMerge("text-center text-xs text-muted-foreground", large && "text-base")}
        >
          起こりやすさ {GRADES[likelihood - 1].label}
        </span>
      ))}
    </div>
  );
}

function HeatRow({
  impact,
  risks,
  numberOf,
  onPick,
  large,
}: {
  impact: Grade;
  risks: Risk[];
  numberOf: (id: string) => number;
  onPick?: (id: string) => void;
  large: boolean;
}) {
  const chip = twMerge(
    "min-w-6 rounded-full border border-current bg-background px-1.5 text-xs font-semibold",
    large && "min-w-9 px-2 py-0.5 text-lg",
  );
  return (
    <>
      <span className={twMerge("flex items-center pr-1 text-xs text-muted-foreground", large && "text-base")}>
        影響 {GRADES[impact - 1].label}
      </span>
      {LIKELIHOODS.map((likelihood) => {
        const score = impact * likelihood;
        const here = risks.filter((risk) => risk.impact === impact && risk.likelihood === likelihood);
        return (
          <div
            key={likelihood}
            className={twMerge(
              "flex min-h-14 flex-col gap-1 rounded-md border p-2",
              large && "min-h-28 gap-2 p-3",
              SEVERITY_COLORS[severityOf(score)],
            )}
          >
            <span className={twMerge("text-[0.6875rem] opacity-80", large && "text-sm")}>重さ {score}</span>
            <div className="flex flex-wrap gap-1">
              {here.map((risk) =>
                onPick ? (
                  <button
                    key={risk.id}
                    type="button"
                    title={risk.content}
                    onClick={() => onPick(risk.id)}
                    className={chip}
                  >
                    {numberOf(risk.id)}
                  </button>
                ) : (
                  <span key={risk.id} title={risk.content} className={chip}>
                    {numberOf(risk.id)}
                  </span>
                ),
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}

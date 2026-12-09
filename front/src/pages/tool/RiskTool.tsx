import { ArrowDownWideNarrow, Plus, Trash2 } from "lucide-react";
import { twMerge } from "tailwind-merge";

import Button from "@/components/common/Button";
import { today } from "@/lib/date";
import { fillTemplate } from "@/pages/content/contentTemplates";
import LoadFromContent, { type ContentSource, isContentSource } from "@/pages/tool/LoadFromContent";
import {
  byWeight,
  type Grade,
  GRADES,
  isRisks,
  newRisk,
  parseRisks,
  type Risk,
  RISK_STATUSES,
  riskMarkdown,
  type RiskStatus,
  scoreOf,
  SEVERITY_LABEL,
  severityOf,
} from "@/pages/tool/risk";
import SaveToContent from "@/pages/tool/SaveToContent";
import { ClearButton, Field, Segmented } from "@/pages/tool/ToolParts";
import { newId, useDraft } from "@/pages/tool/useDraft";

const SEVERITY_COLORS = {
  high: "bg-destructive/15 text-destructive border-destructive/40",
  medium: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40",
  low: "bg-muted text-muted-foreground border-border",
} as const;

// 表の行（上が影響の大きいもの）
const IMPACTS: Grade[] = [3, 2, 1];
const LIKELIHOODS: Grade[] = [1, 2, 3];

// リスク管理表（FN1011）。起こりやすさと影響でリスクの重さを出し、対策・担当・状態を書いて Wiki・Note に残す
export default function RiskTool() {
  const [risks, setRisks] = useDraft("risk", isRisks, () => [newRisk(newId())]);
  // 読み込んだ元の Wiki・Note（上書きの先。FN1001-BR05）
  const [source, setSource] = useDraft("risk:source", isSourceOrNull, () => null);
  const load = (markdown: string, from: ContentSource | null) => {
    const loaded = parseRisks(markdown, newId);
    if (!loaded) {
      return null;
    }
    setRisks(loaded.value.length ? loaded.value : [newRisk(newId())]);
    setSource(from);
    return loaded.skipped;
  };
  const written = risks.filter((risk) => risk.content.trim());

  const change = (id: string, patch: Partial<Risk>) =>
    setRisks((current) => current.map((risk) => (risk.id === id ? { ...risk, ...patch } : risk)));

  const add = () => {
    const risk = newRisk(newId());
    setRisks((current) => [...current, risk]);
    requestAnimationFrame(() => document.getElementById(`risk-${risk.id}`)?.focus());
  };

  const numberOf = (id: string) => risks.findIndex((risk) => risk.id === id) + 1;

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="重さの表" className="flex flex-col gap-1">
        <div className="grid grid-cols-[auto_repeat(3,1fr)] gap-1.5 text-sm">
          {IMPACTS.map((impact) => (
            <Row key={impact} impact={impact} risks={written} numberOf={numberOf} />
          ))}
          <span />
          {LIKELIHOODS.map((likelihood) => (
            <span key={likelihood} className="text-center text-xs text-muted-foreground">
              起こりやすさ {GRADES[likelihood - 1].label}
            </span>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          重さ = 起こりやすさ × 影響（高 3・中 2・低 1）。6 以上は重い（赤）、3〜4 は中くらい（黄）。数字は下のリスクの番号です
        </p>
      </section>

      <section aria-label="リスク" className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold">リスク（{written.length} 件）</h2>
          <Button
            variant="ghost"
            size="sm"
            disabled={risks.length < 2}
            onClick={() => setRisks((current) => byWeight(current))}
            className="ml-auto"
          >
            <ArrowDownWideNarrow size={15} />
            重い順に並べる
          </Button>
          <LoadFromContent tool="risk" onLoad={load} missing="リスクの表" />
          <ClearButton disabled={risks.length === 0} onClear={() => {
              setRisks([newRisk(newId())]);
              setSource(null);
            }} />
        </div>
        {risks.map((risk, index) => {
          const score = scoreOf(risk);
          const severity = severityOf(score);
          return (
            <div key={risk.id} className="flex flex-col gap-3 rounded-lg border border-border p-4">
              <div className="flex items-start gap-2">
                <span
                  className={twMerge(
                    "mt-5 flex h-9 w-20 shrink-0 flex-col items-center justify-center rounded-md border text-xs font-semibold",
                    SEVERITY_COLORS[severity],
                  )}
                  title={`重さ ${score}（${SEVERITY_LABEL[severity]}）`}
                >
                  <span>
                    {index + 1}. 重さ {score}
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <Field
                    label="リスク（起こりそうな困ったこと）"
                    inputId={`risk-${risk.id}`}
                    value={risk.content}
                    placeholder="例: 担当が 1 人しかおらず、休むと止まる"
                    onChange={(content) => change(risk.id, { content })}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`${index + 1} 番のリスクを消す`}
                  title="このリスクを消す"
                  onClick={() => setRisks((current) => current.filter((item) => item.id !== risk.id))}
                  className="mt-5"
                >
                  <Trash2 size={15} />
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                  起こりやすさ
                  <Segmented
                    label="起こりやすさ"
                    value={risk.likelihood}
                    options={GRADES}
                    onChange={(likelihood) => change(risk.id, { likelihood })}
                  />
                </div>
                <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                  影響（起きたときの困り具合）
                  <Segmented
                    label="影響"
                    value={risk.impact}
                    options={GRADES}
                    onChange={(impact) => change(risk.id, { impact })}
                  />
                </div>
                <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                  状態
                  <select
                    value={risk.status}
                    onChange={(event) => change(risk.id, { status: event.target.value as RiskStatus })}
                    className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
                  >
                    {RISK_STATUSES.map((status) => (
                      <option key={status.value} value={status.value}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-[2fr_1fr] gap-2">
                <Field
                  label="対策（起こさない・起きても小さくする）"
                  value={risk.response}
                  onChange={(response) => change(risk.id, { response })}
                />
                <Field label="担当" value={risk.owner} onChange={(owner) => change(risk.id, { owner })} />
              </div>
            </div>
          );
        })}
        <Button variant="secondary" onClick={add} className="self-start">
          <Plus size={15} />
          リスクを足す
        </Button>
      </section>

      <SaveToContent
        defaultTitle={fillTemplate("リスク管理表 {{日付}}")}
        markdown={() => riskMarkdown(risks, today())}
        source={source}
        onSaved={setSource}
        disabledReason={written.length === 0 ? "リスクを 1 つ以上書くと残せます" : ""}
      />
    </div>
  );
}

// 重さの表の 1 行（影響ごと）
function Row({ impact, risks, numberOf }: { impact: Grade; risks: Risk[]; numberOf: (id: string) => number }) {
  return (
    <>
      <span className="flex items-center pr-1 text-xs text-muted-foreground">影響 {GRADES[impact - 1].label}</span>
      {LIKELIHOODS.map((likelihood) => {
        const score = impact * likelihood;
        const here = risks.filter((risk) => risk.impact === impact && risk.likelihood === likelihood);
        return (
          <div
            key={likelihood}
            className={twMerge(
              "flex min-h-14 flex-col gap-1 rounded-md border p-2",
              SEVERITY_COLORS[severityOf(score)],
            )}
          >
            <span className="text-[0.6875rem] opacity-80">重さ {score}</span>
            <div className="flex flex-wrap gap-1">
              {here.map((risk) => (
                <button
                  key={risk.id}
                  type="button"
                  title={risk.content}
                  onClick={() => document.getElementById(`risk-${risk.id}`)?.focus()}
                  className="min-w-6 rounded-full border border-current bg-background px-1.5 text-xs font-semibold"
                >
                  {numberOf(risk.id)}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}

function isSourceOrNull(value: unknown): value is ContentSource | null {
  return value === null || isContentSource(value);
}

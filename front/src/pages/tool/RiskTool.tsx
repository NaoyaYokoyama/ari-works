import { ArrowDownWideNarrow, Plus, Trash2 } from "lucide-react";
import { twMerge } from "tailwind-merge";

import Button from "@/components/common/Button";
import { today } from "@/lib/date";
import { fillTemplate } from "@/pages/content/contentTemplates";
import LoadFromContent, { type ContentSource, isContentSource } from "@/pages/tool/LoadFromContent";
import {
  byWeight,
  GRADES,
  isRisks,
  newRisk,
  parseRisks,
  type Risk,
  RISK_STATUSES,
  riskMarkdown,
  type RiskStatus,
  scoreOf,
  SEVERITY_COLORS,
  SEVERITY_LABEL,
  severityOf,
} from "@/pages/tool/risk";
import SaveToContent from "@/pages/tool/SaveToContent";
import { RiskHeatMap } from "@/pages/tool/ToolDiagrams";
import { ClearButton, Field, Segmented } from "@/pages/tool/ToolParts";
import { newId, useDraft } from "@/pages/tool/useDraft";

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
        <RiskHeatMap risks={written} numberOf={numberOf} onPick={(id) => document.getElementById(`risk-${id}`)?.focus()} />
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
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span
                    className={twMerge("shrink-0 rounded border px-1.5 text-xs font-semibold", SEVERITY_COLORS[severity])}
                    title={`重さ ${score}（${SEVERITY_LABEL[severity]}）`}
                  >
                    {index + 1}. 重さ {score}
                  </span>
                  <label htmlFor={`risk-${risk.id}`} className="text-xs text-muted-foreground">
                    リスク（起こりそうな困ったこと）
                  </label>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`${index + 1} 番のリスクを消す`}
                    title="このリスクを消す"
                    onClick={() => setRisks((current) => current.filter((item) => item.id !== risk.id))}
                    className="-mt-1 -mr-2 ml-auto h-7"
                  >
                    <Trash2 size={15} />
                  </Button>
                </div>
                <Field
                  label={<span className="sr-only">リスク</span>}
                  inputId={`risk-${risk.id}`}
                  value={risk.content}
                  placeholder="例: 担当が 1 人しかおらず、休むと止まる"
                  onChange={(content) => change(risk.id, { content })}
                />
              </div>
              <div className="grid grid-cols-[auto_auto_1fr_1fr] items-end gap-3">
                <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                  起こりやすさ
                  <Segmented
                    label="起こりやすさ"
                    value={risk.likelihood}
                    options={GRADES}
                    compact
                    onChange={(likelihood) => change(risk.id, { likelihood })}
                  />
                </div>
                <div className="flex flex-col gap-1 text-xs text-muted-foreground" title="起きたときの困り具合">
                  影響
                  <Segmented
                    label="影響"
                    value={risk.impact}
                    options={GRADES}
                    compact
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
                <Field label="担当" compact value={risk.owner} onChange={(owner) => change(risk.id, { owner })} />
              </div>
              <Field
                label="対策（起こさない・起きても小さくする）"
                value={risk.response}
                onChange={(response) => change(risk.id, { response })}
              />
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

function isSourceOrNull(value: unknown): value is ContentSource | null {
  return value === null || isContentSource(value);
}

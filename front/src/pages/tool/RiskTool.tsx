import { ArrowDownWideNarrow, Plus } from "lucide-react";
import { twMerge } from "tailwind-merge";

import Button from "@/components/common/Button";
import { today } from "@/lib/date";
import { fillTemplate } from "@/pages/content/contentTemplates";
import { listEditor } from "@/pages/tool/listEditor";
import LoadFromContent from "@/pages/tool/LoadFromContent";
import {
  byWeight,
  GRADES,
  isRisks,
  newRisk,
  parseRisks,
  RISK_STATUSES,
  riskMarkdown,
  scoreOf,
  SEVERITY_COLORS,
  SEVERITY_LABEL,
  severityOf,
} from "@/pages/tool/risk";
import SaveToContent from "@/pages/tool/SaveToContent";
import { RiskHeatMap } from "@/pages/tool/ToolDiagrams";
import { ClearButton, Field, Labeled, RemoveButton, Segmented, SelectField } from "@/pages/tool/ToolParts";
import { newId } from "@/pages/tool/useDraft";
import { useToolDocument } from "@/pages/tool/useToolDocument";

// リスク管理表（FN1011）。起こりやすさと影響でリスクの重さを出し、対策・担当・状態を書いて Wiki・Note に残す
export default function RiskTool() {
  const doc = useToolDocument({
    tool: "risk",
    isValid: isRisks,
    initial: () => [newRisk(newId())],
    parse: parseRisks,
    fill: (risks) => (risks.length ? risks : [newRisk(newId())]),
  });
  const risks = doc.value;
  const rows = listEditor(doc.setValue, "risk");
  const written = risks.filter((risk) => risk.content.trim());

  const numberOf = (id: string) => risks.findIndex((risk) => risk.id === id) + 1;

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="重さの表" className="flex flex-col gap-1">
        <RiskHeatMap risks={written} numberOf={numberOf} onPick={rows.focus} />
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
            onClick={() => doc.setValue((current) => byWeight(current))}
            className="ml-auto"
          >
            <ArrowDownWideNarrow size={15} />
            重い順に並べる
          </Button>
          <LoadFromContent tool="risk" onLoad={doc.load} missing="リスクの表" />
          <ClearButton disabled={risks.length === 0} onClear={doc.clear} />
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
                  <label htmlFor={rows.inputId(risk.id)} className="text-xs text-muted-foreground">
                    リスク（起こりそうな困ったこと）
                  </label>
                  <RemoveButton
                    label={`${index + 1} 番のリスクを消す`}
                    title="このリスクを消す"
                    onClick={() => rows.remove(risk.id)}
                    className="-mt-1 -mr-2 ml-auto h-7"
                  />
                </div>
                <Field
                  label={<span className="sr-only">リスク</span>}
                  inputId={rows.inputId(risk.id)}
                  value={risk.content}
                  placeholder="例: 担当が 1 人しかおらず、休むと止まる"
                  onChange={(content) => rows.change(risk.id, { content })}
                />
              </div>
              <div className="grid grid-cols-[auto_auto_1fr_1fr] items-end gap-3">
                <Labeled label="起こりやすさ">
                  <Segmented
                    label="起こりやすさ"
                    value={risk.likelihood}
                    options={GRADES}
                    compact
                    onChange={(likelihood) => rows.change(risk.id, { likelihood })}
                  />
                </Labeled>
                <Labeled label="影響" title="起きたときの困り具合">
                  <Segmented
                    label="影響"
                    value={risk.impact}
                    options={GRADES}
                    compact
                    onChange={(impact) => rows.change(risk.id, { impact })}
                  />
                </Labeled>
                <SelectField
                  label="状態"
                  value={risk.status}
                  options={RISK_STATUSES}
                  onChange={(status) => rows.change(risk.id, { status })}
                />
                <Field label="担当" compact value={risk.owner} onChange={(owner) => rows.change(risk.id, { owner })} />
              </div>
              <Field
                label="対策（起こさない・起きても小さくする）"
                value={risk.response}
                onChange={(response) => rows.change(risk.id, { response })}
              />
            </div>
          );
        })}
        <Button variant="secondary" onClick={() => rows.append(newRisk(newId()))} className="self-start">
          <Plus size={15} />
          リスクを追加
        </Button>
      </section>

      <SaveToContent
        defaultTitle={fillTemplate("リスク管理表 {{日付}}")}
        markdown={() => riskMarkdown(risks, today())}
        source={doc.source}
        onSaved={doc.setSource}
        disabledReason={written.length === 0 ? "リスクを 1 つ以上書くと残せます" : ""}
      />
    </div>
  );
}

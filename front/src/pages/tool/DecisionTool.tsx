import { Plus, Trash2 } from "lucide-react";
import { twMerge } from "tailwind-merge";

import Button from "@/components/common/Button";
import { today } from "@/lib/date";
import { fillTemplate } from "@/pages/content/contentTemplates";
import {
  bestOf,
  CRITERIA_MAX,
  type Criterion,
  type Decision,
  decisionMarkdown,
  isDecision,
  namedCriteria,
  namedOptions,
  newDecision,
  OPTIONS_MAX,
  parseDecision,
  POINTS,
  totalOf,
} from "@/pages/tool/decision";
import LoadFromContent, { type ContentSource, isContentSource } from "@/pages/tool/LoadFromContent";
import SaveToContent from "@/pages/tool/SaveToContent";
import { ClearButton, Field } from "@/pages/tool/ToolParts";
import { newId, useDraft } from "@/pages/tool/useDraft";

const INPUT =
  "h-8 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20";

// 意思決定の表（FN1014）。選択肢と評価軸の表に重みと点を入れ、合計で比べて、選んだものと理由を Wiki・Note に残す
export default function DecisionTool() {
  const [decision, setDecision] = useDraft("decision", isDecision, () => newDecision(newId));
  // 読み込んだ元の Wiki・Note（上書きの先。FN1001-BR05）
  const [source, setSource] = useDraft("decision:source", isSourceOrNull, () => null);
  const load = (markdown: string, from: ContentSource | null) => {
    const loaded = parseDecision(markdown, newId);
    if (!loaded) {
      return null;
    }
    const value = loaded.value;
    setDecision({
      ...value,
      options: value.options.length ? value.options : newDecision(newId).options,
      criteria: value.criteria.length ? value.criteria : newDecision(newId).criteria,
    });
    setSource(from);
    return loaded.skipped;
  };

  const update = (patch: Partial<Decision>) => setDecision((current) => ({ ...current, ...patch }));
  const changeCriterion = (id: string, patch: Partial<Criterion>) =>
    setDecision((current) => ({
      ...current,
      criteria: current.criteria.map((criterion) => (criterion.id === id ? { ...criterion, ...patch } : criterion)),
    }));
  const setScore = (criterion: Criterion, optionId: string, text: string) => {
    const scores = { ...criterion.scores };
    if (text) {
      scores[optionId] = Number(text);
    } else {
      delete scores[optionId];
    }
    changeCriterion(criterion.id, { scores });
  };

  const best = bestOf(decision);
  const ready = namedOptions(decision).length >= 2 && namedCriteria(decision).length >= 1;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-64 flex-1">
          <Field
            label="決めること"
            value={decision.question}
            placeholder="例: 新しい勤怠のシステムをどれにするか"
            onChange={(question) => update({ question })}
          />
        </div>
        <LoadFromContent tool="decision" onLoad={load} missing="比べる表（評価軸・重みの列）" />
        <ClearButton
          disabled={false}
          onClear={() => {
            setDecision(newDecision(newId));
            setSource(null);
          }}
        />
      </div>

      <section aria-label="比べる表" className="flex flex-col gap-2">
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-1 text-sm">
            <thead>
              <tr>
                <th className="w-48 text-left text-xs font-normal text-muted-foreground">評価軸</th>
                <th className="w-20 text-left text-xs font-normal text-muted-foreground" title="5 がいちばん大事">
                  重み（1〜5）
                </th>
                {decision.options.map((option, index) => (
                  <th key={option.id} className="min-w-28 font-normal">
                    <div className="flex items-center gap-1">
                      <input
                        aria-label={`選択肢 ${index + 1}`}
                        value={option.name}
                        maxLength={40}
                        placeholder={`選択肢 ${index + 1}`}
                        onChange={(event) =>
                          update({
                            options: decision.options.map((item) =>
                              item.id === option.id ? { ...item, name: event.target.value } : item,
                            ),
                          })
                        }
                        className={twMerge(INPUT, "font-semibold")}
                      />
                      <button
                        type="button"
                        aria-label={`選択肢 ${index + 1} を消す`}
                        title="この選択肢を消す"
                        disabled={decision.options.length <= 2}
                        onClick={() =>
                          update({
                            options: decision.options.filter((item) => item.id !== option.id),
                            chosen: decision.chosen === option.id ? "" : decision.chosen,
                          })
                        }
                        className="shrink-0 rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-30"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </th>
                ))}
                <th className="w-10">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="選択肢を足す"
                    title={`選択肢を足す（${OPTIONS_MAX} つまで）`}
                    disabled={decision.options.length >= OPTIONS_MAX}
                    onClick={() => update({ options: [...decision.options, { id: newId(), name: "" }] })}
                  >
                    <Plus size={15} />
                  </Button>
                </th>
              </tr>
            </thead>
            <tbody>
              {decision.criteria.map((criterion, index) => (
                <tr key={criterion.id}>
                  <td>
                    <div className="flex items-center gap-1">
                      <input
                        aria-label={`評価軸 ${index + 1}`}
                        value={criterion.name}
                        maxLength={40}
                        placeholder="例: 費用"
                        onChange={(event) => changeCriterion(criterion.id, { name: event.target.value })}
                        className={INPUT}
                      />
                      <button
                        type="button"
                        aria-label={`評価軸 ${index + 1} を消す`}
                        title="この評価軸を消す"
                        disabled={decision.criteria.length <= 1}
                        onClick={() =>
                          update({ criteria: decision.criteria.filter((item) => item.id !== criterion.id) })
                        }
                        className="shrink-0 rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-30"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <input
                      aria-label={`${criterion.name || `評価軸 ${index + 1}`} の測り方`}
                      value={criterion.note ?? ""}
                      maxLength={100}
                      placeholder="測り方（任意。例: 月額の合計）"
                      onChange={(event) => changeCriterion(criterion.id, { note: event.target.value })}
                      className={twMerge(INPUT, "mt-1 h-7 text-xs")}
                    />
                  </td>
                  <td className="align-top">
                    <PointSelect
                      label={`${criterion.name || `評価軸 ${index + 1}`} の重み`}
                      value={criterion.weight}
                      onChange={(text) => changeCriterion(criterion.id, { weight: Number(text) || 3 })}
                    />
                  </td>
                  {decision.options.map((option, column) => (
                    <td key={option.id} className="align-top">
                      <PointSelect
                        label={`${option.name || `選択肢 ${column + 1}`} の ${criterion.name || `評価軸 ${index + 1}`} の点`}
                        value={criterion.scores[option.id]}
                        empty
                        onChange={(text) => setScore(criterion, option.id, text)}
                      />
                    </td>
                  ))}
                  <td />
                </tr>
              ))}
              <tr>
                <td className="px-1 text-sm font-semibold">合計</td>
                <td />
                {decision.options.map((option) => (
                  <td
                    key={option.id}
                    className={twMerge(
                      "rounded-md px-2 py-1 text-center text-sm font-semibold",
                      best.includes(option.id) ? "bg-brand text-white" : "text-muted-foreground",
                    )}
                  >
                    {totalOf(decision, option.id)}
                  </td>
                ))}
                <td />
              </tr>
            </tbody>
          </table>
        </div>
        <Button
          variant="secondary"
          className="self-start"
          disabled={decision.criteria.length >= CRITERIA_MAX}
          onClick={() => update({ criteria: [...decision.criteria, { id: newId(), name: "", weight: 3, scores: {} }] })}
        >
          <Plus size={15} />
          評価軸を足す
        </Button>
        <p className="text-xs text-muted-foreground">
          点は 1〜5（5 がいちばん良い）。合計 = 重み × 点 の和で、いちばん大きいものに色を付けます。数字は目安なので、最後は話し合って決めます
        </p>
      </section>

      {namedOptions(decision).length > 0 && (
        <section aria-label="選択肢のメモ" className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">選択肢のメモ</h2>
          {namedOptions(decision).map((option) => (
            <Field
              key={option.id}
              label={option.name}
              value={option.memo ?? ""}
              placeholder="良い点・気になる点・選ばなかったときの理由など"
              maxLength={2000}
              multiline
              onChange={(memo) =>
                update({ options: decision.options.map((item) => (item.id === option.id ? { ...item, memo } : item)) })
              }
            />
          ))}
        </section>
      )}

      <section aria-label="選んだもの" className="flex flex-col gap-3">
        <label className="flex max-w-xs flex-col gap-1 text-xs text-muted-foreground">
          選んだもの
          <select
            value={decision.chosen}
            onChange={(event) => update({ chosen: event.target.value })}
            className={INPUT}
          >
            <option value="">まだ決めていない</option>
            {namedOptions(decision).map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="選んだ理由（合計のほかに考えたこと・あきらめたこと）"
          value={decision.reason}
          maxLength={2000}
          multiline
          onChange={(reason) => update({ reason })}
        />
      </section>

      <SaveToContent
        defaultTitle={fillTemplate("意思決定 {{日付}}")}
        markdown={() => decisionMarkdown(decision, today())}
        source={source}
        onSaved={setSource}
        disabledReason={ready ? "" : "選択肢を 2 つ・評価軸を 1 つ以上書くと残せます"}
      />
    </div>
  );
}

// 1〜5 を選ぶ（empty なら「−」で付けていないことにできる）
function PointSelect({
  label,
  value,
  empty = false,
  onChange,
}: {
  label: string;
  value: number | undefined;
  empty?: boolean;
  onChange: (text: string) => void;
}) {
  return (
    <select aria-label={label} value={value ?? ""} onChange={(event) => onChange(event.target.value)} className={INPUT}>
      {empty && <option value="">−</option>}
      {POINTS.map((point) => (
        <option key={point} value={point}>
          {point}
        </option>
      ))}
    </select>
  );
}

function isSourceOrNull(value: unknown): value is ContentSource | null {
  return value === null || isContentSource(value);
}

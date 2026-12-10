import { Plus } from "lucide-react";

import Button from "@/components/common/Button";
import { today } from "@/lib/date";
import { fillTemplate } from "@/pages/content/contentTemplates";
import { listEditor } from "@/pages/tool/listEditor";
import LoadFromContent from "@/pages/tool/LoadFromContent";
import SaveToContent from "@/pages/tool/SaveToContent";
import {
  isStakeholders,
  type Level,
  namedOnly,
  newStakeholder,
  parseStakeholders,
  quadrantOf,
  stakeholderMarkdown,
} from "@/pages/tool/stakeholder";
import { StakeholderGrid } from "@/pages/tool/ToolDiagrams";
import { ClearButton, Field, Labeled, RemoveButton, Segmented } from "@/pages/tool/ToolParts";
import { newId } from "@/pages/tool/useDraft";
import { useToolDocument } from "@/pages/tool/useToolDocument";

const INVOLVEMENTS: { value: Level; label: string }[] = [
  { value: "high", label: "深い" },
  { value: "low", label: "浅い" },
];

const IMPACTS: { value: Level; label: string }[] = [
  { value: "high", label: "大きい" },
  { value: "low", label: "小さい" },
];

// ステークホルダー分析（FN1010）。関わる人を関わりの深さと影響の表に置き、人ごとの期待・気にしていることを書いて Wiki・Note に残す
export default function StakeholderTool() {
  const doc = useToolDocument({
    tool: "stakeholder",
    isValid: isStakeholders,
    initial: () => [newStakeholder(newId())],
    parse: parseStakeholders,
    fill: (people) => (people.length ? people : [newStakeholder(newId())]),
  });
  const people = doc.value;
  const rows = listEditor(doc.setValue, "stakeholder");
  const named = namedOnly(people);

  return (
    <div className="flex flex-col gap-6">
      <StakeholderGrid people={named} onPick={rows.focus} />

      <section aria-label="関わる人" className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold">関わる人・部署（{named.length} 件）</h2>
          <span className="ml-auto" />
          <LoadFromContent tool="stakeholder" onLoad={doc.load} missing="「関わる人」の表" />
          <ClearButton disabled={people.length === 0} onClear={doc.clear} />
        </div>
        {people.map((person, index) => (
          <div key={person.id} className="flex flex-col gap-3 rounded-lg border border-border p-4">
            <div className="flex items-start gap-2">
              <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
                <Field
                  label={`人・部署 ${index + 1}`}
                  inputId={rows.inputId(person.id)}
                  value={person.name}
                  placeholder="例: 営業部の山田さん"
                  onChange={(name) => rows.change(person.id, { name })}
                />
                <Field
                  label="役割"
                  value={person.role}
                  placeholder="例: 予算を決める・画面を使う"
                  onChange={(role) => rows.change(person.id, { role })}
                />
              </div>
              <RemoveButton
                label={`${person.name || `${index + 1} 件目`}を消す`}
                title="この人を消す"
                onClick={() => rows.remove(person.id)}
                className="mt-5"
              />
            </div>
            <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
              <Labeled
                label="関わりの深さ"
                title="この仕事で動いてもらうこと・この人の仕事が変わることがどれだけあるか"
              >
                <Segmented
                  label="関わり"
                  value={person.involvement}
                  options={INVOLVEMENTS}
                  onChange={(involvement) => rows.change(person.id, { involvement })}
                />
              </Labeled>
              <Labeled label="影響の大きさ" title="この人の判断・動きで、この仕事がどれだけ変わるか">
                <Segmented
                  label="影響"
                  value={person.impact}
                  options={IMPACTS}
                  onChange={(impact) => rows.change(person.id, { impact })}
                />
              </Labeled>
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
                onChange={(expectation) => rows.change(person.id, { expectation })}
              />
              <Field
                label="気にしていること"
                value={person.concern}
                onChange={(concern) => rows.change(person.id, { concern })}
              />
            </div>
          </div>
        ))}
        <Button variant="secondary" onClick={() => rows.append(newStakeholder(newId()))} className="self-start">
          <Plus size={15} />
          追加
        </Button>
      </section>

      <SaveToContent
        defaultTitle={fillTemplate("ステークホルダー分析 {{日付}}")}
        markdown={() => stakeholderMarkdown(people, today())}
        source={doc.source}
        onSaved={doc.setSource}
        disabledReason={named.length === 0 ? "人・部署を 1 人以上入れると残せます" : ""}
      />
    </div>
  );
}

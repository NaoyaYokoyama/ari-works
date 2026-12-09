import { useSearchParams } from "react-router-dom";
import { twMerge } from "tailwind-merge";

import { usePageTitle } from "@/app/tabs";
import Mermaid from "@/components/common/Mermaid";
import { today } from "@/lib/date";
import { bestOf, type Decision, isDecision, namedCriteria, namedOptions, totalOf } from "@/pages/tool/decision";
import { formatNo, isActive, isIssues, isOverdue, type Issue, ISSUE_STATUSES, ordered } from "@/pages/tool/issue";
import { isLogicTree, type LogicTree, treeMermaid } from "@/pages/tool/logicTree";
import { byWeight, isRisks, type Risk, scoreOf, SEVERITY_COLORS, SEVERITY_LABEL, severityOf } from "@/pages/tool/risk";
import { isStakeholders, namedOnly, type Stakeholder } from "@/pages/tool/stakeholder";
import { RiskHeatMap, StakeholderGrid } from "@/pages/tool/ToolDiagrams";
import { PRESENTABLE, type Presentable, TOOLS } from "@/pages/tool/toolList";
import { useDraftView } from "@/pages/tool/useDraft";


const VIEWS: Record<Presentable, () => React.JSX.Element> = {
  stakeholder: StakeholderView,
  logicTree: LogicTreeView,
  risk: RiskView,
  issue: IssueView,
  decision: DecisionView,
};

// 図だけを出す窓（FN1001-BR09）。画面共有で見せるため、入力欄を出さずに図を大きく出す。
// 書いている窓の書きかけを読むだけで、ここからは何も書き換えない（書いている窓が変えるとすぐ描き直す）
export default function ToolPresent() {
  const [params] = useSearchParams();
  const id = PRESENTABLE.find((item) => item === params.get("tool"));
  const tool = TOOLS.find((item) => item.id === id);
  usePageTitle(tool ? `${tool.label}（図）` : "図");
  if (!id || !tool) {
    return <p className="p-10 text-center text-muted-foreground">この道具には、図だけを出す窓がありません</p>;
  }
  const View = VIEWS[id];
  return (
    <main className="h-full overflow-auto">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-8 py-8">
        <View />
      </div>
    </main>
  );
}

function Title({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-3xl font-semibold">{children}</h1>
      {sub && <p className="text-base text-muted-foreground">{sub}</p>}
    </div>
  );
}

const empty = () => [];

function StakeholderView() {
  const people = useDraftView<Stakeholder[]>("stakeholder", isStakeholders, empty);
  return (
    <>
      <Title>関わる人</Title>
      <StakeholderGrid people={namedOnly(people)} large />
    </>
  );
}

function LogicTreeView() {
  const tree = useDraftView<LogicTree | null>(
    "logic-tree",
    (value): value is LogicTree | null => value === null || isLogicTree(value),
    () => null,
  );
  if (!tree || (!tree.question.trim() && !tree.lines.some((line) => line.text.trim()))) {
    return <p className="text-lg text-muted-foreground">問いと、分けたものを書くと図になります</p>;
  }
  return (
    <>
      <Title>{tree.question || "ロジックツリー"}</Title>
      {/* mermaid は描いた大きさを max-width で決めるので、窓の幅いっぱい（高さは画面に収まるまで）に広げる */}
      <div className="[&_svg]:h-auto [&_svg]:max-h-[75vh] [&_svg]:w-full [&_svg]:max-w-none!">
        <Mermaid chart={treeMermaid(tree)} />
      </div>
    </>
  );
}

function RiskView() {
  const risks = useDraftView<Risk[]>("risk", isRisks, empty);
  const written = risks.filter((risk) => risk.content.trim());
  const numberOf = (id: string) => risks.findIndex((risk) => risk.id === id) + 1;
  return (
    <>
      <Title sub="重さ = 起こりやすさ × 影響（高 3・中 2・低 1）">リスク</Title>
      <RiskHeatMap risks={written} numberOf={numberOf} large />
      <ol className="flex flex-col gap-2 text-lg">
        {byWeight(written).map((risk) => {
          const severity = severityOf(scoreOf(risk));
          return (
            <li key={risk.id} className="flex items-start gap-3">
              <span
                className={twMerge(
                  "shrink-0 rounded-md border px-2 text-base font-semibold",
                  SEVERITY_COLORS[severity],
                )}
              >
                {numberOf(risk.id)}. {SEVERITY_LABEL[severity]}
              </span>
              <span>
                {risk.content}
                {risk.response && <span className="ml-2 text-base text-muted-foreground">→ {risk.response}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </>
  );
}

function IssueView() {
  const issues = useDraftView<Issue[]>("issue", isIssues, empty);
  const now = today();
  const list = ordered(issues.filter((issue) => issue.content.trim()));
  const status = (issue: Issue) => ISSUE_STATUSES.find((item) => item.value === issue.status)?.label ?? "";
  return (
    <>
      <Title sub={`まだ動いているもの ${list.filter(isActive).length} 件`}>課題</Title>
      <table className="w-full border-collapse text-lg">
        <thead>
          <tr className="border-b border-border text-left text-base text-muted-foreground">
            <th className="py-2 pr-4 font-normal">No</th>
            <th className="py-2 pr-4 font-normal">課題</th>
            <th className="py-2 pr-4 font-normal">担当</th>
            <th className="py-2 pr-4 font-normal">期限</th>
            <th className="py-2 font-normal">状態</th>
          </tr>
        </thead>
        <tbody>
          {list.map((issue) => {
            const late = isOverdue(issue, now);
            return (
              <tr
                key={issue.id}
                className={twMerge(
                  "border-b border-border align-top",
                  late && "bg-destructive/5",
                  !isActive(issue) && "text-muted-foreground",
                )}
              >
                <td className="py-2 pr-4 font-mono">{formatNo(issue.no)}</td>
                <td className="py-2 pr-4">{issue.content}</td>
                <td className="py-2 pr-4">{issue.owner}</td>
                <td className={twMerge("py-2 pr-4 whitespace-nowrap", late && "font-semibold text-destructive")}>
                  {issue.due}
                  {late && "（期限切れ）"}
                </td>
                <td className="py-2 whitespace-nowrap">{status(issue)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

function DecisionView() {
  const decision = useDraftView<Decision | null>(
    "decision",
    (value): value is Decision | null => value === null || isDecision(value),
    () => null,
  );
  if (!decision) {
    return <p className="text-lg text-muted-foreground">選択肢と評価軸を書くと表になります</p>;
  }
  const options = namedOptions(decision);
  const criteria = namedCriteria(decision);
  const best = bestOf({ options, criteria });
  const chosen = options.find((option) => option.id === decision.chosen);
  return (
    <>
      <Title sub="点は 1〜5（5 がいちばん良い）。合計 = 重み × 点">{decision.question || "意思決定の表"}</Title>
      <table className="w-full border-collapse text-lg">
        <thead>
          <tr className="border-b border-border text-left">
            <th className="py-2 pr-4 text-base font-normal text-muted-foreground">評価軸</th>
            <th className="py-2 pr-4 text-base font-normal text-muted-foreground">重み</th>
            {options.map((option) => (
              <th key={option.id} className="py-2 pr-4 text-center font-semibold">
                {option.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {criteria.map((criterion) => (
            <tr key={criterion.id} className="border-b border-border">
              <td className="py-2 pr-4">
                {criterion.name}
                {criterion.note && <span className="block text-sm text-muted-foreground">{criterion.note}</span>}
              </td>
              <td className="py-2 pr-4">{criterion.weight}</td>
              {options.map((option) => (
                <td key={option.id} className="py-2 pr-4 text-center">
                  {criterion.scores[option.id] ?? "−"}
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <td className="py-3 pr-4 font-semibold">合計</td>
            <td />
            {options.map((option) => (
              <td key={option.id} className="py-3 pr-4 text-center">
                <span
                  className={twMerge(
                    "inline-block min-w-12 rounded-md px-2 py-0.5 font-semibold",
                    best.includes(option.id) ? "bg-brand text-white" : "text-muted-foreground",
                  )}
                >
                  {totalOf({ criteria }, option.id)}
                </span>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      {options.some((option) => option.memo?.trim()) && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(16rem,1fr))] gap-4">
          {options
            .filter((option) => option.memo?.trim())
            .map((option) => (
              <div key={option.id} className="rounded-lg border border-border p-4">
                <p className="text-lg font-semibold">{option.name}</p>
                <p className="mt-1 text-base whitespace-pre-wrap text-muted-foreground">{option.memo}</p>
              </div>
            ))}
        </div>
      )}
      {chosen && (
        <div className="flex flex-col gap-1 text-lg">
          <p>
            選んだもの: <span className="font-semibold">{chosen.name}</span>
          </p>
          {decision.reason && <p className="whitespace-pre-wrap text-muted-foreground">{decision.reason}</p>}
        </div>
      )}
    </>
  );
}

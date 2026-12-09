import { ArrowDownWideNarrow, Plus, Trash2 } from "lucide-react";
import { twMerge } from "tailwind-merge";

import { useApp } from "@/app/AppContext";
import Button from "@/components/common/Button";
import { today } from "@/lib/date";
import { fillTemplate } from "@/pages/content/contentTemplates";
import {
  formatNo,
  isActive,
  isIssues,
  isOverdue,
  type Issue,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  issueMarkdown,
  type IssueStatus,
  newIssue,
  nextNo,
  ordered,
  parseIssues,
  RESULT_MAX,
} from "@/pages/tool/issue";
import LoadFromContent, { type ContentSource, isContentSource } from "@/pages/tool/LoadFromContent";
import SaveToContent from "@/pages/tool/SaveToContent";
import { ClearButton, Field, Segmented } from "@/pages/tool/ToolParts";
import { newId, useDraft } from "@/pages/tool/useDraft";

const SELECT =
  "h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20";

// 課題管理表（FN1013）。決まっていないこと・困っていることを、担当と期限つきで解決まで追い、Wiki・Note に残す。
// 期限切れは赤くし、「未解決を上に並べる」で動いているものを期限の近い順に上へ
export default function IssueTool() {
  const now = today();
  // 起票した人には、ログインしている人の名前を入れる（直せる）
  const me = useApp().user?.displayName ?? "";
  const [issues, setIssues] = useDraft("issue", isIssues, () => [newIssue(newId(), 1, today(), me)]);
  // 読み込んだ元の Wiki・Note（上書きの先。FN1001-BR05）
  const [source, setSource] = useDraft("issue:source", isSourceOrNull, () => null);
  const load = (markdown: string, from: ContentSource | null) => {
    const loaded = parseIssues(markdown, newId);
    if (!loaded) {
      return null;
    }
    setIssues(loaded.value.length ? ordered(loaded.value) : [newIssue(newId(), 1, today(), me)]);
    setSource(from);
    return loaded.skipped;
  };
  const written = issues.filter((issue) => issue.content.trim());
  const active = written.filter(isActive).length;
  const overdue = written.filter((issue) => isOverdue(issue, now)).length;

  const change = (id: string, patch: Partial<Issue>) =>
    setIssues((current) => current.map((issue) => (issue.id === id ? { ...issue, ...patch } : issue)));

  const add = () => {
    const issue = newIssue(newId(), nextNo(issues), now, me);
    setIssues((current) => [...current, issue]);
    requestAnimationFrame(() => document.getElementById(`issue-${issue.id}`)?.focus());
  };

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="課題" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold">
            課題（{written.length} 件。まだ動いているもの {active} 件
            {overdue > 0 && <span className="text-destructive">、期限切れ {overdue} 件</span>}）
          </h2>
          <Button
            variant="ghost"
            size="sm"
            disabled={issues.length < 2}
            onClick={() => setIssues((current) => ordered(current))}
            className="ml-auto"
          >
            <ArrowDownWideNarrow size={15} />
            未解決を上に並べる
          </Button>
          <LoadFromContent tool="issue" onLoad={load} missing="課題の表" />
          <ClearButton
            disabled={issues.length === 0}
            onClear={() => {
              setIssues([newIssue(newId(), 1, today(), me)]);
              setSource(null);
            }}
          />
        </div>
        {issues.map((issue) => {
          const late = isOverdue(issue, now);
          return (
            <div
              key={issue.id}
              className={twMerge(
                "flex flex-col gap-3 rounded-lg border p-4",
                late ? "border-destructive/50 bg-destructive/5" : "border-border",
                !isActive(issue) && "opacity-70",
              )}
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <Field
                    label={
                      <span>
                        <span className="mr-2 font-mono text-sm font-semibold text-foreground">No {formatNo(issue.no)}</span>
                        課題（決まっていないこと・困っていること）
                      </span>
                    }
                    inputId={`issue-${issue.id}`}
                    value={issue.content}
                    placeholder="例: 本番の切り替えの日がまだ決まっていない"
                    onChange={(content) => change(issue.id, { content })}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`No ${formatNo(issue.no)} の課題を消す`}
                  title="この課題を消す"
                  onClick={() => setIssues((current) => current.filter((item) => item.id !== issue.id))}
                  className="mt-5"
                >
                  <Trash2 size={15} />
                </Button>
              </div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
                <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                  状態
                  <select
                    value={issue.status}
                    onChange={(event) => change(issue.id, { status: event.target.value as IssueStatus })}
                    className={SELECT}
                  >
                    {ISSUE_STATUSES.map((status) => (
                      <option key={status.value} value={status.value}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                  優先度
                  <Segmented
                    label="優先度"
                    value={issue.priority}
                    options={ISSUE_PRIORITIES}
                    onChange={(priority) => change(issue.id, { priority })}
                  />
                </div>
                <label className={twMerge("flex flex-col gap-1 text-xs", late ? "text-destructive" : "text-muted-foreground")}>
                  期限{late && "（期限切れ）"}
                  <input
                    type="date"
                    value={issue.due}
                    onChange={(event) => change(issue.id, { due: event.target.value })}
                    className={twMerge(SELECT, late && "border-destructive")}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                  起票日
                  <input
                    type="date"
                    value={issue.raisedOn}
                    onChange={(event) => change(issue.id, { raisedOn: event.target.value })}
                    className={SELECT}
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="起票した人" value={issue.raisedBy} onChange={(raisedBy) => change(issue.id, { raisedBy })} />
                <Field label="担当" value={issue.owner} onChange={(owner) => change(issue.id, { owner })} />
              </div>
              <Field
                label="対応・結果"
                value={issue.result}
                maxLength={RESULT_MAX}
                multiline
                onChange={(result) => change(issue.id, { result })}
              />
            </div>
          );
        })}
        <Button variant="secondary" onClick={add} className="self-start">
          <Plus size={15} />
          課題追加
        </Button>
        <p className="text-xs text-muted-foreground">
          解決のために動くことは、タスクにして追いかけます（Note・Wiki で行を選んで「タスクにする」）
        </p>
      </section>

      <SaveToContent
        defaultTitle={fillTemplate("課題管理表 {{日付}}")}
        markdown={() => issueMarkdown(issues, today())}
        source={source}
        onSaved={setSource}
        disabledReason={written.length === 0 ? "課題を 1 つ以上書くと残せます" : ""}
      />
    </div>
  );
}

function isSourceOrNull(value: unknown): value is ContentSource | null {
  return value === null || isContentSource(value);
}

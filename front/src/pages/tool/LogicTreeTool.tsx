import { Plus } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { twMerge } from "tailwind-merge";

import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Kbd from "@/components/common/Kbd";
import Mermaid from "@/components/common/Mermaid";
import { today } from "@/lib/date";
import { fillTemplate } from "@/pages/content/contentTemplates";
import LoadFromContent from "@/pages/tool/LoadFromContent";
import {
  DEPTH_MAX,
  isLogicTree,
  kindOf,
  type LogicTree,
  normalizeDepths,
  parseTree,
  TREE_KINDS,
  type TreeLine,
  treeMarkdown,
  treeMermaid,
} from "@/pages/tool/logicTree";
import SaveToContent from "@/pages/tool/SaveToContent";
import { ClearButton, CONTROL, Labeled, Segmented } from "@/pages/tool/ToolParts";
import { newId } from "@/pages/tool/useDraft";
import { useToolDocument } from "@/pages/tool/useToolDocument";

const emptyTree = (): LogicTree => ({ kind: "why", question: "", lines: [{ id: newId(), text: "", depth: 1 }] });

// ロジックツリー（FN1012）。問いを左に置き、箇条書きと同じキー（Enter・Tab・Shift+Tab）で右へ分けて書く。
// 図は mermaid で描き、Wiki・Note に残す（読み込み直して続きを書ける）
export default function LogicTreeTool() {
  const doc = useToolDocument({
    tool: "logicTree",
    isValid: isLogicTree,
    initial: emptyTree,
    parse: parseTree,
    fill: (tree) => (tree.lines.length ? tree : { ...tree, lines: emptyTree().lines }),
  });
  const tree = doc.value;
  const setTree = doc.setValue;
  const listRef = useRef<HTMLOListElement>(null);
  const kind = kindOf(tree.kind);
  const written = tree.lines.filter((line) => line.text.trim());

  // 描いた直後に移る行（速く打っても、次のキーが移った先の行に届くように描く前に決める）
  const pendingFocus = useRef<{ id: string; caret: "end" | "keep" } | null>(null);
  const focusLine = (id: string, caret: "end" | "keep" = "end") => {
    pendingFocus.current = { id, caret };
    // 並びが変わらないとき（上下に移るだけ）は描き直さないので、ここで移る
    moveFocus();
  };
  const moveFocus = () => {
    const pending = pendingFocus.current;
    const input = pending && listRef.current?.querySelector<HTMLInputElement>(`[data-line="${pending.id}"]`);
    if (!pending || !input) {
      return;
    }
    pendingFocus.current = null;
    input.focus();
    if (pending.caret === "end") {
      input.setSelectionRange(input.value.length, input.value.length);
    }
  };
  useLayoutEffect(moveFocus);

  const setLines = (update: (lines: TreeLine[]) => TreeLine[]) =>
    setTree((current) => ({ ...current, lines: normalizeDepths(update(current.lines)) }));

  const change = (id: string, patch: Partial<TreeLine>) =>
    setLines((lines) => lines.map((line) => (line.id === id ? { ...line, ...patch } : line)));

  const insertAfter = (index: number, depth: number) => {
    const line = { id: newId(), text: "", depth };
    setLines((lines) => [...lines.slice(0, index + 1), line, ...lines.slice(index + 1)]);
    focusLine(line.id);
  };

  // 行とその子（すぐ後ろの深い行）
  const subtreeEnd = (lines: TreeLine[], index: number) => {
    let end = index + 1;
    while (end < lines.length && lines[end].depth > lines[index].depth) {
      end += 1;
    }
    return end;
  };

  // 子もいっしょに段を変える
  const shift = (index: number, delta: number) =>
    setLines((lines) => {
      const end = subtreeEnd(lines, index);
      const target = lines[index].depth + delta;
      const deepest = Math.max(...lines.slice(index, end).map((line) => line.depth)) + delta;
      if (target < 1 || deepest > DEPTH_MAX || (delta > 0 && (index === 0 || lines[index - 1].depth < target - 1))) {
        return lines;
      }
      return lines.map((line, at) => (at >= index && at < end ? { ...line, depth: line.depth + delta } : line));
    });

  // 子もいっしょに、同じ段の前・後ろのものと入れ替える
  const move = (index: number, direction: -1 | 1) =>
    setLines((lines) => {
      const end = subtreeEnd(lines, index);
      const block = lines.slice(index, end);
      const depth = lines[index].depth;
      if (direction < 0) {
        let before = index - 1;
        while (before >= 0 && lines[before].depth > depth) {
          before -= 1;
        }
        if (before < 0 || lines[before].depth !== depth) {
          return lines;
        }
        return [...lines.slice(0, before), ...block, ...lines.slice(before, index), ...lines.slice(end)];
      }
      if (end >= lines.length || lines[end].depth !== depth) {
        return lines;
      }
      const nextEnd = subtreeEnd(lines, end);
      return [...lines.slice(0, index), ...lines.slice(end, nextEnd), ...block, ...lines.slice(nextEnd)];
    });

  const handleKey = (event: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    const line = tree.lines[index];
    if (event.nativeEvent.isComposing) {
      return;
    }
    let handled = true;
    if (event.key === "Enter") {
      // 子の後ろに、同じ段で足す
      insertAfter(subtreeEnd(tree.lines, index) - 1, line.depth);
    } else if (event.key === "Tab") {
      shift(index, event.shiftKey ? -1 : 1);
      focusLine(line.id, "keep");
    } else if (event.key === "ArrowUp" && event.altKey) {
      move(index, -1);
      focusLine(line.id, "keep");
    } else if (event.key === "ArrowDown" && event.altKey) {
      move(index, 1);
      focusLine(line.id, "keep");
    } else if (event.key === "ArrowUp" && tree.lines[index - 1]) {
      focusLine(tree.lines[index - 1].id);
    } else if (event.key === "ArrowDown" && tree.lines[index + 1]) {
      focusLine(tree.lines[index + 1].id);
    } else if (event.key === "Backspace" && line.text === "" && tree.lines.length > 1) {
      setLines((lines) => lines.filter((item) => item.id !== line.id));
      focusLine((tree.lines[index - 1] ?? tree.lines[index + 1]).id);
    } else {
      handled = false;
    }
    if (handled) {
      event.preventDefault();
      event.stopPropagation();
    }
  };


  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-3">
        <Labeled label="種類" className="shrink-0">
          <Segmented
            label="種類"
            value={tree.kind}
            options={TREE_KINDS.map((item) => ({ value: item.value, label: item.label }))}
            onChange={(value) => setTree((current) => ({ ...current, kind: value }))}
          />
        </Labeled>
        <span className="pb-2 text-xs text-muted-foreground">{kind.hint}</span>
        <span className="ml-auto" />
        <LoadFromContent tool="logicTree" onLoad={doc.load} missing="「## 木」の箇条書き" />
        <ClearButton disabled={!tree.question && written.length === 0} onClear={doc.clear} />
      </div>

      <section aria-label="書く" className="flex flex-col gap-2">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          問い（いちばん左。{kind.description}）
          <Input
            value={tree.question}
            maxLength={200}
            placeholder={
              tree.kind === "why" ? "例: 問い合わせが減ったのはなぜ" : tree.kind === "how" ? "例: 残業を減らすには" : "例: 1 か月の費用の中身"
            }
            onChange={(event) => setTree((current) => ({ ...current, question: event.target.value }))}
            onKeyDown={(event) => {
              if ((event.key === "Enter" || event.key === "ArrowDown") && !event.nativeEvent.isComposing && tree.lines[0]) {
                event.preventDefault();
                focusLine(tree.lines[0].id);
              }
            }}
          />
        </label>
        <ol ref={listRef} className="flex flex-col gap-1">
          {tree.lines.map((line, index) => (
            <li key={line.id} className="flex items-center gap-1.5" style={{ paddingLeft: (line.depth - 1) * 24 }}>
              <span className="w-4 shrink-0 text-center text-muted-foreground">└</span>
              <input
                data-line={line.id}
                aria-label={`${line.depth} 段目`}
                value={line.text}
                maxLength={200}
                placeholder={index === 0 ? "分けたもの（Enter で次・Tab で右へ）" : ""}
                onChange={(event) => change(line.id, { text: event.target.value })}
                onKeyDown={(event) => handleKey(event, index)}
                className={twMerge(CONTROL, "min-w-0 flex-1 px-2.5")}
              />
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => insertAfter(tree.lines.length - 1, tree.lines[tree.lines.length - 1]?.depth ?? 1)}
          >
            <Plus size={14} />
            行を追加
          </Button>
          <p className="text-xs text-muted-foreground">
            <Kbd>Enter</Kbd> で次の行、<Kbd>Tab</Kbd>・<Kbd>Shift+Tab</Kbd> で右へ・左へ（子もいっしょに）、
            <Kbd>Alt+↑↓</Kbd> で並べ替え、空の行で <Kbd>Backspace</Kbd> を押すと消えます。{DEPTH_MAX} 段まで
          </p>
        </div>
      </section>

      <section aria-label="図" className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">図</h2>
        <div className="overflow-x-auto rounded-lg border border-border p-4">
          {tree.question.trim() || written.length ? (
            <Mermaid chart={treeMermaid(tree)} />
          ) : (
            <p className="text-sm text-muted-foreground">問いと、分けたものを書くと図になります</p>
          )}
        </div>
      </section>

      <SaveToContent
        defaultTitle={fillTemplate("ロジックツリー {{日付}}")}
        markdown={() => treeMarkdown(tree, today())}
        source={doc.source}
        onSaved={doc.setSource}
        disabledReason={!tree.question.trim() ? "問いを書くと残せます" : ""}
      />
    </div>
  );
}

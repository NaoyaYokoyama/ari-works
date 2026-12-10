import { ChevronRight, Folder, FolderRoot } from "lucide-react";
import { useState } from "react";
import { twMerge } from "tailwind-merge";

import Button from "@/components/common/Button";
import { ancestors, type Tree } from "@/pages/content/contentTree";

// 作る場所（FN0401-BR19・FN0403-BR12）。「一番上 › 議事録 › 2026」のように出し、「変更」でフォルダの木から選ぶ。
// Note・Wiki を作るとき・フォルダを作るとき・プロジェクトを始める（FN1015）で使う。hidden のフォルダ（と中）は選べない
export default function PlaceField({
  tree,
  folderId,
  picking,
  onPick,
  onChoose,
  hidden = [],
}: {
  tree: Tree;
  folderId: string;
  picking: boolean;
  onPick: () => void;
  onChoose: (folderId: string) => void;
  hidden?: string[];
}) {
  const names = ancestors(tree, folderId)
    .reverse()
    .map((id) => tree.folders.get(id)?.name ?? "");
  return (
    <div className="mb-4">
      <p className="mb-1.5 text-sm font-medium" id="content-place-label">
        作る場所
      </p>
      <div className="flex items-center gap-2">
        <p
          aria-labelledby="content-place-label"
          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md border border-border bg-muted/40 px-3 py-1.5 text-sm"
        >
          <Folder size={15} className="shrink-0 text-muted-foreground" />
          <span className="truncate" title={["一番上", ...names].join(" › ")}>
            {["一番上", ...names].join(" › ")}
          </span>
        </p>
        <Button variant="secondary" size="sm" aria-expanded={picking} onClick={onPick}>
          変更
        </Button>
      </div>
      {picking && <PlacePicker key={folderId} tree={tree} initial={folderId} hidden={hidden} onChoose={onChoose} />}
    </div>
  );
}

// 作る場所を選ぶ一覧。パンくずで上へ戻り、フォルダを押すと中へ入る。「ここに作る」で決める
function PlacePicker({
  tree,
  initial,
  hidden,
  onChoose,
}: {
  tree: Tree;
  initial: string;
  hidden: string[];
  onChoose: (folderId: string) => void;
}) {
  const [current, setCurrent] = useState(initial);
  const crumbs = ancestors(tree, current).reverse();
  const children = (tree.childFolders.get(current) ?? []).filter((folder) => !hidden.includes(folder.folderId));
  return (
    <div className="mt-2 rounded-md border border-border text-sm">
      <nav aria-label="選んでいる場所" className="flex flex-wrap items-center gap-0.5 border-b border-border px-2 py-1.5 text-xs">
        <button
          type="button"
          className={twMerge("flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-accent", !current && "font-medium")}
          onClick={() => setCurrent("")}
        >
          <FolderRoot size={13} />
          一番上
        </button>
        {crumbs.map((id, index) => (
          <span key={id} className="flex items-center gap-0.5">
            <ChevronRight size={12} className="text-muted-foreground" />
            <button
              type="button"
              className={twMerge("rounded px-1.5 py-0.5 hover:bg-accent", index === crumbs.length - 1 && "font-medium")}
              onClick={() => setCurrent(id)}
            >
              {tree.folders.get(id)?.name}
            </button>
          </span>
        ))}
      </nav>
      <ul aria-label="中のフォルダ" className="max-h-48 overflow-y-auto p-1">
        {children.length === 0 ? (
          <li className="px-2 py-1.5 text-xs text-muted-foreground">中にフォルダはありません</li>
        ) : (
          children.map((folder) => (
            <li key={folder.folderId}>
              <button
                type="button"
                className="flex h-8 w-full items-center gap-2 rounded px-2 text-left hover:bg-accent"
                onClick={() => setCurrent(folder.folderId)}
              >
                <Folder size={15} className="shrink-0 text-muted-foreground" />
                <span className="truncate">{folder.name}</span>
                <ChevronRight size={14} className="ml-auto shrink-0 text-muted-foreground" />
              </button>
            </li>
          ))
        )}
      </ul>
      <div className="flex justify-end border-t border-border px-2 py-1.5">
        <Button size="sm" onClick={() => onChoose(current)}>
          ここに作る
        </Button>
      </div>
    </div>
  );
}

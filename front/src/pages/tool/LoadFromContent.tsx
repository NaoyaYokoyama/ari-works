import { ClipboardPaste, FileInput, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { getContentFolders } from "@/api/contentFolder";
import { getToolPages, type ToolName } from "@/api/tool";
import { useApp } from "@/app/AppContext";
import Button from "@/components/common/Button";
import Dialog from "@/components/common/Dialog";
import Input from "@/components/common/Input";
import Spinner from "@/components/common/Spinner";
import { errorMessage, formatRelative, normalizeText } from "@/lib/format";
import { type ContentItem, type ContentKind, NOTE, WIKI } from "@/pages/content/contentKinds";
import type { ContentFolders } from "@/types/contentFolder";

// 道具で作って Wiki・Note に残したページ（読み込んだ元。上書き保存の先）
export type ContentSource = {
  kind: "wiki" | "note";
  id: string;
  title: string;
  updatedAt: string;
};

export function isContentSource(value: unknown): value is ContentSource {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const source = value as Record<string, unknown>;
  return (
    (source.kind === "wiki" || source.kind === "note") &&
    ["id", "title", "updatedAt"].every((key) => typeof source[key] === "string")
  );
}

// Note・Wiki の ID → 入っているフォルダの場所（「親 / 子」。一番上なら無し）。同じ名前のページを見分けるため
function folderPaths(data: ContentFolders) {
  const byId = new Map(data.folders.map((folder) => [folder.folderId, folder]));
  const pathOf = (folderId: string) => {
    const names: string[] = [];
    for (let current = byId.get(folderId); current; current = byId.get(current.parentId)) {
      names.unshift(current.name);
    }
    return names.join(" / ");
  };
  return new Map(data.items.map((item) => [item.itemId, pathOf(item.folderId)]));
}

export const kindOf = (source: Pick<ContentSource, "kind">): ContentKind => (source.kind === "wiki" ? WIKI : NOTE);

type Props = {
  // どの道具か（その道具の形のページだけを出す）
  tool: ToolName;
  // 読み込んだ本文を道具の形にする。正しく読めなかった行の数を返す。読めなければ null（道具の表が見つからない）。
  // source は読み込んだ Wiki・Note（上書きの先）。貼り付けたときは null（新しく残す）
  onLoad: (markdown: string, source: ContentSource | null) => number | null;
  // 読めなかったときの一言（どんな表が要るか）
  missing: string;
};

// 前に残した Wiki・Note を道具に読み込み直す（FN1001-BR05）。直したら同じページに上書きできる
export default function LoadFromContent({ tool, onLoad, missing }: Props) {
  const { showMessage } = useApp();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<{ kind: ContentKind; item: ContentItem; folder: string }[] | null>(null);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(false);
  // Markdown を貼って読み込む（ARI Frame の記事の見本・Excel などで書いた表から始める）
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState("");

  const loadedMessage = (name: string, skipped: number) =>
    showMessage(
      skipped ? "error" : "info",
      skipped ? `${name}を読み込みました。${skipped} 行、正しく読み込めない部分がありました` : `${name}を読み込みました`,
    );

  const loadPasted = () => {
    const skipped = onLoad(pasted, null);
    if (skipped === null) {
      showMessage("error", `貼った文に${missing}が見つかりませんでした`);
      return;
    }
    loadedMessage("貼った文", skipped);
    setPasteOpen(false);
    setPasted("");
  };

  useEffect(() => {
    if (!open) {
      return;
    }
    let active = true;
    setItems(null);
    Promise.all([getToolPages(tool), getContentFolders("wiki"), getContentFolders("note")])
      .then(([pages, wikiFolders, noteFolders]) => {
        if (active) {
          const paths = { wiki: folderPaths(wikiFolders), note: folderPaths(noteFolders) };
          setItems(
            pages.map(({ kind, ...item }) => ({
              kind: kind === "wiki" ? WIKI : NOTE,
              item,
              folder: paths[kind].get(item.id) ?? "",
            })),
          );
        }
      })
      .catch((error: unknown) => {
        showMessage("error", errorMessage(error, "一覧を読めませんでした"));
        setOpen(false);
      });
    return () => {
      active = false;
    };
  }, [open, tool, showMessage]);

  const shown = useMemo(() => {
    const word = normalizeText(filter.trim());
    return (items ?? []).filter(
      ({ item, folder }) => !word || normalizeText(`${item.title} ${folder}`).includes(word),
    );
  }, [items, filter]);

  const pick = async (kind: ContentKind, item: ContentItem) => {
    setLoading(true);
    try {
      const detail = await kind.get(item.id);
      const source: ContentSource = { kind: kind.kind, id: detail.id, title: detail.title, updatedAt: detail.updatedAt };
      const skipped = onLoad(detail.content, source);
      if (skipped !== null) {
        loadedMessage(`${kind.label}「${detail.title}」`, skipped);
        setOpen(false);
        setFilter("");
      } else {
        showMessage("error", `「${detail.title}」には${missing}が見つかりませんでした`);
      }
    } catch (error) {
      showMessage("error", errorMessage(error, "読み込めませんでした"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <FileInput size={15} />
        Wiki・Note から読み込む
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setPasteOpen(true)}>
        <ClipboardPaste size={15} />
        貼って読み込む
      </Button>
      <Dialog
        open={pasteOpen}
        title="Markdown を貼って読み込む"
        description={`同じ形の Markdown（${missing}）を貼ると、道具に読み込みます。ARI\u00a0Frame の記事の見本や、ほかで書いた表から始められます。今書いているものは置き換わり、残すときは新しいページになります`}
        onClose={() => setPasteOpen(false)}
        className="max-w-2xl"
      >
        <div className="flex flex-col gap-3">
          <textarea
            autoFocus
            aria-label="読み込む Markdown"
            value={pasted}
            onChange={(event) => setPasted(event.target.value)}
            placeholder="ここに貼る（Ctrl+V）"
            className="h-72 w-full resize-y rounded-md border border-border bg-background p-2 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPasteOpen(false)}>
              やめる
            </Button>
            <Button onClick={loadPasted} disabled={!pasted.trim()}>
              読み込む
            </Button>
          </div>
        </div>
      </Dialog>
      <Dialog
        open={open}
        title="Wiki・Note から読み込む"
        description="この道具で残した形のページ（Wiki は全員の、Note は自分の）だけを出します。選ぶと続きから直せます。今書いているものは置き換わります"
        onClose={() => setOpen(false)}
        className="max-w-lg"
      >
        <div className="flex flex-col gap-2">
          <div className="relative">
            <Search size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              aria-label="タイトルで絞り込み"
              placeholder="タイトルで絞り込み"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing && shown[0]) {
                  event.preventDefault();
                  void pick(shown[0].kind, shown[0].item);
                }
              }}
              className="w-full pl-8"
            />
          </div>
          <div className="h-80 overflow-y-auto rounded-md border border-border">
            {items === null || loading ? (
              <div className="flex h-full items-center justify-center">
                <Spinner />
              </div>
            ) : shown.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                {items.length === 0 ? "この道具で残したページはまだありません" : "見つかりません"}
              </p>
            ) : (
              <ul>
                {shown.map(({ kind, item, folder }) => (
                  <li key={`${kind.kind}:${item.id}`}>
                    <button
                      type="button"
                      onClick={() => void pick(kind, item)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                    >
                      <kind.icon size={14} className="shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">
                        {item.title}
                        {folder && <span className="ml-2 text-xs text-muted-foreground">{folder}</span>}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {kind.label}・{formatRelative(item.updatedAt)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
}

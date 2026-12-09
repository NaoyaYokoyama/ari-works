import { ExternalLink, FolderPlus, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { createContentFolder, getContentFolders, moveToContentFolder } from "@/api/contentFolder";
import { useApp } from "@/app/AppContext";
import { useGuardedNavigate } from "@/app/useGuardedNavigate";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Spinner from "@/components/common/Spinner";
import { ariLinkTarget } from "@/lib/ariLink";
import { errorMessage } from "@/lib/format";
import { WIKI } from "@/pages/content/contentKinds";
import { fillTemplate, TEMPLATE_FOLDER } from "@/pages/content/contentTemplates";
import type { ContentFolders } from "@/types/contentFolder";

// 「テンプレート」の中の、写すページを入れるフォルダ（サーバーの service/content_template.rs の PROJECT_FOLDER）
const PROJECT_FOLDER = "プロジェクト";
// フォルダの名前・Wiki のタイトルの上限
const NAME_MAX = 25;

type Template = { id: string; title: string };

// 本文・タイトルの {{プロジェクト}} をプロジェクトの名前に、{{日付}} などを今日にする
const fill = (text: string, project: string) => fillTemplate(text.replaceAll("{{プロジェクト}}", project));

// フォルダの場所（「親 / 子」）。「テンプレート」の中は出さない
function folderChoices(data: ContentFolders) {
  const byId = new Map(data.folders.map((folder) => [folder.folderId, folder]));
  const pathOf = (folderId: string): string[] | null => {
    const names: string[] = [];
    let current = byId.get(folderId);
    while (current) {
      names.unshift(current.name);
      if (!current.parentId) {
        return current.name === TEMPLATE_FOLDER ? null : names;
      }
      current = byId.get(current.parentId);
    }
    return names;
  };
  return data.folders
    .map((folder) => ({ id: folder.folderId, path: pathOf(folder.folderId) }))
    .filter((item): item is { id: string; path: string[] } => item.path !== null)
    .map((item) => ({ id: item.id, label: item.path.join(" / ") }))
    .sort((a, b) => a.label.localeCompare(b.label, "ja"));
}

// プロジェクトを始める（FN1015）。プロジェクトの名前の Wiki のフォルダを作り、
// 「テンプレート」→「プロジェクト」フォルダの Wiki をまとめて写す。写すページはそのフォルダの中を直せば変わる（だれでも直せる）
export default function ProjectStartTool() {
  const { showMessage } = useApp();
  const navigate = useGuardedNavigate();
  const [data, setData] = useState<ContentFolders | null>(null);
  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [templateFolderId, setTemplateFolderId] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ name: string; firstId: string } | null>(null);

  const reload = useCallback(async () => {
    setTemplates(null);
    try {
      const folders = await getContentFolders("wiki");
      setData(folders);
      const top = folders.folders.find((folder) => folder.parentId === "" && folder.name === TEMPLATE_FOLDER);
      const project = top && folders.folders.find((folder) => folder.parentId === top.folderId && folder.name === PROJECT_FOLDER);
      setTemplateFolderId(project?.folderId ?? "");
      if (!project) {
        setTemplates([]);
        return;
      }
      const ids = folders.items.filter((item) => item.folderId === project.folderId).map((item) => item.itemId);
      const details = await Promise.all(ids.map((id) => WIKI.get(id)));
      const list = details
        .map((detail) => ({ id: detail.id, title: detail.title }))
        .sort((a, b) => a.title.localeCompare(b.title, "ja"));
      setTemplates(list);
      setPicked(new Set(list.map((item) => item.id)));
    } catch (error) {
      showMessage("error", errorMessage(error, "テンプレートを読めませんでした"));
      setTemplates([]);
    }
  }, [showMessage]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const choices = useMemo(() => (data ? folderChoices(data) : []), [data]);

  const openWiki = (id: string) => {
    const target = ariLinkTarget({ kind: "wiki", id });
    navigate(target.path, { state: target.state });
  };

  // 「テンプレート」→「プロジェクト」フォルダが無いとき（消したとき）に作り直す。中は空なので、使うページを入れてもらう
  const makeTemplateFolder = async () => {
    try {
      const folders = data ?? (await getContentFolders("wiki"));
      let top = folders.folders.find((folder) => folder.parentId === "" && folder.name === TEMPLATE_FOLDER)?.folderId;
      if (!top) {
        top = (await createContentFolder("wiki", "", TEMPLATE_FOLDER)).data.folderId;
      }
      await createContentFolder("wiki", top, PROJECT_FOLDER);
      showMessage("info", `Wiki の「${TEMPLATE_FOLDER}」→「${PROJECT_FOLDER}」フォルダを作りました。写したいページを入れてください`);
      await reload();
    } catch (error) {
      showMessage("error", errorMessage(error, "フォルダを作れませんでした"));
    }
  };

  const start = async () => {
    const project = name.trim();
    const chosen = (templates ?? []).filter((item) => picked.has(item.id));
    if (!project || chosen.length === 0) {
      return;
    }
    setBusy(true);
    const ids: string[] = [];
    try {
      const folderId = (await createContentFolder("wiki", parentId, project)).data.folderId;
      for (const template of chosen) {
        const detail = await WIKI.get(template.id);
        const title = [...fill(detail.title, project)].slice(0, NAME_MAX).join("");
        const page = await WIKI.create(title);
        await WIKI.update(page.id, title, fill(detail.content, project), page.updatedAt);
        ids.push(page.id);
      }
      await moveToContentFolder("wiki", [], ids, folderId);
      setCreated({ name: project, firstId: ids[0] });
      setName("");
      showMessage("info", `Wiki にフォルダ「${project}」を作り、${ids.length} ページを入れました`);
    } catch (error) {
      showMessage(
        "error",
        errorMessage(error, ids.length ? `${ids.length} ページを作ったところで止まりました` : "作れませんでした"),
      );
    } finally {
      setBusy(false);
    }
  };

  if (templates === null) {
    return (
      <div className="flex justify-center p-10">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="プロジェクト" className="flex flex-col gap-3">
        <label className="flex max-w-md flex-col gap-1 text-xs text-muted-foreground">
          プロジェクトの名前（Wiki のフォルダの名前になります。{NAME_MAX} 文字まで）
          <Input
            value={name}
            maxLength={NAME_MAX}
            placeholder="例: 勤怠システムの入れ替え"
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="flex max-w-md flex-col gap-1 text-xs text-muted-foreground">
          作る場所
          <select
            value={parentId}
            onChange={(event) => setParentId(event.target.value)}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
          >
            <option value="">Wiki の一番上</option>
            {choices.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.label}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section aria-label="入れるページ" className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold">入れるページ</h2>
          <Button variant="ghost" size="sm" onClick={() => void reload()} className="ml-auto">
            <RefreshCw size={14} />
            読み直す
          </Button>
        </div>
        {!templateFolderId ? (
          <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            Wiki の「{TEMPLATE_FOLDER}」→「{PROJECT_FOLDER}」フォルダがありません。フォルダを作り、写したいページを入れると使えます
            <Button variant="secondary" size="sm" onClick={() => void makeTemplateFolder()}>
              <FolderPlus size={15} />
              フォルダを作る
            </Button>
          </div>
        ) : templates.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            Wiki の「{TEMPLATE_FOLDER}」→「{PROJECT_FOLDER}」フォルダにページがありません。写したいページを入れてください
          </p>
        ) : (
          <ul className="flex flex-col rounded-lg border border-border">
            {templates.map((template) => (
              <li key={template.id} className="flex items-center gap-2 border-b border-border px-3 py-2 last:border-b-0">
                <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={picked.has(template.id)}
                    onChange={(event) =>
                      setPicked((current) => {
                        const next = new Set(current);
                        if (event.target.checked) {
                          next.add(template.id);
                        } else {
                          next.delete(template.id);
                        }
                        return next;
                      })
                    }
                  />
                  <span className="truncate">{template.title}</span>
                </label>
                <Button variant="ghost" size="sm" onClick={() => openWiki(template.id)} title="このテンプレートを開いて直す">
                  <ExternalLink size={14} />
                  直す
                </Button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">
          入れるページは、Wiki の「{TEMPLATE_FOLDER}」→「{PROJECT_FOLDER}」フォルダのページです。そこでページを足す・消す・書き換えると、ここで入れるものが変わります（Wiki なので全員の分が変わります）。本文の {"{{プロジェクト}}"} はプロジェクトの名前に、{"{{日付}}"} は今日になります
        </p>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void start()} disabled={busy || !name.trim() || picked.size === 0 || !templates.length}>
          <FolderPlus size={15} />
          {busy ? "作っています…" : "プロジェクトを始める"}
        </Button>
        {created && (
          <Button variant="ghost" onClick={() => openWiki(created.firstId)}>
            <ExternalLink size={15} />
            「{created.name}」を Wiki で開く
          </Button>
        )}
      </div>
    </div>
  );
}

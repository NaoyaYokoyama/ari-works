import { BookOpen, Check, Copy, NotebookPen, Save } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { HttpError } from "@/api/client";
import { useApp } from "@/app/AppContext";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import { errorMessage } from "@/lib/format";
import { type ContentKind, NOTE, WIKI } from "@/pages/content/contentKinds";
import { type ContentSource, kindOf } from "@/pages/tool/LoadFromContent";

type Props = {
  defaultTitle: string;
  // 残す本文（Markdown）
  markdown: () => string;
  // 残せないときの理由（空なら残せる）
  disabledReason: string;
  // 読み込んだ元のページ（あれば上書きできる）
  source: ContentSource | null;
  onSaved: (source: ContentSource) => void;
};

// 道具で作ったものを Wiki・Note に残す（FN1001-BR03・BR05）。新しいページを作るか、読み込んだ元のページに上書きする
export default function SaveToContent({ defaultTitle, markdown, disabledReason, source, onSaved }: Props) {
  const { showMessage } = useApp();
  const navigate = useNavigate();
  const [title, setTitle] = useState(defaultTitle);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  // 元のページがほかで直されていた（もう一度押すと上書き）
  const [conflict, setConflict] = useState(false);

  const open = (kind: ContentKind, id: string) => navigate(`/${kind.kind}`, { state: { [kind.stateKey]: id } });

  const saveNew = async (kind: ContentKind) => {
    const name = title.trim();
    if (!name || saving || disabledReason) {
      return;
    }
    setSaving(true);
    try {
      const created = await kind.create(name);
      const { data } = await kind.update(created.id, name, markdown(), created.updatedAt);
      onSaved({ kind: kind.kind, id: created.id, title: name, updatedAt: data.updatedAt });
      showMessage("info", `${kind.label}「${name}」に残しました`);
      open(kind, created.id);
    } catch (e) {
      showMessage("error", errorMessage(e, `${kind.label} に残せませんでした`));
      setSaving(false);
    }
  };

  const overwrite = async () => {
    if (!source || saving || disabledReason) {
      return;
    }
    const kind = kindOf(source);
    setSaving(true);
    try {
      const { data } = await kind.update(source.id, source.title, markdown(), source.updatedAt, conflict);
      onSaved({ ...source, updatedAt: data.updatedAt });
      setConflict(false);
      showMessage("info", `${kind.label}「${source.title}」に上書きしました`);
    } catch (e) {
      if (e instanceof HttpError && e.status === 409) {
        setConflict(true);
        showMessage("error", "読み込んだあとに、ほかでこのページが直されています。もう一度押すと上書きします");
      } else {
        showMessage("error", errorMessage(e, "上書きできませんでした"));
      }
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(markdown());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      showMessage("error", "コピーできませんでした");
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <h2 className="text-sm font-semibold">残す</h2>
      {source && (
        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={saving || !!disabledReason} onClick={() => void overwrite()}>
            <Save size={15} />
            {conflict ? "それでも上書きする" : `「${source.title}」に上書き`}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => open(kindOf(source), source.id)}>
            {kindOf(source).label} で開く
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-56 flex-1 flex-col gap-1 text-xs text-muted-foreground">
          {source ? "新しいページとして残すときのタイトル" : "タイトル"}
          <Input value={title} maxLength={WIKI.createMaxLength} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <Button
          variant={source ? "secondary" : "primary"}
          disabled={!title.trim() || saving || !!disabledReason}
          onClick={() => void saveNew(WIKI)}
        >
          <BookOpen size={15} />
          Wiki に残す
        </Button>
        <Button
          variant="secondary"
          disabled={!title.trim() || saving || !!disabledReason}
          onClick={() => void saveNew(NOTE)}
        >
          <NotebookPen size={15} />
          Note に残す
        </Button>
        <Button variant="ghost" disabled={!!disabledReason} onClick={() => void copy()}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? "コピーしました" : "Markdown をコピー"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {disabledReason ||
          (source
            ? "上書きすると、そのページの本文はここで作ったものに置き換わります（前の版は変更履歴に残ります）"
            : "新しいページを作ります。あとで直すときは、上の「Wiki・Note から読み込む」で読み込み直せます（Wiki は全員で見られ、Note は自分だけです）")}
      </p>
    </div>
  );
}

import { useEffect, useState } from "react";

import Button from "@/components/common/Button";
import Dialog from "@/components/common/Dialog";
import Input from "@/components/common/Input";
import type { Tree } from "@/pages/content/contentTree";
import PlaceField from "@/pages/content/PlaceField";

const MAX_LENGTH = 25;

type Props = {
  // null なら閉じている。place は作るときの場所（はじめに選んでおくフォルダ。空なら一番上。FN0403-BR12）
  open: { title: string; description?: string; initial: string; submitLabel: string; place?: string } | null;
  // フォルダの木（作る場所を選ぶため）
  tree: Tree;
  onClose: () => void;
  // 成功したら閉じる。失敗したらエラー文言を返す。parentId は選んだ作る場所（名前の変更では使わない）
  onSubmit: (name: string, parentId: string) => Promise<string | null>;
};

// Note・Wiki のフォルダの名前（作成・名前の変更。FN0403）
export default function FolderNameDialog({ open, tree, onClose, onSubmit }: Props) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [parentId, setParentId] = useState("");
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (open) {
      setName(open.initial);
      setError("");
      setSaving(false);
      setParentId(open.place ?? "");
      setPicking(false);
    }
  }, [open]);

  const trimmed = name.trim();

  const submit = async () => {
    if (!trimmed || saving) {
      return;
    }
    setSaving(true);
    const message = await onSubmit(trimmed, parentId);
    if (message) {
      setError(message);
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={!!open}
      title={open?.title ?? ""}
      description={open?.description}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            キャンセル
          </Button>
          <Button disabled={!trimmed || saving} onClick={submit}>
            {open?.submitLabel}
          </Button>
        </>
      }
    >
      {open?.place !== undefined && (
        <PlaceField
          tree={tree}
          folderId={parentId}
          picking={picking}
          onPick={() => setPicking((current) => !current)}
          onChoose={(next) => {
            setParentId(next);
            setPicking(false);
          }}
        />
      )}
      <label className="mb-1.5 block text-sm font-medium" htmlFor="content-folder-name">
        フォルダの名前
      </label>
      <Input
        id="content-folder-name"
        autoFocus
        value={name}
        maxLength={MAX_LENGTH}
        onChange={(e) => {
          setName(e.target.value);
          setError("");
        }}
        onFocus={(e) => e.currentTarget.select()}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            void submit();
          }
        }}
        className="w-full"
      />
      <div className="mt-1.5 flex justify-between text-xs">
        <span className="text-destructive">{error}</span>
        <span className="text-muted-foreground">
          {name.length} / {MAX_LENGTH}
        </span>
      </div>
    </Dialog>
  );
}

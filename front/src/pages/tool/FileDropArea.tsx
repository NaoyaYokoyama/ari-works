import { FolderOpen, type LucideIcon, Monitor } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";

import Button from "@/components/common/Button";

// 道具で読むファイルを選ぶ所（文字を読み取る・PDF をまとめる・文字コードを調べる）。
// ここへ落とすか、「ari-works の Folder から選ぶ」「PC から選ぶ」のボタンで選ぶ。
// 枠そのものは押せない（押せる枠の中に PC のファイルの欄を置くと、欄の click が枠へ伝わり両方が開くため）
export default function FileDropArea({
  icon: Icon,
  text,
  accept,
  multiple = false,
  onFiles,
  onPickFromFolder,
  children,
}: {
  icon: LucideIcon;
  text: ReactNode;
  accept?: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  onPickFromFolder: () => void;
  children?: ReactNode;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  return (
    <div
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) {
          event.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragOver(false);
        const files = [...event.dataTransfer.files];
        if (files.length > 0) {
          onFiles(multiple ? files : files.slice(0, 1));
        }
      }}
      className={
        "flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center text-sm text-muted-foreground " +
        (dragOver ? "border-brand bg-brand/5 text-brand" : "border-border")
      }
    >
      <Icon size={24} />
      {text}
      {children}
      <div className="mt-1 flex flex-wrap justify-center gap-2">
        <Button variant="secondary" size="sm" onClick={onPickFromFolder}>
          <FolderOpen size={14} />
          ari-works の Folder から選ぶ
        </Button>
        <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
          <Monitor size={14} />
          PC から選ぶ
        </Button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          if (files.length > 0) {
            onFiles(files);
          }
          event.target.value = "";
        }}
      />
    </div>
  );
}

import { RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { twMerge } from "tailwind-merge";

import Button from "@/components/common/Button";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { useToolActions } from "@/pages/tool/toolActions";

// 表を作る道具（FN1010〜FN1014）で使う小さな部品

// 選ぶ欄・日付・小さい入力欄の見た目（Field・ボタンと同じ高さ）
export const CONTROL =
  "h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30";

// 上に小さい見出しを付ける（Segmented など、label で包めないもの）
export function Labeled({
  label,
  title,
  className,
  children,
}: {
  label: React.ReactNode;
  // マウスを乗せたときの説明
  title?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={twMerge("flex flex-col gap-1 text-xs text-muted-foreground", className)} title={title}>
      {label}
      {children}
    </div>
  );
}

// 見出し付きの選ぶ欄
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: React.ReactNode;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value as T)} className={CONTROL}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

// 行・列を消すボタン（small は表の中の小さいもの）
export function RemoveButton({
  label,
  title,
  onClick,
  disabled = false,
  small = false,
  className,
}: {
  // 読み上げる名前（例: 2 番のリスクを消す）
  label: string;
  title: string;
  onClick: () => void;
  disabled?: boolean;
  small?: boolean;
  className?: string;
}) {
  return small ? (
    <button
      type="button"
      aria-label={label}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={twMerge("shrink-0 rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-30", className)}
    >
      <Trash2 size={13} />
    </button>
  ) : (
    <Button variant="ghost" size="sm" aria-label={label} title={title} disabled={disabled} onClick={onClick} className={className}>
      <Trash2 size={15} />
    </Button>
  );
}

// いくつかから 1 つを選ぶボタンの並び
export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  compact = false,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  // 小さいボタン（横に詰めて並べるとき）
  compact?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={twMerge(
            "h-8 min-w-10 flex-1 basis-auto rounded-md border px-3 text-sm whitespace-nowrap",
            compact && "min-w-8 flex-none px-2",
            value === option.value
              ? "border-transparent bg-brand font-medium text-white"
              : "border-border text-muted-foreground hover:bg-accent",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

// 1 行の文字の入力（ラベル付き）
export function Field({
  label,
  value,
  onChange,
  placeholder,
  inputId,
  maxLength = 500,
  multiline = false,
  compact = false,
}: {
  label: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputId?: string;
  // 長く書くもの（複数行）は大きくする
  maxLength?: number;
  multiline?: boolean;
  // ボタン・選ぶ欄と同じ高さ（同じ行に並べるとき）
  compact?: boolean;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <textarea
        id={inputId}
        value={value}
        rows={multiline ? 3 : 1}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={twMerge("field-sizing-content min-h-9 resize-none rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30", multiline && "min-h-20", compact && "min-h-8 py-1")}
      />
    </label>
  );
}

// 初期化（書いたものを消してはじめからにする）。見出しの右（図だけを別の窓で開く の横）に置き、押したら確かめる
export function ClearButton({ onClear, disabled }: { onClear: () => void; disabled: boolean }) {
  const [asking, setAsking] = useState(false);
  const slot = useToolActions();
  const content = (
    <>
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        title="書いたものをすべて消して、はじめから書きます"
        onClick={() => setAsking(true)}
      >
        <RotateCcw size={15} />
        初期化
      </Button>
      <ConfirmDialog
        open={asking}
        message="初期化しますか？ 書いたものをすべて消して、はじめからにします。 この PC の下書きは元に戻せません（Wiki・Note に残したページは消えません）。"
        onConfirm={() => {
          onClear();
          setAsking(false);
        }}
        onCancel={() => setAsking(false)}
      />
    </>
  );
  return slot ? createPortal(content, slot) : content;
}

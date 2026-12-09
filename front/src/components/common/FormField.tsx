import type { ReactNode } from "react";

// 見出し（label）付きの入力欄のまとまり（設定・ログインなど）。見出しを押すと htmlFor の欄へ移る
export default function FormField({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}

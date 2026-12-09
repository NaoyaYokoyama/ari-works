import type { Dispatch, SetStateAction } from "react";

// id で選んだものだけ書き換える
export function patchById<T extends { id: string }>(list: T[], id: string, patch: Partial<T>) {
  return list.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

// 行を並べる道具（ステークホルダー分析・リスク管理表・課題管理表）の行の書き換え。
// 行のいちばん上の入力欄の id は `${prefix}-${行の id}`（図・表から押すとそこへ移る）
export function listEditor<T extends { id: string }>(setList: Dispatch<SetStateAction<T[]>>, prefix: string) {
  const inputId = (id: string) => `${prefix}-${id}`;
  const focus = (id: string) => document.getElementById(inputId(id))?.focus();
  return {
    inputId,
    focus,
    change: (id: string, patch: Partial<T>) => setList((current) => patchById(current, id, patch)),
    remove: (id: string) => setList((current) => current.filter((item) => item.id !== id)),
    // 足して、描いたあとにその行へ移る
    append: (item: T) => {
      setList((current) => [...current, item]);
      requestAnimationFrame(() => focus(item.id));
    },
  };
}

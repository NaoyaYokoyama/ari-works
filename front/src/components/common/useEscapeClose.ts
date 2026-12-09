import { useEffect, useRef } from "react";

// 開いているダイアログを Esc で閉じる（Dialog・ConfirmDialog）。
// 重なっているときは一番上（後から開いたもの）だけを閉じる（確認のダイアログと下のダイアログがいっしょに閉じないように）
const stack: { current: () => void }[] = [];

function handleKeyDown(event: KeyboardEvent) {
  const top = stack.at(-1);
  if (event.key !== "Escape" || !top) {
    return;
  }
  event.preventDefault();
  top.current();
}

export function useEscapeClose(open: boolean, onClose: () => void) {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => {
    if (!open) {
      return;
    }
    const entry = latest;
    stack.push(entry);
    if (stack.length === 1) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      stack.splice(stack.indexOf(entry), 1);
      if (stack.length === 0) {
        window.removeEventListener("keydown", handleKeyDown);
      }
    };
  }, [open]);
}

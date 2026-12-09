import { useEffect, useRef, useState } from "react";

import { useApp } from "@/app/AppContext";

// クリップボードへのコピー。コピーできたら copied が少しの間 true（ボタンを「コピーしました」にする）。
// できなければ画面に知らせて false を返す
export function useCopy() {
  const { showMessage } = useApp();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      showMessage("error", "コピーできませんでした");
      return false;
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1500);
    return true;
  };

  return { copied, copy };
}

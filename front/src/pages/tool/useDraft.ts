import { useEffect, useState } from "react";

import { readStorageJson, writeStorageJson } from "@/lib/storage";

// 道具で書きかけのもの（FN1010・FN1011）を、この PC に残す（ほかの画面へ移っても消えないように）。
// 本当に残すのは Note・Wiki（FN1001-BR03）。個人の設定には入れない
export function useDraft<T>(key: string, isValid: (value: unknown) => value is T, initial: () => T) {
  const storageKey = `tool-draft:${key}`;
  const [value, setValue] = useState<T>(() => {
    const saved = readStorageJson(storageKey);
    return isValid(saved) ? saved : initial();
  });
  useEffect(() => {
    writeStorageJson(storageKey, value);
  }, [storageKey, value]);
  return [value, setValue] as const;
}

export function newId() {
  return crypto.randomUUID();
}

import { useEffect, useState } from "react";

import { readStorageJson, writeStorageJson } from "@/lib/storage";
import type { Presentable } from "@/pages/tool/toolList";

// 表を作る道具の下書きの名前（書く画面と図だけの窓で同じものを使う。変えると前の下書きが読めなくなる）
export const DRAFT_KEYS: Record<Presentable, string> = {
  stakeholder: "stakeholder",
  logicTree: "logic-tree",
  risk: "risk",
  issue: "issue",
  decision: "decision",
};

// 道具で書きかけのもの（FN1010〜FN1014）を、この PC に残す（ほかの画面へ移っても消えないように）。
// 本当に残すのは Note・Wiki（FN1001-BR03）。個人の設定には入れない
export function useDraft<T>(key: string, isValid: (value: unknown) => value is T, initial: () => T) {
  const storageKey = `tool-draft:${key}`;
  const [value, setValue] = useState<T>(() => {
    const saved = readStorageJson(storageKey);
    return isValid(saved) ? saved : initial();
  });
  useEffect(() => {
    writeStorageJson(storageKey, value);
    // 図だけを出す窓（FN1001-BR09）に知らせる。窓どうしで書き合わせはしない（図の窓は見るだけ）
    draftChannel()?.postMessage({ key: storageKey, value });
  }, [storageKey, value]);
  return [value, setValue] as const;
}

// 図だけを出す窓（ToolPresent.tsx）が使う。書きかけを読むだけで、書き込まない（まだ無ければ null）。
// 書いている窓が変えるたびに知らせを受けて描き直す
export function useDraftView<T>(key: string, isValid: (value: unknown) => value is T): T | null {
  const storageKey = `tool-draft:${key}`;
  const [value, setValue] = useState<T | null>(() => {
    const saved = readStorageJson(storageKey);
    return isValid(saved) ? saved : null;
  });
  useEffect(() => {
    const current = draftChannel();
    const handle = (event: MessageEvent) => {
      const data = event.data as { key?: unknown; value?: unknown } | null;
      if (data?.key === storageKey && isValid(data.value)) {
        setValue(data.value);
      }
    };
    current?.addEventListener("message", handle);
    return () => current?.removeEventListener("message", handle);
    // isValid は道具ごとに決まった関数なので、キーが変わったときだけつなぎ直す
  }, [storageKey]);
  return value;
}

const CHANNEL = "ari-works-tool-draft";
let channel: BroadcastChannel | null = null;

function draftChannel() {
  if (!channel && typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(CHANNEL);
  }
  return channel;
}

export function newId() {
  return crypto.randomUUID();
}

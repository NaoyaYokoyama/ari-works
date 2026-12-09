import { type ContentSource, isContentSource } from "@/pages/tool/LoadFromContent";
import type { Parsed } from "@/pages/tool/markdownTable";
import type { Presentable } from "@/pages/tool/toolList";
import { DRAFT_KEYS, newId, useDraft } from "@/pages/tool/useDraft";

// 表を作る道具（FN1010〜FN1014）の書きかけと、読み込んだ元の Wiki・Note（上書きの先。FN1001-BR05）。
// 読み込み（LoadFromContent の onLoad）と初期化（ClearButton）もここで行う
export function useToolDocument<T>({
  tool,
  isValid,
  initial,
  parse,
  fill = (value) => value,
}: {
  tool: Presentable;
  isValid: (value: unknown) => value is T;
  // はじめの形（初期化したとき・下書きが無いとき）
  initial: () => T;
  parse: (markdown: string, newId: () => string) => Parsed<T> | null;
  // 読み込んだものを画面に出せる形にする（空なら入力欄を 1 つ足すなど）
  fill?: (value: T) => T;
}) {
  const key = DRAFT_KEYS[tool];
  const [value, setValue] = useDraft(key, isValid, initial);
  const [source, setSource] = useDraft(`${key}:source`, isSourceOrNull, () => null);

  // この道具の形でなければ null。読めたら、正しく読めなかった行の数（FN1001-BR06）
  const load = (markdown: string, from: ContentSource | null) => {
    const loaded = parse(markdown, newId);
    if (!loaded) {
      return null;
    }
    setValue(fill(loaded.value));
    setSource(from);
    return loaded.skipped;
  };

  const clear = () => {
    setValue(initial());
    setSource(null);
  };

  return { value, setValue, source, setSource, load, clear };
}

function isSourceOrNull(value: unknown): value is ContentSource | null {
  return value === null || isContentSource(value);
}

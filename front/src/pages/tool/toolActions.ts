import { createContext, useContext } from "react";

// 道具の見出しの右のボタンの置き場所（Tool.tsx が渡す。道具の中から createPortal で置く）
export const ToolActionsContext = createContext<HTMLElement | null>(null);

export function useToolActions() {
  return useContext(ToolActionsContext);
}

import { get, postBinary } from "@/api/client";

// 文字を読み取る（FN1008）。画像か PDF のデータをそのまま送り、読み取った文字を受け取る
export function scanText(file: Blob, name: string) {
  return postBinary<{ text: string }>(`/api/tools/scan?name=${encodeURIComponent(name)}`, file);
}

export type ToolName = "stakeholder" | "risk" | "logicTree" | "issue" | "decision";

// 道具で残した Wiki・Note（道具の形のものだけ。新しく直した順。FN1001-BR05）
export function getToolPages(tool: ToolName) {
  return get<{ kind: "wiki" | "note"; id: string; title: string; updatedAt: string }[]>(
    `/api/tools/pages?tool=${encodeURIComponent(tool)}`,
  );
}

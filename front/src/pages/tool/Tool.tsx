import { MonitorUp, Settings2 } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { useDesktop } from "@/app/DesktopContext";
import { usePreferences } from "@/app/preferences";
import { usePageTitle } from "@/app/tabs";
import { useGuardedNavigate } from "@/app/useGuardedNavigate";
import { openNewWindow } from "@/app/windows";
import Button from "@/components/common/Button";
import PageSidebar from "@/components/common/PageSidebar";
import SidebarItem from "@/components/common/SidebarItem";
import ChimeTool from "@/pages/tool/ChimeTool";
import DecisionTool from "@/pages/tool/DecisionTool";
import EncodingTool from "@/pages/tool/EncodingTool";
import IssueTool from "@/pages/tool/IssueTool";
import LogicTreeTool from "@/pages/tool/LogicTreeTool";
import PdfTool from "@/pages/tool/PdfTool";
import PomodoroTool from "@/pages/tool/PomodoroTool";
import ProjectStartTool from "@/pages/tool/ProjectStartTool";
import QrTool from "@/pages/tool/QrTool";
import RiskTool from "@/pages/tool/RiskTool";
import ScanTool from "@/pages/tool/ScanTool";
import StakeholderTool from "@/pages/tool/StakeholderTool";
import { ToolActionsContext } from "@/pages/tool/toolActions";
import { PRESENTABLE, type ToolId, TOOLS } from "@/pages/tool/toolList";

// Tool（FN1001）。道具の一覧は toolList.ts

const VIEWS: Record<ToolId, () => React.JSX.Element> = {
  pomodoro: PomodoroTool,
  pdf: PdfTool,
  scan: ScanTool,
  encoding: EncodingTool,
  qr: QrTool,
  stakeholder: StakeholderTool,
  logicTree: LogicTreeTool,
  risk: RiskTool,
  project: ProjectStartTool,
  issue: IssueTool,
  decision: DecisionTool,
  chime: ChimeTool,
};

export default function Tool() {
  const [params, setParams] = useSearchParams();
  const navigate = useGuardedNavigate();
  const placeId = useDesktop()?.place.id;
  const { hiddenTools } = usePreferences();
  // 設定で隠した道具は一覧に出さない（FN1001-BR08）。URL で開いた道具（ヘッダーのポモドーロの残りなど）は隠していても出す
  const shown = TOOLS.filter((tool) => !hiddenTools.includes(tool.id));
  const current: ToolId =
    TOOLS.find((tool) => tool.id === params.get("tool"))?.id ?? shown[0]?.id ?? "pomodoro";
  const tool = TOOLS.find((item) => item.id === current) ?? TOOLS[0];
  usePageTitle(tool.label);
  const View = VIEWS[current];
  // 道具が見出しの右に置くボタン（初期化）の置き場所
  const [actions, setActions] = useState<HTMLElement | null>(null);
  const listed = shown.some((item) => item.id === current) ? shown : TOOLS.filter((item) => item.id === current || !hiddenTools.includes(item.id));

  return (
    <div className="flex h-full min-h-0 overflow-hidden">
      <PageSidebar title="Tool" aria-label="道具">
        <div className="flex flex-col gap-0.5">
          {listed.map((item) => (
            <SidebarItem
              key={item.id}
              label={item.label}
              icon={item.icon}
              selected={item.id === current}
              onClick={() => setParams({ tool: item.id }, { replace: true })}
            />
          ))}
          <SidebarItem
            label="出す道具を選ぶ"
            icon={Settings2}
            selected={false}
            onClick={() => void navigate("/setting?section=tools")}
          />
        </div>
      </PageSidebar>
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-6 py-6">
          <div className="flex items-center gap-2">
            <h1 className="flex items-center gap-2 text-xl font-semibold">
              <tool.icon size={20} className="text-brand" />
              {tool.label}
            </h1>
            <span ref={setActions} className="ml-auto flex items-center gap-2" />
            {PRESENTABLE.some((item) => item === current) && (
              <Button
                variant="secondary"
                size="sm"
                title="入力欄を出さずに図だけを大きく出す窓を開きます。画面共有ではこの窓を映し、ここで書き足すと図もすぐ変わります"
                onClick={() => void openNewWindow(`/tool/present?tool=${current}`, null, placeId).catch(console.error)}
              >
                <MonitorUp size={15} />
                図だけを別の窓で開く
              </Button>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{tool.description}</p>
          <div className="mt-6">
            <ToolActionsContext.Provider value={actions}>
              <View />
            </ToolActionsContext.Provider>
          </div>
        </div>
      </main>
    </div>
  );
}

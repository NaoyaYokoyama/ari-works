import {
  BellRing,
  CircleHelp,
  FileCode,
  FileStack,
  FolderPlus,
  Network,
  QrCode,
  Scale,
  ScanText,
  ShieldAlert,
  Timer,
  Users,
} from "lucide-react";

// Tool（FN1001・FN1003〜FN1005・FN1007〜FN1015）。便利な道具をまとめて置く場所（Microsoft の PowerToys のように）。
// 道具を足すときは TOOLS に足し、画面を作って Tool.tsx の VIEWS に足す。開いている道具は URL の ?tool=。
// 出す道具は個人の設定の hiddenTools で選ぶ（設定の「操作」の「Tool」。FN1001-BR08）
export const TOOLS = [
  {
    id: "pomodoro",
    label: "ポモドーロタイマー",
    icon: Timer,
    description: "集中と休憩を交互に計ります（はじめは 25 分と 5 分）。時間が来たら画面の右下に知らせます",
  },
  {
    id: "pdf",
    label: "PDF をまとめる",
    icon: FileStack,
    description: "PDF を合わせる・ページを抜き出す・回す。外のサイトには送りません",
  },
  {
    id: "scan",
    label: "文字を読み取る",
    icon: ScanText,
    description: "画像・PDF・画面の写しの文字を読み取り、コピーするか Note に残します。外のサイトには送りません",
  },
  {
    id: "encoding",
    label: "文字コードを調べる",
    icon: FileCode,
    description: "ファイルの文字コード（UTF-8・Shift_JIS など）と改行を調べ、中身を出します。文字化けする CSV を UTF-8（BOM 付き）で保存し直せます",
  },
  {
    id: "qr",
    label: "スマホで開く（QR）",
    icon: QrCode,
    description: "スマホ用の画面の URL を QR コードにします。スマホのカメラで読むと開けます。好きな文字・URL も QR にできます",
  },
  {
    id: "project",
    label: "プロジェクトを始める",
    icon: FolderPlus,
    description: "プロジェクトの名前の Wiki のフォルダを作り、憲章・関わる人・リスク・課題などのページをまとめて入れます。入れるページは Wiki の「テンプレート」→「プロジェクト」フォルダで直せます",
  },
  {
    id: "stakeholder",
    label: "ステークホルダー分析",
    icon: Users,
    description: "関わる人を、関わりの深さと影響の表に置き、期待していること・気にしていることを書きます。できたら Wiki・Note に表で残し、みんなで見られます",
  },
  {
    id: "logicTree",
    label: "ロジックツリー",
    icon: Network,
    description: "問いを左に置き、原因・手段・中身を右へ分けて書きます。箇条書きと同じキーで書け、図にして Wiki・Note に残します",
  },
  {
    id: "risk",
    label: "リスク管理表",
    icon: ShieldAlert,
    description: "起こりそうな困ったことを、起こりやすさと影響で重さを出して並べ、対策と担当を書きます。できたら Wiki・Note に表で残します",
  },
  {
    id: "issue",
    label: "課題管理表",
    icon: CircleHelp,
    description: "決まっていないこと・困っていることを、担当と期限つきで解決まで追います。期限切れは赤くし、未解決を上に並べます。Wiki・Note に表で残します",
  },
  {
    id: "decision",
    label: "意思決定の表",
    icon: Scale,
    description: "選択肢と評価軸の表に重みと点を入れ、合計で比べます。選択肢ごとのメモと選んだものを書いて Wiki・Note に残し、あとで説明できるようにします",
  },
  {
    id: "chime",
    label: "時報",
    icon: BellRing,
    description: "決めた時刻に、画面の右下へ知らせます。音を鳴らすかは時刻ごとに選べます",
  },
] as const;

export type ToolId = (typeof TOOLS)[number]["id"];

// 図だけを出す窓（ToolPresent.tsx。FN1001-BR09）で出せる道具
export const PRESENTABLE = ["stakeholder", "logicTree", "risk", "issue", "decision"] as const;
export type Presentable = (typeof PRESENTABLE)[number];

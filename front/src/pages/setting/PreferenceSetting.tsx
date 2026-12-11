import { isTauri } from "@tauri-apps/api/core";
import { Minus, Monitor, Moon, Plus, Sun } from "lucide-react";
import { useState } from "react";
import { twMerge } from "tailwind-merge";

import { useApp } from "@/app/AppContext";
import {
  CONTENT_SIDEBAR_WIDTHS,
  DEFAULT_PREFERENCES,
  type EditorMode,
  type EditorStyle,
  FONT_SIZES,
  getEditorMode,
  type Preferences,
  QUICK_OPEN_TARGETS,
  type QuickOpenTarget,
  REDUCE_MOTIONS,
  setEditorMode,
  setPreference,
  START_PAGES,
  stepZoom,
  usePreferences,
  ZOOM_LEVELS,
} from "@/app/preferences";
import { type ThemePreference, useTheme } from "@/app/theme";
import Select from "@/components/common/Select";
import {
  ResetButton,
  Segmented,
  SettingCard,
  SettingPanel,
  SettingRow,
  Toggle,
} from "@/pages/setting/SettingPanel";
import { TOOLS } from "@/pages/tool/toolList";
import { SHORTCUT, shortcutLabel } from "@/shortcut/shortcut";
import { useVimSettings } from "@/vim/vimSettings";

const THEMES: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "ライト", icon: Sun },
  { value: "dark", label: "ダーク", icon: Moon },
  { value: "system", label: "OS に合わせる", icon: Monitor },
];

const EDITOR_MODES: { value: EditorMode; label: string }[] = [
  { value: "preview", label: "プレビュー" },
  { value: "live", label: "分割" },
  { value: "edit", label: "編集" },
];

// Note・Wiki の書き方（FN0404-BR11）
const EDITOR_STYLES: { value: EditorStyle; label: string }[] = [
  { value: "visual", label: "見たまま" },
  { value: "markdown", label: "Markdown" },
];

const PC_ONLY = "この PC だけに保存します（ほかの PC には影響しません）";

function isDefault(preferences: Preferences, keys: (keyof Preferences)[]) {
  return keys.every((key) => preferences[key] === DEFAULT_PREFERENCES[key]);
}

function resetKeys(keys: (keyof Preferences)[]) {
  for (const key of keys) {
    setPreference(key, DEFAULT_PREFERENCES[key]);
  }
}

// 表示（配色・文字の大きさ・動き。FN0701）
export function AppearanceSetting() {
  const { preference, setPreference: setTheme } = useTheme();
  const preferences = usePreferences();
  const keys: (keyof Preferences)[] = ["fontSize", "reduceMotion", "zoom"];
  return (
    <SettingPanel title="表示" description={PC_ONLY} plain>
      <SettingCard title="配色">
        <div role="radiogroup" aria-label="配色" className="grid grid-cols-3 gap-3">
          {THEMES.map((theme) => {
            const Icon = theme.icon;
            const checked = preference === theme.value;
            return (
              <button
                key={theme.value}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => setTheme(theme.value)}
                className={twMerge(
                  "flex flex-col items-center gap-2 rounded-lg border px-3 py-4 text-sm transition-colors",
                  checked
                    ? "border-brand bg-brand/5 font-medium"
                    : "border-border text-muted-foreground hover:bg-accent",
                )}
              >
                <Icon size={20} className={checked ? "text-brand" : undefined} />
                {theme.label}
              </button>
            );
          })}
        </div>
      </SettingCard>

      <SettingCard>
        <SettingRow
          label="文字の大きさ"
          description="画面全体の文字とボタンの大きさを変えます。Note・Wiki の本文も大きくなります"
        >
          <Segmented
            label="文字の大きさ"
            value={preferences.fontSize}
            options={FONT_SIZES}
            onChange={(value) => setPreference("fontSize", value)}
          />
        </SettingRow>
        {isTauri() && (
          <SettingRow
            label="拡大・縮小"
            description="画面全体（文字・画像・アイコン）を大きく・小さくします。画面共有のときなどに。Ctrl++ で拡大、Ctrl+- で縮小、Ctrl+0 で 100% に戻せます"
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="縮小"
                disabled={preferences.zoom === ZOOM_LEVELS[0]}
                onClick={() => stepZoom(-1)}
                className="flex size-8 items-center justify-center rounded-md border border-border hover:bg-accent disabled:opacity-40"
              >
                <Minus size={15} />
              </button>
              <button
                type="button"
                aria-label="100% に戻す"
                title="100% に戻す"
                onClick={() => stepZoom(0)}
                className="h-8 w-16 rounded-md border border-border text-sm tabular-nums hover:bg-accent"
              >
                {preferences.zoom}%
              </button>
              <button
                type="button"
                aria-label="拡大"
                disabled={preferences.zoom === ZOOM_LEVELS[ZOOM_LEVELS.length - 1]}
                onClick={() => stepZoom(1)}
                className="flex size-8 items-center justify-center rounded-md border border-border hover:bg-accent disabled:opacity-40"
              >
                <Plus size={15} />
              </button>
            </div>
          </SettingRow>
        )}
        <SettingRow
          label="画面の動きを減らす"
          description="ダイアログを開くときなどの動きを止めます。動きで酔いやすい方や、動作の遅い PC に。「OS に合わせる」は Windows の「アニメーション効果」などの設定に従います"
        >
          <Segmented
            label="画面の動きを減らす"
            value={preferences.reduceMotion}
            options={REDUCE_MOTIONS}
            onChange={(value) => setPreference("reduceMotion", value)}
          />
        </SettingRow>
      </SettingCard>

      <div className="flex justify-end">
        <ResetButton visible={!isDefault(preferences, keys)} onClick={() => resetKeys(keys)} />
      </div>
    </SettingPanel>
  );
}

// 操作（起動したときの画面・Note・Wiki の表示・Folder の動き。FN0701）
export function BehaviorSetting() {
  const preferences = usePreferences();
  const { user } = useApp();
  // エディタの表示は Note・Wiki の画面でも切り替えるため、開いたときの値を出す
  const [editorMode, setMode] = useState(getEditorMode);
  // 見たまま書くときは分割が無い（Note・Wiki の画面では編集になる。FN0404-BR11）。Vim のエディタは分割を使える
  const vimSettings = useVimSettings();
  const visualEditor = !(vimSettings.enabled && vimSettings.editor) && preferences.editorStyle === "visual";
  const keys: (keyof Preferences)[] = [
    "startPage",
    "editorStyle",
    "contentSidebarWidth",
    "confirmDelete",
    "showHidden",
    "folderPreviewPane",
    "buttonHints",
    "favoritesBar",
    "taskNotify",
    "taskWbs",
    "watchNotify",
  ];
  return (
    <SettingPanel title="操作" description={PC_ONLY} plain>
      <SettingCard title="全体">
        <SettingRow
          label="起動したときに開く画面"
          description="「前回の画面」は、最後に開いていた画面（Home・Folder・Note・Wiki・Docs・設定）を開きます。URL で画面を指定して開いたときは、その画面を開きます。Docs を使わない設定のときは、Docs の代わりに Home を開きます"
          htmlFor="start-page"
        >
          <Select
            id="start-page"
            value={preferences.startPage}
            onChange={(e) => setPreference("startPage", e.target.value as Preferences["startPage"])}
            className="h-9"
          >
            {START_PAGES.filter(
              (page) => page.value !== "docs" || user?.docsEnabled || preferences.startPage === "docs",
            ).map((page) => (
              <option key={page.value} value={page.value}>
                {page.label}
              </option>
            ))}
          </Select>
        </SettingRow>
      </SettingCard>

      <SettingCard title="Note・Wiki">
        <SettingRow
          label="書き方"
          description="「見たまま」は、見出し・太字・表などを仕上がりの見た目のまま書きます（/ で部品、@ でリンク・日付を入れられます）。「Markdown」は # や ** などの記号のまま書きます。どちらで書いても中身は同じ Markdown で、あとから切り替えられます。Vim モードで本文も Vim で編集するときは Vim のエディタになります"
        >
          <Segmented
            label="書き方"
            value={preferences.editorStyle}
            options={EDITOR_STYLES}
            onChange={(value) => setPreference("editorStyle", value)}
          />
        </SettingRow>
        <SettingRow
          label="一覧の幅"
          description="Note・Wiki の画面の左の一覧の幅です。タイトルが長くて切れるときは広くします"
        >
          <Segmented
            label="一覧の幅"
            value={preferences.contentSidebarWidth}
            options={CONTENT_SIDEBAR_WIDTHS}
            onChange={(value) => setPreference("contentSidebarWidth", value)}
          />
        </SettingRow>
        <SettingRow
          label="開いたときの表示"
          description="Note・Wiki の画面で切り替えたときも、最後に選んだものを覚えます"
        >
          <Segmented
            label="開いたときの表示"
            value={visualEditor && editorMode === "live" ? "edit" : editorMode}
            options={visualEditor ? EDITOR_MODES.filter((mode) => mode.value !== "live") : EDITOR_MODES}
            onChange={(value) => {
              setMode(value);
              setEditorMode(value);
            }}
          />
        </SettingRow>
        <SettingRow
          label="ボタンの説明を出す"
          description="書式のボタン・表示の切り替え（編集・分割・プレビュー）などにマウスを乗せたとき・キーで選んだときに、何をするボタンかを一言で出します。慣れて邪魔になったらオフに"
          htmlFor="button-hints"
        >
          <Toggle
            id="button-hints"
            label="ボタンの説明を出す"
            checked={preferences.buttonHints}
            onChange={(value) => setPreference("buttonHints", value)}
          />
        </SettingRow>
        <SettingRow
          label="お気に入りバーを出す"
          description={`ヘッダーの下にお気に入りを並べます（ブラウザのブックマークバーと同じ。${shortcutLabel(SHORTCUT.FAVORITES_BAR)} でも出し入れできます）。ドラッグで並べ替え、Folder の行をドラッグして足せます`}
          htmlFor="favorites-bar"
        >
          <Toggle
            id="favorites-bar"
            label="お気に入りバーを出す"
            checked={preferences.favoritesBar}
            onChange={(value) => setPreference("favoritesBar", value)}
          />
        </SettingRow>
      </SettingCard>

      <SettingCard title="Folder">
        <SettingRow
          label="削除の前に確かめる"
          description="削除したものはゴミ箱に移り、あとで元に戻せます。うっかり消すのが心配なときはオンに"
          htmlFor="confirm-delete"
        >
          <Toggle
            id="confirm-delete"
            label="削除の前に確かめる"
            checked={preferences.confirmDelete}
            onChange={(value) => setPreference("confirmDelete", value)}
          />
        </SettingRow>
        <SettingRow
          label="隠しファイルを表示する"
          description="「.」で始まる名前のファイル・フォルダ（.git など）を一覧に出します"
          htmlFor="show-hidden"
        >
          <Toggle
            id="show-hidden"
            label="隠しファイルを表示する"
            checked={preferences.showHidden}
            onChange={(value) => setPreference("showHidden", value)}
          />
        </SettingRow>
        <SettingRow
          label="右にプレビューを出す"
          description="Folder を開いたときに、一覧の右に選んだファイルの中身を出します。Folder の画面の「プレビュー」のボタン（Alt+P）でも出し入れできます（そのときだけ）。画面の幅が狭いときは出しません"
          htmlFor="folder-preview-pane"
        >
          <Toggle
            id="folder-preview-pane"
            label="右にプレビューを出す"
            checked={preferences.folderPreviewPane}
            onChange={(value) => setPreference("folderPreviewPane", value)}
          />
        </SettingRow>
      </SettingCard>

      <SettingCard title="Task">
        <SettingRow
          label="WBS を使う"
          description="タスクの画面の表示に「WBS」（親子で分けた番号付きの木とガントチャート）を出します。使わなければオフに。オフにしても、タスクの親子と開始日は消えません"
          htmlFor="task-wbs"
        >
          <Toggle
            id="task-wbs"
            label="WBS を使う"
            checked={preferences.taskWbs}
            onChange={(value) => setPreference("taskWbs", value)}
          />
        </SettingRow>
        {isTauri() && (
          <SettingRow
            label="期限を通知で知らせる"
            description="アプリを起動したとき（開いたままなら毎朝 8 時すぎ）に、今日が期限のタスクと期限切れのタスクを OS の通知に出します。場所ごとに 1 日 1 回です"
            htmlFor="task-notify"
          >
            <Toggle
              id="task-notify"
              label="期限を通知で知らせる"
              checked={preferences.taskNotify}
              onChange={(value) => setPreference("taskNotify", value)}
            />
          </SettingRow>
        )}
        {isTauri() && user?.mode === "shared" && (
          <SettingRow
            label="見張っているものの変更を通知で知らせる"
            description="見張っている Wiki・フォルダを、ほかの人が変えたときに OS の通知に出します（数分ごとに確かめます）"
            htmlFor="watch-notify"
          >
            <Toggle
              id="watch-notify"
              label="見張っているものの変更を通知で知らせる"
              checked={preferences.watchNotify}
              onChange={(value) => setPreference("watchNotify", value)}
            />
          </SettingRow>
        )}
      </SettingCard>

      <div className="flex justify-end">
        <ResetButton visible={!isDefault(preferences, keys)} onClick={() => resetKeys(keys)} />
      </div>
    </SettingPanel>
  );
}

// Tool の一覧に出す道具（FN1001-BR08）。多いと選ぶのに時間がかかるので、使うものだけを出せるようにする
export function ToolsSetting() {
  const preferences = usePreferences();
  const hidden = preferences.hiddenTools;
  const setShown = (id: string, shown: boolean) =>
    setPreference(
      "hiddenTools",
      shown ? hidden.filter((item) => item !== id) : [...hidden.filter((item) => item !== id), id],
    );
  return (
    <SettingPanel title="Tool" description={PC_ONLY} plain>
      <SettingCard title="出す道具">
        <p className="text-sm text-muted-foreground">
          Tool の左の一覧に出す道具を選びます。隠しても、作ったもの・設定（時報・ポモドーロなど）は消えず、時報も動きます。ヘッダーのポモドーロの残りを押したときなど、ほかから開いたときは出ます
        </p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-1">
          {TOOLS.map((tool) => (
            <label
              key={tool.id}
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
            >
              <input
                type="checkbox"
                checked={!hidden.includes(tool.id)}
                onChange={(event) => setShown(tool.id, event.target.checked)}
              />
              <tool.icon size={15} className="shrink-0 text-muted-foreground" />
              {tool.label}
            </label>
          ))}
        </div>
      </SettingCard>
      <div className="flex justify-end">
        <ResetButton visible={hidden.length > 0} onClick={() => resetKeys(["hiddenTools"])} />
      </div>
    </SettingPanel>
  );
}

// 探して開く（Ctrl+P）で探すもの（FN0003-BR12・BR13）
export function QuickOpenSetting() {
  const preferences = usePreferences();
  const hidden = preferences.quickOpenHidden;
  const setShown = (target: QuickOpenTarget, shown: boolean) =>
    setPreference(
      "quickOpenHidden",
      shown ? hidden.filter((item) => item !== target) : [...hidden.filter((item) => item !== target), target],
    );
  const contentUsable = ["note", "wiki", "file"].some((target) => !hidden.includes(target as QuickOpenTarget));
  return (
    <SettingPanel title="探して開く" description={PC_ONLY} plain>
      <SettingCard title="探すもの">
        <p className="text-sm text-muted-foreground">
          探して開く（{shortcutLabel(SHORTCUT.QUICK_OPEN)}）で名前を探すものを選びます。外したものは候補にも、打つ前の最近開いたもの・操作にも出ません
        </p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-1">
          {QUICK_OPEN_TARGETS.map((target) => (
            <label
              key={target.value}
              className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
            >
              <input
                type="checkbox"
                className="mt-1"
                checked={!hidden.includes(target.value)}
                onChange={(event) => setShown(target.value, event.target.checked)}
              />
              <span>
                {target.label}
                <span className="block text-xs text-muted-foreground">{target.description}</span>
              </span>
            </label>
          ))}
        </div>
      </SettingCard>
      <SettingCard title="中身">
        <SettingRow
          label="中身でも探す"
          description="名前に合うものの下に、ファイルの中身・Note と Wiki の本文に合うものも出します（ホームの検索と同じ探し方）。上で選んだ Note・Wiki・ファイルだけを探します。ファイルが多いと出るまで少し時間がかかります"
          htmlFor="quick-open-content"
        >
          <Toggle
            id="quick-open-content"
            label="中身でも探す"
            checked={preferences.quickOpenContent && contentUsable}
            onChange={(value) => setPreference("quickOpenContent", value)}
          />
        </SettingRow>
      </SettingCard>
      <div className="flex justify-end">
        <ResetButton
          visible={hidden.length > 0 || preferences.quickOpenContent}
          onClick={() => resetKeys(["quickOpenHidden", "quickOpenContent"])}
        />
      </div>
    </SettingPanel>
  );
}

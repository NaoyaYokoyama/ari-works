import { expect, type Page, test } from "@playwright/test";

async function create(page: Page, kind: "Note" | "Wiki", title: string) {
  await page.goto(kind === "Note" ? "/note" : "/wiki");
  await page.getByRole("button", { name: `新しい${kind}`, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "タイトル" }).fill(title);
  await dialog.getByRole("button", { name: "作成" }).click();
  await expect(page.getByText(`${kind}を作成しました`)).toBeVisible();
}

// 探す場所（FN0201-BR09）: すべてなら Note も Wiki も出て、場所ごとの件数が出る。Wiki にすると Wiki だけになり、次に開いても覚えている
test("探す場所を Wiki にすると Wiki だけが出る", async ({ page }) => {
  await create(page, "Note", "春の合宿メモ");
  await create(page, "Wiki", "春の合宿しおり");

  await page.goto("/");
  const areas = page.getByRole("group", { name: "探す場所" });
  await expect(areas.getByRole("button", { name: "すべて" })).toHaveAttribute("aria-pressed", "true");
  const search = page.getByPlaceholder(/を検索/);
  await search.fill("春の合宿");
  await search.press("Enter");
  const main = page.getByRole("main");
  await expect(main.getByText("春の合宿メモ")).toBeVisible();
  await expect(main.getByText("春の合宿しおり")).toBeVisible();
  await expect(page.getByRole("group", { name: "場所ごとの件数" }).getByRole("button", { name: "Wiki 1 件" })).toBeVisible();

  await areas.getByRole("button", { name: "Wiki" }).click();
  await expect(areas.getByRole("button", { name: "Wiki" })).toHaveAttribute("aria-pressed", "true");
  await expect(main.getByText("春の合宿しおり")).toBeVisible();
  await expect(main.getByText("春の合宿メモ")).toHaveCount(0);
  // Wiki のときはファイルの種類の絞り込みは出さない
  await expect(page.getByRole("button", { name: /種類: すべて/ })).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("group", { name: "探す場所" }).getByRole("button", { name: "Wiki" })).toHaveAttribute("aria-pressed", "true");
});

// 探して開くの範囲（FN0003-BR12・BR13）: 設定で外したものは出さない。中身でも探すをオンにすると本文に合う Note も出る
test("探して開くで探すものを設定で変える", async ({ page }) => {
  await page.goto("/note");
  await page.getByRole("button", { name: "新しいNote", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "タイトル" }).fill("夏の研修メモ");
  await dialog.getByRole("button", { name: "作成" }).click();
  await expect(page.getByText("Noteを作成しました")).toBeVisible();
  const body = page.getByRole("textbox", { name: "本文" });
  await body.click();
  await body.fill("集合場所は北口の噴水前");
  await page.getByRole("button", { name: /^保存/ }).click();
  await expect(page.getByRole("main")).toContainText("保存済");
  await create(page, "Wiki", "夏の研修しおり");

  const quickOpen = page.getByRole("dialog", { name: "探して開く" });
  const open = async (text: string) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^探して開く/ }).click();
    await quickOpen.getByRole("combobox", { name: "探す言葉" }).fill(text);
  };
  await open("夏の研修");
  await expect(quickOpen.getByRole("option", { name: /夏の研修メモ/ })).toBeVisible();
  await expect(quickOpen.getByRole("option", { name: /夏の研修しおり/ })).toBeVisible();
  // 中身でも探すかは下の段に出る（初めはオフ）
  await expect(quickOpen.getByRole("button", { name: "中身も探す: オフ" })).toBeVisible();

  // Note を外すと Note は出ない
  await page.goto("/setting?section=quickOpen");
  await page.getByRole("checkbox", { name: /^Note/ }).uncheck();
  await open("夏の研修");
  await expect(quickOpen.getByRole("option", { name: /夏の研修しおり/ })).toBeVisible();
  await expect(quickOpen.getByRole("option", { name: /夏の研修メモ/ })).toHaveCount(0);

  // 中身でも探す: 本文の言葉で Note が出る（初めはオフ）
  await page.goto("/setting?section=quickOpen");
  await page.getByRole("checkbox", { name: /^Note/ }).check();
  await open("噴水");
  await expect(quickOpen.getByRole("option", { name: /タスクに追加: 噴水/ })).toBeVisible();
  await expect(quickOpen.getByRole("option", { name: /夏の研修メモ/ })).toHaveCount(0);
  await page.goto("/setting?section=quickOpen");
  await page.getByRole("switch", { name: "中身でも探す" }).click();
  await open("噴水");
  await expect(quickOpen.getByText("中身に合うもの")).toBeVisible();
  await expect(quickOpen.getByRole("option", { name: /夏の研修メモ/ })).toBeVisible();
  await expect(quickOpen.getByRole("button", { name: "中身も探す: オン" })).toBeVisible();
  // 下の段のボタンでも切り替えられる
  await quickOpen.getByRole("button", { name: "中身も探す: オン" }).click();
  await expect(quickOpen.getByRole("option", { name: /夏の研修メモ/ })).toHaveCount(0);
});

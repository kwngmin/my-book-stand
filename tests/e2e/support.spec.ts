import { expect, test } from "@playwright/test";

test("고객센터는 누구나 보고, 공개한 공지만 글 그대로 나온다", async ({ page, request }) => {
  await page.goto("/rank");
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await page.getByRole("menuitem", { name: "고객센터" }).click();
  await expect(page).toHaveURL(/\/support$/);
  const notices = page.locator("main li a").filter({ visible: true });
  await expect(notices).toHaveText([
    /^책마다 메모를 남길 수 있습니다2026년 12월 28일$/,
    /^마이북스탠다드를 엽니다/,
  ]);
  await expect(page.getByRole("navigation", { name: "화면" }).locator("[aria-current]")).toHaveCount(0);
  await notices.first().click();
  const article = page.locator("article");
  await expect(article.getByRole("heading", { name: "책마다 메모를 남길 수 있습니다" })).toBeVisible();
  await expect(article).toContainText("<b>이 줄은 꾸밈 없이 그대로 보입니다</b>");
  await expect(article.getByRole("link")).toHaveAttribute("href", "https://example.com/notes");
  await expect(page).toHaveTitle("책마다 메모를 남길 수 있습니다 · 마이북스탠다드");
  await page.getByRole("link", { name: "고객센터" }).click();
  await expect(notices).toHaveCount(2);
  const draft = "/support/00000000-0000-4000-8000-0000000000a3";
  await page.goto(draft);
  await expect(page.getByRole("heading", { name: "찾을 수 없는 공지입니다" })).toBeVisible();
  for (const path of [draft, "/support"])
    expect(await (await request.get(path)).text()).not.toMatch(/쓰다 만 공지|아직 공개하지/);
});

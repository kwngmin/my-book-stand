import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const actAs = (page: Page, user: string) =>
  page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
const dialogOf = (page: Page) => page.getByRole("dialog", { name: "내려받기" });
const button = (page: Page) => dialogOf(page).getByRole("button", { name: "엑셀 파일 내려받기" });
const open = async (page: Page, user = "demo-reader-20") => {
  await actAs(page, user);
  await page.goto("/");
  await page.getByRole("button", { name: /프로필 메뉴$/ }).click();
  await page.getByRole("menuitem", { name: "내려받기" }).click();
  await expect(dialogOf(page)).toBeVisible();
};
type Answer = { titles: Record<string, string>; missing: string[]; failed: string[] };

test("누르면 서비스 이름과 날짜의 엑셀 파일을 받고, 다시 누르면 같은 파일을 또 받는다", async ({ page }) => {
  await open(page);
  await expect(dialogOf(page).getByRole("listitem")).toHaveCount(2);
  let asked = 0;
  page.on("request", (request) => void (request.url().includes("/api/export/") && asked++));
  for (let i = 0; i < 2; i++) {
    const waiting = page.waitForEvent("download");
    await button(page).click();
    const download = await waiting;
    expect(download.suggestedFilename()).toMatch(/^마이북스탠다드 \d{4}-\d\d-\d\d\.xlsx$/);
    const bytes = readFileSync(await download.path());
    expect(bytes.subarray(0, 2).toString()).toBe("PK");
    expect(bytes.toString("utf8")).toContain('<sheet name="내 서재" sheetId="1"');
  }
  expect(asked).toBe(2); // 기록 한 번, 이름 한 번
  await expect(dialogOf(page).getByRole("status")).toContainText("파일을 만들었습니다");
});

test("이름을 묻는 동안 몇 권인지 보이고, 닫으면 요청이 멈추고 파일이 생기지 않는다", async ({ page }) => {
  let asked = 0;
  await page.route("**/api/export/*", async (route) => {
    if (route.request().method() === "GET") return route.continue();
    asked++;
    const { isbns } = route.request().postDataJSON() as { isbns: string[] };
    await new Promise((resolve) => setTimeout(resolve, 500));
    const titles = Object.fromEntries(isbns.slice(0, 5).map((isbn) => [isbn, `책 ${isbn}`]));
    await route.fulfill({ json: { titles, missing: [], failed: [] } satisfies Answer }).catch(() => {});
  });
  let downloads = 0;
  page.on("download", () => void downloads++);
  await open(page);
  await button(page).click();
  const status = dialogOf(page).getByRole("status");
  await expect(status).toHaveText(/^책 이름 확인 중, \d+권 중 5권$/);
  await expect(dialogOf(page).locator("[data-circular]")).toBeVisible();
  await expect(status).toHaveText(/ 10권$/);
  const cancelled = page.waitForEvent("requestfailed", (request) => request.url().includes("/api/export/"));
  await page.keyboard.press("Escape");
  await cancelled;
  const before = asked;
  await expect(dialogOf(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /프로필 메뉴$/ })).toBeFocused();
  await page.waitForTimeout(1200);
  expect([asked, downloads]).toEqual([before, 0]);
});

test("이름을 못 받은 책은 몇 권인지 알리고, 다시 시도하거나 ISBN 으로 받는다", async ({ page }) => {
  const lost: string[] = [];
  await page.route("**/api/export/*", async (route) => {
    if (route.request().method() === "GET") return route.continue();
    const answer = (await (await route.fetch()).json()) as Answer;
    const failed = Object.keys(answer.titles).slice(0, 2);
    for (const isbn of failed) delete answer.titles[isbn];
    lost.splice(0, 2, ...failed);
    await route.fulfill({ json: { ...answer, failed } });
  });
  await open(page);
  await button(page).click();
  const status = dialogOf(page).getByRole("status");
  await expect(status).toHaveText("2권의 이름을 받지 못했습니다");
  // 다시 시도하면 못 받은 두 권만 묻는다
  const again = page.waitForRequest((request) => request.method() === "POST");
  await dialogOf(page).getByRole("button", { name: "다시 시도" }).click();
  expect(((await again).postDataJSON() as { isbns: string[] }).isbns).toHaveLength(2);
  await expect(status).toHaveText("2권의 이름을 받지 못했습니다");
  const waiting = page.waitForEvent("download");
  await dialogOf(page).getByRole("button", { name: "이름 대신 ISBN을 넣어 받기" }).click();
  const content = readFileSync(await (await waiting).path(), "utf8");
  for (const isbn of lost) expect(content).toContain(`>${isbn}<`);
});

test("책이 없으면 내려받을 책이 없다고, 연결이 끊기면 다시 시도하라고 알린다", async ({ page }) => {
  let offline = true;
  await page.route("**/api/export/*", (route) =>
    offline ? route.abort() : route.fulfill({ json: { library: [], years: [] } }),
  );
  await open(page);
  await button(page).click();
  const status = dialogOf(page).getByRole("status");
  await expect(status).toContainText("연결이 끊겼습니다");
  offline = false;
  await dialogOf(page).getByRole("button", { name: "다시 시도" }).click();
  await expect(status).toHaveText("내려받을 책이 없습니다");
});

test("휴대폰에서는 메뉴 시트가 내려간 뒤 바텀시트로 올라온다", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await actAs(page, "demo-reader-20");
  await page.goto("/");
  await page.getByRole("button", { name: /프로필 메뉴$/ }).tap();
  const menu = page.getByRole("dialog", { name: "프로필 메뉴" });
  await menu.getByRole("button", { name: "내려받기" }).tap();
  const sheet = dialogOf(page);
  await expect(sheet).toBeVisible();
  await expect(menu).toHaveCount(0);
  await expect
    .poll(async () => {
      const box = (await sheet.boundingBox())!;
      return [box.x, box.width, Math.round(box.y + box.height)];
    })
    .toEqual([0, 390, 844]);
  expect((await button(page).boundingBox())!.height).toBeGreaterThanOrEqual(48);
  await sheet.getByRole("button", { name: "닫기" }).first().tap();
  await expect(sheet).toHaveCount(0);
  await context.close();
});

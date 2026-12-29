import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const actAs = (page: Page, user: string) =>
  page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
const dialogOf = (page: Page) => page.getByRole("dialog", { name: "프로필 메뉴" });
const button = (page: Page) => dialogOf(page).getByRole("button", { name: "엑셀 파일 내려받기" });
const open = async (page: Page, user = "demo-reader-20") => {
  await actAs(page, user);
  await page.goto("/");
  await page.getByRole("button", { name: /프로필 메뉴$/ }).click();
  await expect(dialogOf(page)).toBeVisible();
};
type Answer = { titles: Record<string, string>; missing: string[]; failed: string[] };

test("누르면 서비스 이름과 날짜의 엑셀 파일을 받고, 다시 누르면 같은 파일을 또 받는다", async ({ page }) => {
  await open(page);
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
  await expect(dialogOf(page).getByRole("status")).toContainText("만들었습니다");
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
  await dialogOf(page).getByRole("button", { name: "ISBN으로 받기" }).click();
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

/** 프레임마다 메뉴의 위아래 끝과 항목의 자리를 적는다 */
const watchPlaces = (page: Page) =>
  page.evaluate(() => {
    const places = new Set<string>();
    Object.assign(window, { places });
    const look = () => {
      const menu = document.querySelector("[role=dialog][data-open]");
      if (menu) {
        const { top, bottom } = menu.getBoundingClientRect();
        const rows = [...menu.querySelectorAll("li")].map((row) => row.getBoundingClientRect().top);
        places.add([top, bottom, ...rows].map(Math.round).join());
      }
      requestAnimationFrame(look);
    };
    look();
  });
const placesOf = (page: Page) =>
  page.evaluate(() => [...(window as unknown as { places: Set<string> }).places]);

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

for (const phone of [true, false])
  test(`${phone ? "휴대폰의 시트" : "데스크톱의 메뉴"}에서 안내는 설명이 있던 한 줄에서 글만 바뀌고, 높이와 항목의 자리는 그대로다`, async ({
    browser,
  }) => {
    const page = await browser.newPage({ ...(phone ? PHONE : {}), locale: "ko-KR" });
    await page.route("**/api/export/*", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      await route.continue();
    });
    await open(page);
    await page.waitForTimeout(500);
    const status = dialogOf(page).getByRole("status");
    await expect(status).toHaveText("서재와 연도별 기록, 별점, 메모를 담습니다");
    await expect(status).toHaveCSS("line-height", "20px");
    expect((await status.boundingBox())!.height).toBe(20);
    expect((await status.boundingBox())!.y).toBeGreaterThan((await button(page).boundingBox())!.y);
    await watchPlaces(page);
    await button(page).click();
    await expect(dialogOf(page).getByRole("status")).toContainText("만들었습니다");
    expect(await placesOf(page)).toHaveLength(1);
    // 닫았다 열면 처음의 설명으로 돌아온다
    await page.keyboard.press("Escape");
    await expect(dialogOf(page)).toHaveCount(0);
    await page.getByRole("button", { name: /프로필 메뉴$/ }).click();
    await expect(status).toHaveText("서재와 연도별 기록, 별점, 메모를 담습니다");
    await page.close();
  });

test("내려받는 중에는 화면의 폭이 바뀌어 메뉴와 시트가 서로 바뀌어도 닫히지 않고 이어진다", async ({
  page,
}) => {
  await page.route("**/api/export/*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue().catch(() => {});
  });
  await open(page);
  const waiting = page.waitForEvent("download");
  await button(page).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("[data-slot=popover-content]")).toHaveCount(0);
  await expect(dialogOf(page).getByRole("status")).toHaveText(/불러오는 중|확인 중/);
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.closest("[role=dialog]") !== null))
    .toBe(true);
  await page.setViewportSize({ width: 1280, height: 800 });
  await waiting;
  await expect(dialogOf(page)).toHaveCount(1);
  await expect(dialogOf(page).getByRole("status")).toContainText("만들었습니다");
  await page.keyboard.press("Escape");
  await expect(dialogOf(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /프로필 메뉴$/ })).toBeFocused();
});

for (const [width, height, size] of [
  [280, 653, "200%"],
  [844, 390, "100%"],
  [390, 400, "100%"],
  [1280, 500, "200%"],
] as const)
  test(`${width}×${height} 글자 ${size} 에서 메뉴는 화면을 넘지 않고, 안에서 굴러 로그아웃까지 닿는다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await actAs(page, "demo-reader-20");
    await page.goto("/support");
    await page.evaluate((size) => (document.documentElement.style.fontSize = size), size);
    await page.getByRole("button", { name: /프로필 메뉴$/ }).click();
    await page.waitForTimeout(500);
    const box = (await dialogOf(page).boundingBox())!;
    expect([box.x >= 0, box.y >= 0, box.x + box.width <= width, box.y + box.height <= height]).toEqual(
      Array(4).fill(true),
    );
    const body = dialogOf(page).locator("[data-menu-body]");
    expect(
      await body.evaluate((el) => [el.scrollHeight > el.clientHeight, el.scrollWidth > el.clientWidth]),
    ).toEqual([true, false]);
    await page.keyboard.press("End");
    const last = dialogOf(page).getByRole("button", { name: "로그아웃" });
    await expect(last).toBeFocused();
    await expect(last).toBeInViewport({ ratio: 0.9 });
  });

for (const phone of [true, false])
  test(`${phone ? "휴대폰" : "데스크톱"}에서 ISBN 으로 받는 버튼이 나와도 항목이 밀리지 않고, 잇달아 눌러도 다른 것이 눌리지 않는다`, async ({
    browser,
  }) => {
    const page = await browser.newPage({ ...(phone ? PHONE : {}), locale: "ko-KR" });
    await page.route("**/api/export/*", async (route) => {
      if (route.request().method() === "GET") return route.continue();
      const { isbns } = route.request().postDataJSON() as { isbns: string[] };
      await route.fulfill({ json: { titles: {}, missing: isbns, failed: [] } satisfies Answer });
    });
    await open(page);
    await page.waitForTimeout(500);
    await watchPlaces(page);
    await button(page).click();
    const other = dialogOf(page).getByRole("button", { name: "ISBN으로 받기" });
    await expect(other).toBeVisible();
    await page.waitForTimeout(400);
    // 두 버튼은 한 줄에 나란히 서서 아래의 항목이 밀리지 않는다
    expect(await placesOf(page)).toHaveLength(1);
    const address = page.url();
    const { x, y, width, height } = (await other.boundingBox())!;
    for (const wait of [0, 60, 120, 120, 100]) {
      await page.waitForTimeout(wait);
      const at = [x + width / 2, y + height / 2] as const;
      await (phone ? page.touchscreen.tap(...at) : page.mouse.click(...at));
    }
    await page.waitForTimeout(700);
    expect(page.url()).toBe(address);
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await expect(dialogOf(page)).toBeVisible();
    await dialogOf(page).getByRole("button", { name: "로그아웃" }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.close();
  });

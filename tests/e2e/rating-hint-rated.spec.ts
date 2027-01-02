import { spawn } from "node:child_process";
import { expect, test as base, type Page, type Route } from "@playwright/test";

// 응답을 바꾸지 않고 실제 흐름으로 본다. 책이 하나도 없는 예시 계정은 탈퇴하고 다시 가입해야 생긴다.
// 예시 계정을 지우므로 다른 시험과 섞이지 않게 작업자마다 서버를 따로 띄운다
const test = base.extend<object, { origin: string }>({
  origin: [
    async ({}, provide, { parallelIndex }) => {
      const port = 3140 + parallelIndex;
      const origin = `http://127.0.0.1:${port}`;
      const server = spawn(
        process.execPath,
        ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", `${port}`],
        { env: { ...process.env, MBS_DEMO: "1", MBS_DEMO_PROD_CHECK: "1" }, stdio: "ignore" },
      );
      try {
        const answers = () =>
          fetch(`${origin}/login`).then(
            ({ status }) => status,
            () => 0,
          );
        await expect.poll(answers, { timeout: 15_000 }).toBe(200);
        await provide(origin);
      } finally {
        server.kill();
      }
    },
    { scope: "worker", timeout: 20_000 },
  ],
  baseURL: async ({ origin }, provide) => provide(origin),
});
test.setTimeout(75_000);

/** 새로 연 화면에서 창이 뜨는 데 4초쯤 걸린다. 뜨지 않는 것은 그보다 넉넉히 길게 본다 */
const OPENING = 8000;
/** 열려 있던 화면에서는 2초 조용하면 뜬다 */
const QUIET = 5000;

const thisYear = new Date().getFullYear();
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const hint = (page: Page) => page.getByRole("dialog", { name: "별점을 남겨보세요" });
const appears = (page: Page) => expect(hint(page)).toBeVisible({ timeout: 12_000 });
const staysAway = async (page: Page, ms: number) => {
  await page.waitForTimeout(ms);
  await expect(hint(page)).toHaveCount(0);
  // 닫아서 미룬 것이 아니라 조건에 맞지 않아 뜨지 않은 것이다
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
};
/** 펼친 책의 별점 */
const stars = (page: Page) => page.getByRole("group", { name: /별점$/ });
const pressed = (page: Page) => stars(page).getByRole("button", { pressed: true });

/** 책도 별점도 없는 새 계정 */
async function join(page: Page) {
  const start = () => page.getByRole("button", { name: /시작하기/ }).click();
  await page.goto("/login");
  await start();
  await page.waitForURL(/\/s\//);
  await page.goto("/support");
  await page.getByRole("button", { name: /프로필 메뉴$/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "내 정보" }).click();
  await page.getByRole("dialog", { name: "내 정보" }).getByRole("button", { name: "탈퇴하기" }).click();
  const asking = page.getByRole("alertdialog");
  await asking.getByText("찾는 책이 없어요").click();
  await asking.getByRole("button", { name: "탈퇴하기" }).click();
  await page.waitForURL(/\/login\?bye=1$/);
  await page.waitForLoadState("networkidle"); // 앞사람의 책장을 버리려고 문서를 새로 받는다
  await page.goto("/login");
  await start();
  await page.waitForURL(/\/s\//);
  await expect(page.getByRole("button", { name: "첫 책 추가" })).toBeVisible();
  return new URL(page.url()).pathname;
}
async function addBook(page: Page, query: string) {
  await page
    .getByRole("button", { name: /^(첫 )?책 추가$/ })
    .last()
    .click();
  const dialog = page.getByRole("dialog", { name: "책 추가" });
  await dialog.getByRole("searchbox").fill(query);
  await page.keyboard.press("Enter");
  await dialog.getByRole("list", { name: "검색 결과" }).getByRole("button").first().click();
  await dialog.getByRole("button", { name: "1권 추가", exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

test("별점이 하나도 없으면 뜨고, 1개라도 주면 기록부를 열 때도 책을 추가할 때도 뜨지 않는다", async ({
  page,
}) => {
  await join(page);
  await addBook(page, "1984");
  await appears(page);
  await page.reload();
  await appears(page);
  await expect(hint(page).getByRole("button", { pressed: true })).toHaveCount(0);
  await hint(page).getByRole("button", { name: "4점" }).click();
  await expect(hint(page)).toHaveCount(0);
  await page.waitForLoadState("networkidle");

  await page.reload();
  await expect(stars(page).getByRole("button", { name: /^4점/, pressed: true })).toBeVisible();
  await staysAway(page, OPENING);
  await addBook(page, "데미안");
  await staysAway(page, QUIET);
});

test("보고 있지 않은 다른 연도에만 별점이 1개 있어도 뜨지 않는다", async ({ page }) => {
  const shelf = await join(page);
  await addBook(page, "1984");
  await page.goto(`${shelf}?year=2013`);
  // 같은 책이다. 서재의 한 줄에는 올해의 빈 별점만 보인다
  await addBook(page, "1984");
  await page.goto("/");
  await appears(page);

  await page.goto(`${shelf}?year=2013`);
  await stars(page).getByRole("button", { name: "3점" }).click();
  await staysAway(page, QUIET);
  await page.goto("/");
  await expect(page.getByRole("button", { name: new RegExp(`^${thisYear}년`) }).first()).toBeVisible();
  await expect(stars(page)).toBeVisible();
  await expect(pressed(page)).toHaveCount(0);
  await staysAway(page, OPENING);
});

test("별점이 저장되기 전에 받은 옛 서재의 목록을 믿고 뜨지 않는다", async ({ page }) => {
  await join(page);
  await addBook(page, "1984");
  // 저장은 늦게 닿고, 목록은 별점을 준 뒤에 묻지만 저장보다 먼저 답한다
  await page.route("**/s/**", async (route) => {
    if (route.request().method() === "POST") await sleep(5000);
    await route.fallback();
  });
  await page.route("**/api/library/**", async (route) => {
    await expect(pressed(page)).toHaveCount(1);
    await route.fallback();
  });
  await page.reload();
  await stars(page).getByRole("button", { name: "4점" }).click();
  await staysAway(page, OPENING + 3000);
});

for (const change of ["추가한", "뺀"] as const)
  test(`서재의 첫 목록이 늦게 와도 그사이 ${change} 책이 내 서재에 맞게 보인다`, async ({ page }) => {
    await join(page);
    await addBook(page, "1984");
    await appears(page);
    await page.keyboard.press("Escape");
    // 첫 목록은 고치기 전에 읽었지만 고친 것이 저장된 뒤에 닿는다. 그 뒤의 목록은 오지 않는다
    let release = () => {};
    const changed = new Promise<void>((resolve) => (release = resolve));
    const held: Route[] = [];
    await page.route("**/api/library/**", async (route) => {
      if (held.push(route) > 1) return;
      const response = await route.fetch();
      await changed;
      await route.fulfill({ response });
    });
    await page.reload();
    await expect.poll(() => held.length).toBe(1);
    if (change === "추가한") await addBook(page, "데미안");
    else {
      await page.getByRole("button", { name: "목록 열기" }).click();
      await page.getByRole("button", { name: /독서기록부에서 빼기$/ }).click();
      const saved = page.waitForResponse((response) => "next-action" in response.request().headers());
      await page.getByRole("button", { name: "책 빼기" }).click();
      await saved;
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    release();
    await sleep(500);
    await page.getByRole("navigation", { name: "화면" }).getByRole("link", { name: "내 서재" }).click();
    await sleep(1000);
    await expect(page.locator("[data-library-book]")).toHaveCount(change === "추가한" ? 2 : 0);
  });

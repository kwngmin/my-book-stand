import { expect, test, type Page } from "@playwright/test";

// 바텀시트는 언제 열어도 아래에서 올라온다. 중간 없이 다 열린 자리에 나타나지 않는다
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

/**
 * 시트의 자리를 매 프레임 적는다(1 은 화면 아래, 0 은 다 열린 자리).
 * 그린 다음에 재야 한다. 그리기 전에 재면 스타일이 앞당겨 계산되어 없던 전환이 생길 수 있다
 */
const record = () => {
  const places: (number | null)[] = [];
  Object.assign(window, { places });
  const channel = new MessageChannel();
  channel.port1.onmessage = () => {
    const sheet = [...document.querySelectorAll<HTMLElement>("[data-slot=dialog-content]")].find(
      (el) => el.offsetHeight > 0,
    );
    places.push(sheet ? new DOMMatrix(getComputedStyle(sheet).transform).m42 / sheet.offsetHeight : null);
  };
  const tick = () => {
    channel.port2.postMessage(null);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
const places = (page: Page) =>
  page.evaluate(() => (window as unknown as { places: (number | null)[] }).places);

/** open 으로 연 시트가 올라오는 중간의 자리들을 거쳐 다 열린다 */
async function expectRise(page: Page, open: () => Promise<void>) {
  await page.evaluate(() => ((window as unknown as { places: unknown[] }).places.length = 0));
  await open();
  await expect.poll(async () => (await places(page)).at(-1)).toBe(0);
  const between = (await places(page)).filter((at) => at !== null && at > 0.02 && at < 0.98);
  expect(between.length).toBeGreaterThanOrEqual(3);
}
const close = async (page: Page) => {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
};
const actAs = async (page: Page, user: string) => {
  await page.addInitScript(record);
  await page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
};
const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "화면" }).getByRole("link", { name }).tap();

test("어워드의 시트는 화면을 연 뒤 처음 누를 때도, 연도를 바꾸거나 연 채로 떠났다 와도 아래에서 올라온다", async ({
  page,
}) => {
  await actAs(page, "demo-reader-9");
  const card = (n: number) => page.locator("[data-rank-book]:visible").nth(n);
  await page.goto("/rank?year=2025");
  await page.waitForLoadState("networkidle");
  await expectRise(page, () => card(0).tap());
  await close(page);
  await expectRise(page, () => card(1).tap());
  await close(page);

  await page.getByRole("button", { name: /연도 고르기$/ }).tap();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^2024년/ })
    .tap();
  await expect(page.getByText("2024년에 많이 읽은 책")).toBeAttached();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expectRise(page, () => card(0).tap());
  await close(page);

  // 연 채로 떠나면 닫힌다. 돌아왔을 때 저절로 떠 있지 않다
  await tab(page, "내 서재");
  await expect(page.locator("[data-library-book]").first()).toBeVisible();
  await tab(page, "어워드");
  await expect(card(0)).toBeVisible();
  await page.waitForTimeout(300);
  await card(0).tap();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goBack();
  await expect(page.locator("[data-library-book]").first()).toBeVisible();
  await page.goForward();
  await expect(card(0)).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expectRise(page, () => card(2).tap());
});

test("기록부의 목록 시트도 처음 열 때와 연 채로 떠났다 왔을 때 아래에서 올라온다", async ({ page }) => {
  await actAs(page, "demo-reader-9");
  // 어워드에서 시작해야 뒤로 갔을 때 기록부가 가려진 채 남는다
  await page.goto("/rank");
  await expect(page.locator("[data-rank-book]").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await tab(page, "기록부");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.waitForTimeout(1000);
  const list = page.getByRole("button", { name: "목록 열기" });
  await expectRise(page, () => list.tap());
  await close(page);
  await expectRise(page, () => list.tap());
  await page.goBack();
  await expect(page.locator("[data-rank-book]:visible").first()).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).not.toHaveURL(/view=list/);
  await expectRise(page, () => list.tap());
});

test("아이콘 버튼, 연도 버튼, 어워드의 카드는 손가락을 댄 순간 눌린 색이 되고 떼면 돌아온다", async ({
  page,
}) => {
  await actAs(page, "demo-reader-9");
  const cdp = await page.context().newCDPSession(page);
  const press = async (selector: string, pseudo?: string) => {
    const target = page.locator(selector).filter({ visible: true }).first();
    await expect(target).toBeVisible();
    const alpha = () =>
      target.evaluate((el, pseudo) => {
        const { backgroundColor } = getComputedStyle(el, pseudo);
        return backgroundColor === "rgba(0, 0, 0, 0)" ? 0 : 1;
      }, pseudo);
    expect(await alpha()).toBe(0);
    const { x, y, width, height } = (await target.boundingBox())!;
    const at = { x: x + width / 2, y: y + height / 2 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
    // 브라우저의 :active 는 100ms 쯤 뒤에야 켜진다
    expect(await target.getAttribute("data-pressed"), selector).toBe("");
    expect(await alpha(), selector).toBe(1);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await expect.poll(alpha).toBe(0);
  };
  await page.goto("/");
  await press('[aria-label="목록 열기"]', "::before");
  await press('[aria-label="언어 고르기"]', "::before");
  await press('[aria-label$="연도 고르기"]');
  await tab(page, "내 서재");
  await press('[aria-label="정렬하기"]', "::before");
  await tab(page, "어워드");
  await press("[data-rank-book]");
});

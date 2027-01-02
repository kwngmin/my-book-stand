import { expect, test, type Page } from "@playwright/test";

type Seen = { frames: number; more: number; books: number; wrong: string[] };
type Watched = Window & { seen: Seen };

/** 그리는 프레임마다, 더 보기인데 출처가 있거나 책 정보가 보이는데 출처가 없으면 적는다 */
const watch = (page: Page) =>
  page.addInitScript(() => {
    const seen: Seen = ((window as unknown as Watched).seen = { frames: 0, more: 0, books: 0, wrong: [] });
    const shown = (el: Element) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    const look = () => {
      const main = [...document.querySelectorAll("main")].find((el) => el.getClientRects().length);
      // 틀은 화면보다 늦게 올 수 있다. 내비게이션이 온 뒤부터 본다
      if (main && document.querySelector("nav a")) {
        const more = !!main.querySelector("[data-view]");
        const books = [
          ...main.querySelectorAll("[data-book-id], [data-library-book], [data-rank-book]"),
        ].some(shown);
        const note = [...document.querySelectorAll("footer p")].some(shown);
        seen.frames++;
        if (more) seen.more++;
        if (books) seen.books++;
        if (more ? note : books && !note) seen.wrong.push(`${location.pathname} ${note}`);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
const seenBy = (page: Page) => page.evaluate(() => (window as unknown as Watched).seen);

for (const [width, height] of [
  [390, 844],
  [1440, 900],
] as const)
  test(`출처는 더 보기에 딸린 화면에는 없고 독서기록부 · 내 서재 · 어워드에는 늘 있다 (${width}×${height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page
      .context()
      .addCookies([{ name: "mbs-demo-user", value: "demo-reader-1", url: "http://127.0.0.1:3113" }]);
    await watch(page);
    const note = page.locator("footer p");
    const nav = page.getByRole("navigation", { name: "화면" });
    const notice = page.locator('main a[href^="/support/"]').filter({ visible: true }).first();

    // 바로 들어오기
    await page.goto("/support");
    await expect(notice).toBeVisible();
    const detail = (await notice.getAttribute("href"))!;
    for (const path of ["/support", detail, "/privacy"]) {
      await page.goto(path);
      await expect(nav).toBeVisible();
      await expect(page.locator("main [data-view]")).toBeVisible();
      await expect(note, path).toHaveCount(0);
      const { more, wrong } = await seenBy(page);
      expect(more, path).toBeGreaterThan(0);
      expect(wrong, path).toEqual([]);
    }
    await page.goto("/awards");
    await expect(note).toBeVisible();

    // 오가기. 떠난 화면이 가려진 채 남아 있어도 지금 화면을 따른다
    for (const [name, books] of [
      ["독서기록부", "main [data-book-id]"],
      ["내 서재", "[data-library-book]"],
      ["어워드", "[data-rank-book]"],
    ] as const) {
      const arrive = async () => {
        await expect(page.locator(books).filter({ visible: true }).first()).toBeVisible();
        await expect(note, name).toBeVisible();
      };
      await nav.getByRole("link", { name }).click();
      await arrive();
      await nav.getByRole("link", { name: "더 보기" }).click();
      await expect(notice).toBeVisible();
      await expect(note).toHaveCount(0);
      await notice.click();
      await expect(page).toHaveURL(/\/support\/./);
      await expect(note).toHaveCount(0);
      await nav.getByRole("link", { name }).click();
      await arrive();
      await page.goBack();
      await expect(page).toHaveURL(/\/support/);
      await expect(note).toHaveCount(0);
      await page.goForward();
      await arrive();
    }
    const { books, wrong } = await seenBy(page);
    expect(books).toBeGreaterThan(20);
    expect(wrong).toEqual([]);

    // 책 정보가 있는 책 추가 창에는 더 보기에서 열어도 출처가 있다
    await nav.getByRole("link", { name: "더 보기" }).click();
    await expect(note).toHaveCount(0);
    await page.locator("[data-fab]").click();
    await expect(page.getByRole("dialog").getByText("예시 책 정보", { exact: true })).toBeVisible();
  });

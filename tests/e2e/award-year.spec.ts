import { expect, test, type Page } from "@playwright/test";

/** 어워드의 책 창에서 연도를 고른다. 이 파일만 쓰는 예시 사용자이고, 시험끼리는 다른 사람으로 들어간다 */
const actAs = (page: Page, user: string, lang = "ko") =>
  page.context().addCookies([
    { name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" },
    { name: "lang", value: lang, url: "http://127.0.0.1:3113" },
  ]);
const book = (page: Page) => page.locator("[data-slot=dialog-content]").first();
const years = (page: Page) => page.getByRole("dialog", { name: "연도", exact: true });
const halves = (page: Page) => book(page).getByRole("group", { includeHidden: true }).locator("> *");
const place = (page: Page) =>
  book(page).evaluate((el) => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return [x, y, width, height].map(Math.round);
  });
/** 2025년에는 없는 책을 연다 */
async function openAddable(page: Page) {
  await page.waitForLoadState("networkidle");
  for (let i = 0; i < 10; i++) {
    await page.locator("[data-rank-book]").nth(i).click();
    await page.waitForTimeout(400);
    if ((await halves(page).last().getAttribute("aria-disabled")) !== "true") return;
    await page.keyboard.press("Escape");
    await expect(book(page)).toHaveCount(0);
  }
  throw new Error("추가할 수 있는 책이 없다");
}

test.describe("휴대폰", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("연도 시트는 책 시트 위에 뜨고, 어떻게 닫아도 맨 위 것만 닫히며 초점이 연도 버튼으로 돌아온다", async ({
    page,
  }) => {
    await actAs(page, "demo-reader-13");
    await page.goto("/");
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.goto("/rank?year=2025");
    await openAddable(page);
    const rest = await place(page);
    // 책 시트가 다시 만들어지지 않는지 본다
    await book(page).evaluate((el) => (el.dataset.same = "yes"));
    const url = page.url();
    const ways: Record<string, () => Promise<unknown>> = {
      Esc: () => page.keyboard.press("Escape"),
      "바깥 누르기": () => page.touchscreen.tap(195, 120),
      "뒤로 가기": () => page.goBack(),
      손잡이: () => years(page).getByRole("button", { name: "연도 닫기" }).click(),
      끌어내리기: async () => {
        const { x, y, width } = (await years(page).locator("[data-sheet-handle]").boundingBox())!;
        await page.mouse.move(x + width / 2, y + 24);
        await page.mouse.down();
        await page.mouse.move(x + width / 2, y + 260, { steps: 8 });
        await page.mouse.up();
      },
    };
    for (const [way, close] of Object.entries(ways)) {
      await halves(page).first().click();
      await expect(years(page), way).toBeVisible();
      await page.waitForTimeout(400);
      expect(await place(page), way).toEqual(rest);
      await close();
      await expect(years(page), way).toHaveCount(0);
      await page.waitForTimeout(150);
      await expect(book(page), way).toHaveAttribute("data-same", "yes");
      expect(await place(page), way).toEqual(rest);
      await expect(halves(page).first(), way).toBeFocused();
      expect(page.url(), way).toBe(url);
    }
    // 책 시트도 남은 기록 없이 닫힌다
    await page.keyboard.press("Escape");
    await expect(book(page)).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/s\//);
  });
});

for (const [name, width, height] of [
  ["시트", 390, 844],
  ["메뉴", 1440, 900],
] as const)
  test(`${name}에서 고른 연도에만 추가되고, 어워드의 연도는 그대로다`, async ({ page }) => {
    test.setTimeout(40_000);
    await page.setViewportSize({ width, height });
    await actAs(page, name === "시트" ? "demo-reader-14" : "demo-reader-7");
    await page.goto("/rank?year=2025");
    await openAddable(page);
    const title = (await book(page).getByRole("heading").textContent())!;
    // 두 해 모두 추가할 수 있게, 다른 해에 있는 같은 책은 빼 둔다
    const other = 2024;
    await page.goto("/");
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.goto(`${new URL(page.url()).pathname}?year=${other}`);
    await page.getByRole("button", { name: "목록 열기" }).click();
    const remove = page.getByRole("button", { name: `${title} 독서기록부에서 빼기`, exact: true });
    await remove.click();
    const removed = page.waitForResponse((response) => response.request().method() === "POST");
    await page.getByRole("button", { name: "책 빼기" }).click();
    await removed;
    await expect(remove).toHaveCount(0);
    await page.goto("/rank?year=2025");
    await openAddable(page);
    await expect(book(page).getByRole("heading")).toHaveText(title);
    const sent: { isbn13s: string[]; year: number }[] = [];
    await page.route("**/rank**", async (route) => {
      if (!("next-action" in route.request().headers())) return route.continue();
      sent.push((route.request().postDataJSON() as typeof sent)[0]!);
      await new Promise((resolve) => setTimeout(resolve, 700));
      await route.continue();
    });
    const [year, add] = [halves(page).first(), halves(page).last()];
    const choice = (value: number) =>
      page
        .getByRole("menuitemradio", { name: new RegExp(`^${value}년`) })
        .or(years(page).getByRole("button", { name: new RegExp(`^${value}년`) }));
    await expect(year).toHaveText("2025년");
    await expect(add).toHaveText("기록부에 추가");

    // 아직 추가하지 않은 다른 연도를 고른다
    await year.click();
    await expect(choice(2025)).toBeVisible();
    await expect(choice(other)).not.toContainText("추가됨");
    await choice(other).click();
    await expect(year).toHaveText(`${other}년`);
    await expect(choice(other)).toHaveCount(0);
    await expect(year).toBeFocused();
    await expect(book(page)).toBeVisible();
    await expect(page).toHaveURL(/year=2025/);
    expect(sent).toEqual([]);

    // 저장하는 동안에는 연도를 바꿀 수 없다
    await add.click();
    await expect(add).toHaveAttribute("aria-busy", "true");
    await expect(year).toBeDisabled();
    await expect(add).toHaveText("추가됨");
    await expect(add).toBeDisabled();
    await expect(year).toBeEnabled();
    expect(sent.map(({ year }) => year)).toEqual([other]);

    // 목록에서도 알아볼 수 있고, 처음 연도로 돌아가면 아직 추가할 수 있다
    await year.click();
    await expect(choice(other)).toContainText("추가됨");
    await choice(2025).click();
    await expect(add).toHaveText("기록부에 추가");
    await expect(add).toBeEnabled();
    // 새로 열어도, 새로고침해도 추가한 것을 안다
    await page.reload();
    await page.waitForLoadState("networkidle");
    await page
      .locator("[data-ranking] li", { has: page.getByRole("heading", { name: title, exact: true }) })
      .getByRole("button")
      .first()
      .click();
    await expect(year).toHaveText("2025년");
    await year.click();
    await choice(other).click();
    await expect(add).toHaveText("추가됨");
    // 메뉴도 Esc 는 맨 위 것만 닫는다
    await year.click();
    await expect(choice(2025)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(choice(2025)).toHaveCount(0);
    await expect(book(page)).toBeVisible();
    await expect(year).toBeFocused();
  });

for (const lang of ["ko", "en", "ja", "zh-Hans", "zh-Hant"])
  test(`${lang} 책 추가 창은 제목과 닫기, 구분과 연도, 검색의 세 줄이고 넘치지 않는다`, async ({ page }) => {
    await actAs(page, "demo-reader-16", lang);
    for (const [width, height] of [
      [280, 653],
      [320, 568],
      [390, 844],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/rank?year=2025");
      await page.locator("nav + form button").click();
      await page.getByRole("searchbox").fill("a");
      await page.waitForTimeout(300);
      const seen = await page.getByRole("dialog").evaluate((el) => {
        const edges = (part: Element) => {
          const { top, bottom, left, right } = part.getBoundingClientRect();
          return { top, bottom, left, right };
        };
        const origins = [...el.querySelectorAll<HTMLElement>("[data-origin]")];
        const search = el.querySelector("form")!;
        const clear = search.querySelector("button[type=button]")!;
        return {
          dialog: edges(el),
          title: edges(el.querySelector("h2")!),
          close: edges(el.querySelector("[data-slot=dialog-close]")!),
          year: edges(el.querySelector("[aria-haspopup]")!),
          origins: origins.map(edges),
          fits: origins.every((each) => each.scrollWidth <= each.clientWidth && each.offsetHeight === 40),
          search: edges(search),
          clear: edges(clear),
          sameIcon:
            clear.querySelector("path")!.getAttribute("d") ===
            el.querySelector("[data-slot=dialog-close] path")!.getAttribute("d"),
        };
      });
      const { dialog, title, close, year, origins, search, clear } = seen;
      expect(title.right).toBeLessThanOrEqual(close.left);
      expect((title.top + title.bottom) / 2).toBeCloseTo((close.top + close.bottom) / 2, 0);
      expect(close.bottom).toBeLessThanOrEqual(year.top);
      // 구분은 검색창과 왼쪽 끝이 같고, 연도는 그 바로 옆에 선다
      expect(origins[0]!.left).toBeCloseTo(search.left, 0);
      expect(year.left - origins[1]!.right).toBeCloseTo(4, 0);
      expect(search.right).toBeLessThanOrEqual(dialog.right);
      expect((year.top + year.bottom) / 2).toBeCloseTo((origins[0]!.top + origins[0]!.bottom) / 2, 0);
      expect(year.bottom).toBeLessThanOrEqual(search.top);
      expect(year.right).toBeLessThanOrEqual(search.right);
      expect(seen.fits).toBe(true);
      expect(clear.right - clear.left).toBeGreaterThanOrEqual(48);
      expect(clear.bottom - clear.top).toBeGreaterThanOrEqual(48);
      expect(seen.sameIcon).toBe(false);
      if (width !== 280) continue;
      // 키보드로도 보이는 순서대로 간다
      await page.locator("[data-origin]").first().focus();
      await page.keyboard.press("Tab");
      await expect(page.locator("[data-origin]").last()).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(page.locator("[role=dialog] [aria-haspopup]")).toBeFocused();
      // 연도를 바꿔도 국내/외국은 제자리다
      const groups = page.getByRole("dialog").locator("[data-origin]");
      const boxes = () => Promise.all([groups.first().boundingBox(), groups.last().boundingBox()]);
      const before = await boxes();
      await page.locator("[role=dialog] [aria-haspopup]").click();
      await page.locator("[data-year-list] button", { hasText: "2024" }).click();
      await expect(page.locator("[data-year-list]")).toHaveCount(0);
      await expect(page.locator("[role=dialog] [aria-haspopup]")).toContainText("2024");
      expect(await boxes()).toEqual(before);
    }
  });

for (const [name, width, height] of [
  ["시트", 390, 844],
  ["메뉴", 1440, 900],
] as const)
  test(`${name}에는 올해부터 2024년까지 있고, 앞선 해는 책이 있을 때만 나온다`, async ({ page }) => {
    test.setTimeout(40_000);
    await page.setViewportSize({ width, height });
    // 가려진 기록부에도 창이 남아 있다
    const shown = page.locator("[data-slot=dialog-content]:visible").first();
    const part = shown.getByRole("group", { includeHidden: true }).locator("> *");
    const rows = page.locator("[data-year-list]").last().locator("[role=menuitemradio], li button");
    const choice = (value: number) => rows.filter({ hasText: new RegExp(`^${value}년`) });
    const listed = async (expected: number[]) => {
      await expect(rows).toHaveCount(expected.length);
      expect((await rows.allTextContents()).map((text) => parseInt(text))).toEqual(expected);
      // 몇 해뿐이면 목록은 그만큼만 높고, 스크롤되지 않는다
      const list = page.locator("[data-year-list]").last();
      expect(await list.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
    };
    const closeYears = async () => {
      await page.waitForTimeout(400);
      await page.keyboard.press("Escape");
      await expect(rows).toHaveCount(0);
    };
    const openRankBook = async () => {
      await expect(page.locator("[data-rank-book]:visible").first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      await page.locator("[data-rank-book]:visible").first().click();
      await page.waitForTimeout(400);
      await part.first().click();
    };
    // 로그인하지 않으면 책이 있는 해를 모른다
    await page.goto("/rank");
    await openRankBook();
    await listed([2026, 2025, 2024]);

    // 이 사람은 2023년부터 책이 있다. 주소로 연 1987년에 꽂으면 그 해도 생긴다
    await actAs(page, name === "시트" ? "demo-reader-22" : "demo-reader-23");
    await page.goto("/");
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.goto(`${new URL(page.url()).pathname}?year=1987`);
    await page.getByRole("button", { name: "첫 책 추가" }).click();
    await page.getByRole("searchbox").fill("햄릿");
    await page.keyboard.press("Enter");
    await shown.getByRole("list", { name: "검색 결과" }).getByRole("button").first().click();
    await page.getByRole("button", { name: "1987년에 1권 추가" }).click();
    await expect(page.getByRole("option")).toHaveCount(1);
    await expect(shown).toHaveCount(0);
    const all = [2026, 2025, 2024, 2023, 1987];

    // 기록부
    await page.getByRole("button", { name: "1987년, 연도 고르기" }).click();
    await listed(all);
    await expect(choice(1987)).toContainText("1권");
    await choice(2026).click();
    await expect(rows).toHaveCount(0);
    // 책 추가 창
    await page.getByRole("button", { name: "책 추가", exact: true }).click();
    await shown.getByRole("button", { name: "2026년, 연도 고르기" }).click();
    await listed(all);
    await closeYears();
    await page.keyboard.press("Escape");
    await expect(shown).toHaveCount(0);
    // 어워드의 책 창. 새로 읽은 것으로도 같다
    await page.getByRole("link", { name: "어워드" }).click();
    for (const fresh of [false, true]) {
      if (fresh) await page.goto("/rank");
      await openRankBook();
      await listed(all);
      await choice(1987).click();
      await expect(part.first()).toHaveText("1987년");
      await expect(part.last()).toHaveText("기록부에 추가");
    }
  });

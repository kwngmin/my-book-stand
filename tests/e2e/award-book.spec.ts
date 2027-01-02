import { expect, test, type Page } from "@playwright/test";
import { currentYear } from "./years";

/** 이 파일만 쓰는 예시 사용자. 시험끼리는 다른 연도에 추가한다 */
const actAs = (page: Page, user = "demo-reader-8") =>
  page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
const card = (page: Page, n: number) => page.locator("[data-rank-book]:visible").nth(n);
const dialog = (page: Page) => page.getByRole("dialog");
const addButton = (page: Page) => dialog(page).getByRole("group").getByRole("button").last();
/** 추가할 연도를 고르는 버튼 */
const yearHalf = (page: Page) => dialog(page).getByRole("group").getByRole("button").first();
const added = (page: Page) => dialog(page).getByRole("status");
const close = async (page: Page) => {
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
};
const myTitles = async (page: Page, year: number) => {
  await page.goto("/");
  await expect(page.getByRole("listbox")).toBeVisible();
  const mine = await page.request.get(`/api/shelf/${new URL(page.url()).pathname.slice(3)}/${year}`);
  return ((await mine.json()) as { books: { title: string }[] }).books.map(({ title }) => title);
};
const slowActions = (page: Page, ms: number) =>
  page.route("**/*", async (route) => {
    if ("next-action" in route.request().headers()) await new Promise((resolve) => setTimeout(resolve, ms));
    await route.continue().catch(() => {});
  });

/** 위 왼쪽의 연도 메뉴에서 고른다 */
const pickYear = async (page: Page, year: number) => {
  await page
    .getByRole("main")
    .getByRole("button", { name: /연도 고르기$/ })
    .click();
  await page.getByRole("menuitemradio", { name: new RegExp(`^${year}년`) }).click();
};

for (const [name, width, height] of [
  ["바텀시트", 390, 844],
  ["바텀시트", 844, 390],
  ["가운데 창", 1440, 900],
] as const)
  test(`${width}×${height} 어워드의 책을 누르면 ${name}(으)로 뜨고, 닫으면 누른 카드로 초점이 돌아온다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await actAs(page);
    await page.goto(`/awards?year=${currentYear - 1}`);
    for (const n of [0, 4]) {
      const title = await page.locator("[data-ranking] h2").nth(n).textContent();
      await card(page, n).focus();
      await page.keyboard.press("Enter");
      await expect(dialog(page)).toHaveAccessibleName(title!);
      await page.waitForTimeout(400);
      const box = (await dialog(page).boundingBox())!;
      if (name === "바텀시트") expect(box.y + box.height).toBeCloseTo(height, 0);
      else expect(box.y + box.height / 2).toBeCloseTo(height / 2, 0);
      expect(box.x + box.width / 2).toBeCloseTo(width / 2, 0);
      // 예스24는 그 책의 상품 페이지다. 둘 다 새 창에서 열리고, 책 정보 아래에 기록부의 펼친 책과 같은 모양으로 나란히 선다
      const [yes24, aladin] = ["예스24", "알라딘"].map((store) =>
        dialog(page).getByRole("link", { name: `${title} — ${store}에서 보기(새 창)` }),
      );
      await expect(yes24!).toHaveAttribute("href", /^https:\/\/www\.yes24\.com\/.*\d/);
      await expect(aladin!).toHaveAttribute("href", /^https:\/\/www\.aladin\.co\.kr\//);
      const rects = [];
      for (const each of [yes24!, aladin!]) {
        await expect(each).toHaveAttribute("target", "_blank");
        rects.push((await each.boundingBox())!);
      }
      expect(rects[0]!.y).toBe(rects[1]!.y);
      expect(rects[1]!.x - rects[0]!.x - rects[0]!.width).toBeGreaterThanOrEqual(7.9);
      const add = (await addButton(page).boundingBox())!;
      for (const { height } of [add, ...rects]) expect(height).toBeGreaterThanOrEqual(48);
      expect(rects[0]!.y + rects[0]!.height).toBeLessThanOrEqual(add.y);
      expect(add.y + add.height).toBeLessThanOrEqual(height);
      // 출처 문구는 화면에만 있다
      await expect(dialog(page).getByText("예시 책 정보")).toHaveCount(0);
      await expect(page.getByRole("contentinfo", { includeHidden: true })).toContainText("예시 책 정보");
      await close(page);
      await expect(card(page, n)).toBeFocused();
    }
  });

test("추가하면 버튼이 추가됨으로 바뀌고 다시 열어도 그대로다. 저장하는 중에 다른 책을 열어도 섞이지 않는다", async ({
  page,
}) => {
  test.setTimeout(40_000);
  await actAs(page);
  const have = await myTitles(page, currentYear - 2);
  const haveLastYear = await myTitles(page, currentYear - 1);
  await page.goto(`/awards?year=${currentYear - 2}`);
  await page.waitForLoadState("networkidle");
  const titles = await page.locator("[data-ranking] h2").allTextContents();
  /** 순위에는 있고 내 독서기록부에는 없는 책 */
  const mark = titles.findIndex((title) => !have.includes(title));
  const other = mark === 0 ? 1 : 0;
  await slowActions(page, 1500);
  await card(page, mark).click();
  const before = await addButton(page).evaluate((el) => (el as HTMLElement).offsetHeight);
  await addButton(page).click();
  await expect(addButton(page)).toBeDisabled({ timeout: 150 });
  await expect(addButton(page)).toHaveAttribute("aria-busy", "true");
  await expect(addButton(page)).toBeFocused();
  await close(page);

  // 저장하는 중에 연 다른 책은 저장하는 중이 아니다
  await card(page, other).click();
  await expect(addButton(page)).toHaveText(have.includes(titles[other]!) ? "추가됨" : "독서기록부에 추가");
  await expect(addButton(page)).not.toHaveAttribute("aria-busy", "true");
  await close(page);
  // 저장하는 중에 연도도 바꾼다
  await pickYear(page, currentYear - 1);
  await expect(page).toHaveURL(new RegExp(`year=${currentYear - 1}`));
  await page.waitForTimeout(1700);
  const others = page.locator("[data-rank-book]:visible");
  for (let i = 0; i < Math.min(4, await others.count()); i++) {
    await others.nth(i).click();
    const mine = haveLastYear.includes((await dialog(page).getByRole("heading").textContent())!);
    await expect(added(page)).toHaveText(mine ? "추가됨" : "");
    await close(page);
  }
  await pickYear(page, currentYear - 2);
  await expect(page).toHaveURL(new RegExp(`year=${currentYear - 2}`));
  await expect(page.getByText(`${currentYear - 2}년에 많이 읽은 책`)).toBeAttached();
  await card(page, mark).click();
  await expect(added(page)).toHaveText("추가됨");
  await expect(addButton(page)).toBeDisabled();
  expect(await addButton(page).evaluate((el) => (el as HTMLElement).offsetHeight)).toBe(before);
  await close(page);

  // 다른 화면에 다녀와도 그대로고, 독서기록부에서 빼면 다시 추가할 수 있다
  const nav = page.getByRole("navigation", { name: "화면" });
  await nav.getByRole("link", { name: "독서기록부" }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await pickYear(page, currentYear - 2);
  await page.getByRole("button", { name: "목록 열기" }).click();
  // 연도가 바뀌기 전에 누르면 보던 해의 같은 책이 빠진다
  await expect(dialog(page)).toHaveAccessibleName(`${currentYear - 2}년도 독서기록부`);
  const row = page.locator("[data-row]").filter({ hasText: titles[mark]! });
  await row.getByRole("button", { name: /독서기록부에서 빼기$/ }).click();
  await page.getByRole("button", { name: "책 빼기" }).click();
  await expect(row).toHaveCount(0);
  await page.waitForTimeout(1700);
  await close(page);
  await nav.getByRole("link", { name: "어워드" }).click();
  await expect(page.locator("[data-ranking]:visible")).toBeVisible();
  await pickYear(page, currentYear - 2);
  await expect(page.getByText(`${currentYear - 2}년에 많이 읽은 책`)).toBeAttached();
  await card(page, mark).click();
  await expect(addButton(page)).toBeEnabled();
});

test("독서기록부에 있는 책은 추가됨으로 보이고 누를 수 없다", async ({ page }) => {
  await actAs(page);
  const have = await myTitles(page, currentYear - 3);
  await page.goto(`/awards?year=${currentYear - 3}`);
  await page.waitForLoadState("networkidle");
  const titles = await page.locator("[data-ranking] h2").allTextContents();
  const mark = titles.findIndex((title) => have.includes(title));
  await card(page, mark).click();
  await expect(addButton(page)).toHaveText("추가됨");
  await expect(addButton(page)).toBeDisabled();
  await expect(yearHalf(page)).toHaveText(`${currentYear - 3}년`);
  // 꺼진 색은 글자색의 10%와 38%다. 버튼 전체를 흐리게 하지 않고, 켜져 있는 연도 쪽은 그대로다
  const look = (half: ReturnType<typeof addButton>) =>
    half.evaluate((el) => {
      const { color, backgroundColor, opacity } = getComputedStyle(el);
      const alpha = (value: string) => Number(/\/ ([\d.]+)\)$/.exec(value)?.[1] ?? 1);
      return { ink: alpha(color), back: alpha(backgroundColor), opacity };
    });
  expect(await look(addButton(page))).toEqual({ ink: 0.38, back: 0.1, opacity: "1" });
  expect(await look(yearHalf(page))).toEqual({ ink: 1, back: 1, opacity: "1" });
});

/** 이 연도의 순위에서 아직 추가하지 않은 첫 책을 연다 */
async function openAddable(page: Page) {
  await page.waitForLoadState("networkidle");
  for (let i = 0; i < 10; i++) {
    await card(page, i).click();
    await page.waitForTimeout(300);
    if (await addButton(page).isEnabled()) return;
    await close(page);
  }
  throw new Error("추가할 수 있는 책이 없다");
}

test("연결이 끊기면 창에 알리고 다시 누를 수 있다", async ({ page }) => {
  await actAs(page);
  await page.goto(`/awards?year=${currentYear - 1}`);
  await page.waitForLoadState("networkidle");
  await page.route("**/*", (route) =>
    "next-action" in route.request().headers() ? route.abort() : route.continue(),
  );
  await openAddable(page);
  await addButton(page).click();
  await expect(dialog(page).getByRole("alert")).not.toHaveText("");
  await expect(addButton(page)).toBeEnabled();
});

test("로그인하지 않은 사람이 추가를 누르면 로그인 화면으로 간다", async ({ page }) => {
  await page.goto(`/awards?year=${currentYear - 1}`);
  await card(page, 0).click();
  await dialog(page).getByRole("link", { name: "독서기록부에 추가", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(dialog(page)).toHaveCount(0);
});

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [1440, 900],
] as const)
  test(`${width}×${height} 네 화면의 제목 줄은 글자의 왼쪽 끝과 높이, 굵기가 같다`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await actAs(page);
    await page.goto("/");
    await expect(page.getByRole("listbox")).toBeVisible();
    const shelf = new URL(page.url()).pathname;
    const seen: Record<string, unknown> = {};
    for (const path of [shelf, `${shelf}?view=library`, "/awards", "/support"]) {
      await page.goto(path);
      // 기록부와 어워드에서는 화면 이름 대신 연도 버튼이 보인다
      const years = path === shelf || path === "/awards";
      const text = page.locator(`main ${years ? "button" : "h1"}.bar-title:visible`);
      await expect(text).toHaveCount(1);
      await page.waitForTimeout(250);
      seen[path] = await text.evaluate((el) => {
        const first = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()!;
        const range = document.createRange();
        range.selectNodeContents(first);
        const { x, y, height } = range.getBoundingClientRect();
        const { fontSize, lineHeight, fontWeight } = getComputedStyle(el);
        return { x: Math.round(x), y, height, fontSize, lineHeight, fontWeight };
      });
    }
    for (const [path, each] of Object.entries(seen)) expect(each, path).toEqual(seen[shelf]);
    expect(seen[shelf]).toMatchObject({
      // 레일의 폭만큼 들어온다
      x: 16 + (width === 844 ? 80 : width === 1440 ? 96 : 0),
      fontSize: "19px",
      lineHeight: "28px",
      fontWeight: "700",
    });
  });

test("추가 버튼의 연도는 실제로 담기는 연도다. 뒤로 · 앞으로 가서 순위의 연도가 바뀌어도 같다", async ({
  page,
}) => {
  await page.context().addCookies([{ name: "lang", value: "ko", url: "http://127.0.0.1:3113" }]);
  // 세 해 모두 순위에 아직 추가하지 않은 책이 있는 사람. 다른 시험이 그 책을 먼저 추가하지 않게 따로 쓴다
  await actAs(page, "demo-reader-11");
  const sent: { isbn13s: string[]; year: number }[] = [];
  // 담지는 않고 무엇을 담으려 했는지만 본다
  await page.route("**/*", (route) => {
    if (!("next-action" in route.request().headers())) return route.continue();
    sent.push((route.request().postDataJSON() as typeof sent)[0]!);
    return route.abort();
  });
  const nav = page.getByRole("navigation", { name: "화면" });
  const button = addButton(page);
  /** 열려 있지 않으면 추가할 수 있는 책을 열고, 연도 버튼에 적힌 연도와 보낸 연도를 견준다 */
  const check = async (year?: number) => {
    await page.waitForTimeout(500);
    if ((await dialog(page).count()) === 0) await openAddable(page);
    const label = parseInt((await yearHalf(page).textContent())!);
    if (year) expect(label).toBe(year);
    const before = sent.length;
    await button.click();
    await expect.poll(() => sent.length).toBe(before + 1);
    expect(sent.at(-1)!.year).toBe(label);
    await expect(button).toBeEnabled();
  };
  await page.goto(`/awards?year=${currentYear - 2}`);
  await check(currentYear - 2);
  await close(page);
  // 연도를 바꾼 뒤에 연 창
  await pickYear(page, currentYear - 1);
  await expect(page.getByText(`${currentYear - 1}년에 많이 읽은 책`)).toBeAttached();
  await check(currentYear - 1);
  await close(page);
  // 올해의 순위에서 연 채로 뒤로 갔다가 앞으로 온다
  await nav.getByRole("link", { name: "독서기록부" }).click();
  await expect(page).toHaveURL(/\/s\//);
  await nav.getByRole("link", { name: "어워드" }).click();
  await expect(page.getByText(`${currentYear}년에 많이 읽은 책`)).toBeAttached();
  await check(currentYear);
  await page.goBack();
  await expect(page).toHaveURL(/\/s\//);
  await expect(dialog(page)).toHaveCount(0);
  await page.goForward();
  await expect(page).toHaveURL(/\/awards/);
  await check(currentYear);
  // 연 채로 주소의 연도만 바뀐다
  await page.evaluate((year) => {
    const url = new URL(location.href);
    url.searchParams.set("year", String(year));
    history.pushState(null, "", url);
  }, currentYear - 2);
  await check();
  await page.goBack();
  await check();
});

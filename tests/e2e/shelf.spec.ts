import { expect, test, type Locator, type Page, type Route } from "@playwright/test";

// 책장 기록을 바꾸는 시험은 서로 겹치지 않게 다른 연도의 책을 쓴다.
const VISITOR = "/s/dem2reader";

async function signIn(page: Page, query = "") {
  await page.goto("/login");
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  if (query) await page.goto(new URL(page.url()).pathname + query);
  await expect(page.getByRole("listbox")).toBeVisible();
}

const activeTitle = (page: Page) => page.locator("[role=listbox] ~ div h2");
/** 화면 글에는 없고 낭독기에만 알린다 */
const count = (page: Page, text: string) => page.locator("main > [aria-live]", { hasText: text });
/** 책장과 어워드 위 왼쪽의 연도. 누르면 데스크톱은 메뉴, 휴대폰은 바텀시트가 뜬다 */
const yearButton = (page: Page) => page.getByRole("button", { name: /연도 고르기$/ });
const newer = (page: Page) => page.getByRole("button", { name: "다음 연도" });
const older = (page: Page) => page.getByRole("button", { name: "이전 연도" });
async function pickYear(page: Page, year: number) {
  await yearButton(page).click();
  const name = new RegExp(`^${year}년`);
  await page
    .getByRole("menuitemradio", { name })
    .or(page.getByRole("dialog").getByRole("button", { name }))
    .click();
  await expect(yearButton(page)).toHaveText(`${year}년`);
}
/** 네 화면을 오가는 툴바 */
const tab = (page: Page, name: "기록부" | "내 서재" | "서재" | "어워드" | "둘러보기") =>
  page.getByRole("navigation", { name: "화면" }).getByRole("link", { name });
const openList = (page: Page) => page.getByRole("button", { name: "목록 열기" }).click();
const closeList = async (page: Page) => {
  await page.getByRole("dialog").getByRole("button", { name: "닫기" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
};
/** 2025년의 앞쪽 책들을 바꿔치기한다 */
const fakeBooks = (page: Page, fakes: object[]) =>
  page.route("**/api/shelf/*/2025", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { books: object[] };
    const books = body.books.map((book, i) => ({ ...book, ...fakes[i] }));
    await route.fulfill({ response, json: { ...body, books } });
  });
const selected = (page: Page) => page.locator("[role=option][aria-selected=true]");

test("방향키로 넘기면 선택된 책이 낭독기에 전달되고 펼쳐진다", async ({ page }) => {
  await signIn(page);
  await page.getByRole("listbox").focus();
  await expect(activeTitle(page)).toHaveText("데미안");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(activeTitle(page)).toHaveText("1984");
  const id = await selected(page).getAttribute("id");
  await expect(page.getByRole("listbox")).toHaveAttribute("aria-activedescendant", id!);
  await page.keyboard.press("End");
  await expect(selected(page)).toHaveAttribute("aria-posinset", "100");
  // 화면 근처의 책만 그린다
  expect(await page.getByRole("option").count()).toBeLessThan(70);
});

test("별점은 새로고침해도 남고, 같은 점수를 다시 누르면 지워진다", async ({ page }) => {
  await signIn(page, "?year=2025");
  const stars = page.locator("main").getByRole("group", { name: /별점$/ }).first();
  const four = stars.getByRole("button", { name: /^4점/ });
  await four.click();
  await expect(four).toHaveAttribute("aria-pressed", "true");
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(four).toHaveAttribute("aria-pressed", "true");
  await four.click();
  await expect(four).toHaveAttribute("aria-pressed", "false");
});

test("목록에서 빼고, 플로팅 버튼으로 다시 꽂는다", async ({ page }) => {
  await signIn(page, "?year=2024");
  await expect(count(page, "2024년 4권")).toHaveCount(1);
  const title = await activeTitle(page).textContent();

  // 목록에서 빼면 초점이 다음 줄의 빼기 버튼으로 간다
  await openList(page);
  await expect(page.locator("[data-row]").first()).toBeVisible();
  const remove = page.locator("[data-row]").getByRole("button", { name: /독서기록부에서 빼기$/ });
  // 목록에는 구매 버튼이 없고, 표지가 예스24 상품 페이지로 가는 링크다
  const links = page.locator("[data-row]").first().getByRole("link");
  await expect(links).toHaveCount(1);
  await expect(links).toHaveAccessibleName(/예스24에서 보기/);
  const next = await remove.nth(1).getAttribute("aria-label");
  await remove.first().click();
  await page.getByRole("button", { name: "책 빼기" }).click();
  await expect(remove.first()).toHaveAttribute("aria-label", next!);
  await expect(remove.first()).toBeFocused();
  await expect(count(page, "2024년 3권")).toHaveCount(1);

  await closeList(page);
  await page.getByRole("button", { name: "책 추가" }).click();
  await page.getByRole("searchbox").fill(title!);
  await page.keyboard.press("Enter");
  await page.getByRole("list", { name: "검색 결과" }).getByRole("button").first().click();
  await expect(page.getByRole("combobox", { name: "연도" })).toHaveValue("2024");
  await page.getByRole("button", { name: "2024년에 1권 추가" }).click();
  await expect(count(page, "2024년 4권")).toHaveCount(1);
  await expect(activeTitle(page)).toHaveText(title!);
});

test("화살표로 넘기고, 양 끝에서는 그쪽을 누를 수 없다", async ({ page }) => {
  await signIn(page);
  const prev = page.getByRole("button", { name: "이전 책" });
  const next = page.getByRole("button", { name: "다음 책" });
  await expect(prev).toBeDisabled();
  await prev.click({ force: true });
  await expect(selected(page)).toHaveAttribute("aria-posinset", "1");
  await next.click();
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(selected(page)).toHaveAttribute("aria-posinset", "3");
  await expect(prev).toBeEnabled();
  // 예스24 버튼은 지금 펼친 책의 상품 페이지로 간다
  await expect(activeTitle(page)).toHaveText("1984");
  await expect(page.getByRole("link", { name: "1984 — 예스24에서 보기(새 창)" })).toHaveAttribute(
    "href",
    /yes24\.com\/.*1984/,
  );
  await page.getByRole("listbox").focus();
  await page.keyboard.press("End");
  await expect(next).toBeDisabled();
  await expect(prev).toBeEnabled();
});

test("별점을 주면 효과가 나오고 사라진다. 지울 때와 동작 줄이기에서는 나오지 않는다", async ({ page }) => {
  await signIn(page, "?year=2025");
  await page.getByRole("button", { name: "다음 책" }).click();
  const stars = page.locator("main").getByRole("group", { name: /별점$/ }).first();
  await page.waitForTimeout(600);
  const one = stars.getByRole("button", { name: /^1점/ });
  const burst = page.locator("[data-burst]");
  await one.click();
  await expect(burst).toHaveCount(1);
  await expect(burst).toHaveCount(0);
  await one.click();
  await expect(one).toHaveAttribute("aria-pressed", "false");
  await expect(burst).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await one.click();
  await expect(one).toHaveAttribute("aria-pressed", "true");
  await expect(burst).toBeHidden();
});

test("내 서재는 같은 책을 한 번만 보여 주고, 누르면 가장 최근 연도에서 펼쳐진다", async ({ page }) => {
  await signIn(page, "?year=2024");
  const library = tab(page, "내 서재");
  await library.click();
  await expect(library).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveURL(/view=library/);
  await expect(page.getByRole("button", { name: "책 추가" })).toBeVisible();
  await expect(page.getByRole("group", { name: "연도" })).toHaveCount(0);
  const rows = page.locator("[data-library-book]");
  await expect(rows.first()).toBeVisible();
  const titles = await rows.locator("span.min-w-0 > span:first-child").allTextContents();
  expect(new Set(titles).size).toBe(titles.length);
  // 여러 해에 추가한 책도 한 줄이고, 연도를 최근 것부터 모두 적는다
  const years = page.locator("[data-library] li", { hasText: "월든" }).first().locator("[data-years]");
  await expect(years.locator("[aria-hidden]")).toHaveText(/^#2026( #20\d\d)*$/);
  await expect(years.locator(".sr-only")).toHaveText(/^2026년(, 20\d\d년)*에 추가$/);
  const book = page.locator("[data-library] li", { hasText: "월든" }).first();
  // 행 전체가 책을 여는 버튼이다. 예스24 링크는 펼쳐진 책에 있다
  await expect(page.locator("[data-library]").getByRole("link")).toHaveCount(0);
  await book.scrollIntoViewIfNeeded();
  const row = (await book.boundingBox())!;
  expect((await book.getByRole("button").boundingBox())!.width).toBe(row.width);
  await page.mouse.click(row.x + row.width - 4, row.y + row.height / 2);
  await expect(yearButton(page)).toHaveText("2026년");
  await expect(activeTitle(page)).toHaveText("월든");
  await expect(page.getByRole("listbox")).toBeFocused();
  await expect(page.getByRole("link", { name: "월든 — 예스24에서 보기(새 창)" })).toBeVisible();
  // 뒤로 가면 보던 화면과 연도로 돌아온다
  await page.goBack();
  await expect(library).toHaveAttribute("aria-current", "page");
  await expect(page.locator("[data-library]")).toBeVisible();
  await page.goBack();
  await expect(tab(page, "기록부")).toHaveAttribute("aria-current", "page");
  await expect(yearButton(page)).toHaveText("2024년");
  await page.goForward();
  await expect(page.locator("[data-library]")).toBeVisible();
});

for (const [who, width, height] of [
  ["주인", 390, 844],
  ["주인", 1440, 900],
  ["방문자", 390, 844],
  ["방문자", 1440, 900],
  ["방문자", 568, 320],
] as const) {
  test(`${who}가 ${width}×${height} 내 서재에서 연 책은 정보를 못 불러왔어도 예스24 상품 링크가 보인다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const states = ["pending", "missing", "ready"] as const;
    // 실제 응답(book-info.ts 의 placeholder)처럼 제목과 이미지가 없고 링크는 상품 번호로 만든 주소다
    const unknown = (status: string) => ({
      status,
      title: "",
      author: "",
      publisher: "",
      coverUrl: null,
      spineUrl: null,
    });
    let ids: string[] = [];
    await page.route("**/api/library/*", async (route) => {
      const response = await route.fetch();
      const { books } = (await response.json()) as { books: { id: string; year: number }[] };
      const chosen = books.filter((book) => book.year === 2026).slice(0, 3);
      ids = chosen.map(({ id }) => id);
      const json = {
        books: chosen.map((book, i) => ({
          ...book,
          ...(states[i] === "ready" ? {} : unknown(states[i]!)),
        })),
      };
      await route.fulfill({ response, json });
    });
    await page.route("**/api/shelf/*/2026", async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as { books: { id: string; itemId: number }[] };
      const books = body.books.map((book) => {
        const i = ids.indexOf(book.id);
        const link = `https://www.yes24.com/product/goods/${i}`;
        return i < 0 ? book : { ...book, link, ...(states[i] === "ready" ? {} : unknown(states[i]!)) };
      });
      await route.fulfill({ response, json: { ...body, books } });
    });
    if (who === "주인") {
      await signIn(page);
      await page.goto(`${new URL(page.url()).pathname}?year=2024&view=library`);
    } else await page.goto(`${VISITOR}?year=2024&view=library`);
    // 다른 해의 책장으로 넘어가며 펼쳐지는 것(첫 책)과 그 해 안에서 펼쳐지는 것을 모두 본다
    for (const i of states.keys()) {
      await page.locator("[data-library-book]").nth(i).click();
      const link = page.locator("main [data-on]").getByRole("link", { name: /예스24에서 보기/ });
      await expect(link).toHaveAttribute("href", `https://www.yes24.com/product/goods/${i}`);
      await expect(link).toBeVisible();
      await expect(link).toBeInViewport({ ratio: 1 });
      await link.click({ trial: true }); // 다른 것에 가려지지 않았다
      await tab(page, who === "주인" ? "내 서재" : "서재").click();
    }
    await page.unrouteAll({ behavior: "wait" });
  });
}

/** 내 서재에 보이는 [제목, 저자 · 출판사, 연도] */
const libraryRows = (page: Page) =>
  page
    .locator("[data-library-book] span.min-w-0")
    .evaluateAll((els) => els.map((el) => [...el.children].map((child) => child.textContent)));
const sortButton = (page: Page) => page.getByRole("button", { name: "정렬하기" });
const libraryScroll = (page: Page) => page.locator("[data-library]").evaluate((el) => el.scrollTop);
/** 내 서재 응답의 책을 바꿔치기한다 */
const fakeLibrary = (page: Page, change: (books: LibraryRow[]) => object[]) =>
  page.route("**/api/library/*", async (route) => {
    const response = await route.fetch();
    const { books } = (await response.json()) as { books: LibraryRow[] };
    await route.fulfill({ response, json: { books: change(books) } });
  });
interface LibraryRow {
  id: string;
  title: string;
  rating: number | null;
}

test("넓은 화면에서 정렬하기는 메뉴로 뜨고, 고르면 맨 위부터 그 순서로 보인다. 새로고침하면 처음 순서다", async ({
  page,
}) => {
  await signIn(page);
  const list = (await page.getByRole("button", { name: "목록 열기" }).boundingBox())!;
  await tab(page, "내 서재").click();
  await expect(page.locator("[data-library-book]").first()).toBeVisible();
  // 책장의 목록 열기와 같은 자리, 같은 크기다
  expect(await sortButton(page).boundingBox()).toEqual(list);
  const recent = await libraryRows(page);
  await page.locator("[data-library]").evaluate((el) => el.scrollTo({ top: 1000 }));
  await expect.poll(() => libraryScroll(page)).toBe(1000);

  const pick = async (name: string) => {
    await sortButton(page).click();
    await page.getByRole("menuitemradio", { name }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
  };
  await sortButton(page).click();
  const options = page.getByRole("menuitemradio");
  await expect(options).toHaveText(["최근 추가순", "제목순", "저자순", "별점 높은 순"]);
  await expect(options.first()).toHaveAttribute("aria-checked", "true");
  // 고르지 않고 닫으면 보던 자리 그대로다
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(sortButton(page)).toBeFocused();
  expect(await libraryScroll(page)).toBe(1000);
  expect((await libraryRows(page)).slice(0, 40)).toEqual(recent.slice(0, 40));

  await pick("제목순");
  await expect(page.locator("[data-library-book]").first()).toContainText("1984");
  expect(await libraryScroll(page)).toBe(0);
  const korean = new Intl.Collator("ko", { numeric: true });
  const titles = (await libraryRows(page)).map(([title]) => title!);
  expect(titles).toEqual(titles.toSorted(korean.compare));
  await pick("저자순");
  await expect.poll(async () => (await libraryRows(page))[0]![0]).not.toBe("1984");
  const authors = (await libraryRows(page)).map(([, author]) => author!);
  expect(authors).toEqual(authors.toSorted(korean.compare));

  // 화면을 오가도 남고, 새로고침하면 처음으로 돌아간다
  await tab(page, "어워드").click();
  await expect(page.getByRole("heading", { name: "어워드" })).toBeVisible();
  await tab(page, "내 서재").click();
  await expect(page.locator("[data-library-book]").first()).toBeVisible();
  expect((await libraryRows(page)).map(([, author]) => author!).slice(0, 40)).toEqual(authors.slice(0, 40));
  await sortButton(page).click();
  await expect(page.getByRole("menuitemradio", { name: "저자순" })).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await expect(page.locator("[data-library-book]").first()).toBeVisible();
  expect((await libraryRows(page)).slice(0, 40)).toEqual(recent.slice(0, 40));
});

test("휴대폰에서 정렬하기는 바텀시트로 뜨고, 못 불러온 책은 맨 뒤에 있다가 불러오면 제자리로 간다", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  let loaded = false;
  await fakeLibrary(page, (books) =>
    ["하나", "둘", "셋", "넷"].map((title, i) => ({
      ...books[i],
      title: title === "셋" && !loaded ? "불러오는 중" : title,
      status: title === "셋" && !loaded ? "pending" : "ready",
      rating: [null, 3, 5, 3][i],
    })),
  );
  await signIn(page);
  await tab(page, "내 서재").tap();
  const titles = async () => (await libraryRows(page)).map(([title]) => title);
  await expect.poll(titles).toEqual(["하나", "둘", "불러오는 중", "넷"]);
  const sheet = page.getByRole("dialog", { name: "정렬" });
  await sortButton(page).tap();
  await expect(sheet.getByRole("listitem")).toHaveText(["최근 추가순", "제목순", "저자순", "별점 높은 순"]);
  await expect(sheet.locator("[aria-current=true]")).toHaveText("최근 추가순");
  await page.waitForTimeout(400);
  const box = (await sheet.boundingBox())!;
  expect(box.y + box.height).toBe(844);
  for (const row of await sheet.getByRole("listitem").all())
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  await sheet.getByRole("button", { name: "제목순" }).tap();
  await expect(sheet).toHaveCount(0);
  await expect(sortButton(page)).toBeFocused();
  await expect.poll(titles).toEqual(["넷", "둘", "하나", "불러오는 중"]);
  // 뒤이어 다시 받아도 고른 정렬이 남는다
  loaded = true;
  await expect.poll(titles, { timeout: 8000 }).toEqual(["넷", "둘", "셋", "하나"]);
  await sortButton(page).tap();
  await expect(sheet.locator("[aria-current=true]")).toHaveText("제목순");
  await sheet.getByRole("button", { name: "별점 높은 순" }).tap();
  await expect.poll(titles).toEqual(["셋", "둘", "넷", "하나"]);
  await context.close();
});

test("책이 없거나 불러오지 못한 내 서재에는 정렬하기가 없다", async ({ page }) => {
  await signIn(page);
  await page.route("**/api/library/*", (route) => route.fulfill({ status: 500, body: "{}" }));
  await tab(page, "내 서재").click();
  await expect(page.getByText("서재를 불러오지 못했습니다")).toBeVisible();
  await expect(sortButton(page)).toHaveCount(0);
  await page.unroute("**/api/library/*");
  await fakeLibrary(page, () => []);
  await page.getByRole("button", { name: "다시 시도" }).click();
  await expect(page.getByText("아직 추가한 책이 없습니다")).toBeVisible();
  await expect(sortButton(page)).toHaveCount(0);
});

test("세 화면을 오가도 툴바는 그대로 있고, 홈은 보던 연도와 책으로 돌아온다", async ({ page }) => {
  await signIn(page);
  const nav = await page.getByRole("navigation", { name: "화면" }).elementHandle();
  const place = await nav!.boundingBox();
  const add = page.getByRole("button", { name: "책 추가", exact: true });
  const addPlace = await add.boundingBox();
  await pickYear(page, 2025);
  await expect(page.getByRole("option").first()).toHaveAttribute("aria-setsize", "36");
  await page.getByRole("listbox").focus();
  await page.keyboard.press("ArrowRight");
  await expect(selected(page)).toHaveAttribute("aria-posinset", "2");
  await expect(page.locator("main [data-on] h2")).toBeVisible(); // 넘기는 동안에는 앞의 책 이름이 남아 있다
  const book = await activeTitle(page).textContent();
  const size = await page.getByRole("listbox").boundingBox();
  await tab(page, "내 서재").click();
  await expect(page.locator("[data-library-book]").first()).toBeVisible();
  await tab(page, "어워드").click();
  await expect(page.getByText("2026년에 많이 읽은 책")).toBeVisible();
  await expect(tab(page, "어워드")).toHaveAttribute("aria-current", "page");
  await expect(tab(page, "어워드")).toHaveText("어워드");
  await expect(yearButton(page)).toHaveText("2026년");
  expect(await add.boundingBox()).toEqual(addPlace);
  // 서버가 느려도 홈은 기다리지 않고 보인다
  await page.route("**/s/**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  });
  await tab(page, "기록부").click();
  await expect(page.getByRole("listbox")).toBeVisible({ timeout: 1500 });
  await expect(activeTitle(page)).toHaveText(book!);
  await expect(yearButton(page)).toHaveText("2025년");
  expect(await page.getByRole("listbox").boundingBox()).toEqual(size);
  // 새로 그린 것이 아니라 같은 툴바다
  expect(await nav!.isVisible()).toBe(true);
  expect(await nav!.boundingBox()).toEqual(place);
});

test("남의 책장에서 순위를 보고 홈을 누르면 그 책장으로, 곧장 들어왔으면 내 책장이나 소개 화면으로 간다", async ({
  page,
}) => {
  await page.goto("/rank");
  await tab(page, "기록부").click();
  await expect(page.getByRole("link", { name: "로그인하고 시작하기" }).first()).toBeVisible();
  await expect(page).toHaveURL(/:\d+\/$/);
  await signIn(page);
  const mine = new URL(page.url()).pathname;
  await page.goto(`${VISITOR}?year=2025`);
  await tab(page, "어워드").click();
  await page.waitForURL(/\/rank\?from=dem2reader/);
  await tab(page, "기록부").click();
  await expect(page).toHaveURL(/\/s\/dem2reader\?year=2025/);
  await page.goto("/rank");
  await tab(page, "내 서재").click();
  await expect(page).toHaveURL(new RegExp(`${mine}\\?view=library`));
  await expect(page.locator("[data-library-book]").first()).toBeVisible();
});

test("남의 책장에서도 내 서재는 그 책장의 것이고, 내 책장으로 돌아갈 수 있다", async ({ page }) => {
  await signIn(page);
  const mine = new URL(page.url()).pathname;
  await page.goto(`${VISITOR}?view=library`);
  await expect(page.locator("[data-library-book]").first()).toBeVisible();
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await page.getByRole("menuitem", { name: "내 독서기록부" }).click();
  await page.waitForURL(new RegExp(mine));
  await expect(page.getByRole("button", { name: "책 추가" })).toBeVisible();
});

test("주지 않은 별도 준 별과 같은 채운 모양이고, 색만 흐린 무채색이다", async ({ page }) => {
  await signInAs(page, "demo-reader-7"); // 예시 계정의 별점은 다른 테스트가 함께 고친다
  await openList(page);
  const row = page.getByRole("dialog").getByRole("group", { name: /별점$/ }).last();
  await row.getByRole("button").nth(1).click();
  await expect(row.getByRole("button").nth(1)).toHaveAttribute("aria-pressed", "true");
  const stars = await row.locator("button > span:first-child svg").evaluateAll((icons) =>
    icons.map((icon) => ({
      shape: icon.querySelector("path")!.getAttribute("d"),
      color: getComputedStyle(icon).color,
    })),
  );
  expect(new Set(stars.map(({ shape }) => shape)).size).toBe(1);
  const gold = await row.evaluate((el) => {
    const probe = el.appendChild(document.createElement("i"));
    probe.style.color = "var(--gold)";
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
  const grey = "rgb(112, 112, 112)";
  expect(stars.map(({ color }) => color)).toEqual([gold, gold, grey, grey, grey]);
});

test("남의 책장에서는 준 별만 보이고, 평가가 없으면 글로 알린다. 책을 넘겨도 아래가 움직이지 않는다", async ({
  page,
}) => {
  const ratings = [4, null, 1, 5];
  await fakeBooks(
    page,
    ratings.map((rating) => ({ title: "같은 제목", rating })),
  );
  await page.goto(VISITOR);
  await pickYear(page, 2025);
  const name = (rating: number) => `5점 만점에 ${rating}점`;
  await expect(page.getByRole("img", { name: name(4) })).toBeVisible();
  await page.getByRole("listbox").focus();
  const places: number[] = [];
  for (const [i, rating] of ratings.entries()) {
    if (i) await page.keyboard.press("ArrowRight");
    await expect(selected(page)).toHaveAttribute("aria-posinset", String(i + 1));
    const caption = page.locator("[role=listbox] ~ div:has(> h2)");
    const shown = rating
      ? caption.getByRole("img", { name: name(rating) })
      : caption.getByText("별점 평가 없음");
    await expect(shown).toBeVisible();
    await expect(shown.locator("svg")).toHaveCount(rating ?? 0);
    const off = await shown.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const [inner, outer] = [range, el.closest("div:has(> h2)")!].map((x) => x.getBoundingClientRect());
      return Math.abs(inner!.x + inner!.width / 2 - outer!.x - outer!.width / 2);
    });
    expect(off).toBeLessThanOrEqual(1);
    places.push((await caption.getByRole("link").first().boundingBox())!.y);
  }
  expect(new Set(places).size).toBe(1);

  await openList(page);
  const rows = page.locator("[data-row]");
  const heights: number[] = [];
  for (const [i, rating] of ratings.entries()) {
    const row = rows.nth(i);
    const shown = rating ? row.getByRole("img", { name: name(rating) }) : row.getByText("별점 평가 없음");
    await expect(shown.locator("svg")).toHaveCount(rating ?? 0);
    const left = await shown.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el.querySelector("path") ?? el);
      const first = el.querySelector("path") ?? range;
      return (
        first.getBoundingClientRect().x - el.closest("li")!.querySelector("h3")!.getBoundingClientRect().x
      );
    });
    expect(Math.abs(left)).toBeLessThanOrEqual(1.5);
    heights.push(await shown.evaluate((el: HTMLElement) => el.offsetHeight)); // 창이 커지는 중에도 같다
  }
  expect(new Set(heights).size).toBe(1);
});

test("가득 찬 연도에는 서버가 거절한다", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "책 추가" }).click();
  await page.getByRole("searchbox").fill("변신 4");
  await page.keyboard.press("Enter");
  await page.getByRole("list", { name: "검색 결과" }).getByRole("button").first().click();
  await page.getByRole("button", { name: /권 추가$/ }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("최대 100권");
});

test("연도를 고르면 그 연도의 책만 나온다", async ({ page }) => {
  await signIn(page);
  const first = await page.getByRole("option").first().getAttribute("aria-setsize");
  expect(first).toBe("100");
  await pickYear(page, 2025);
  await expect(page.getByRole("option").first()).toHaveAttribute("aria-setsize", "36");
  await expect(page).toHaveURL(/year=2025/);
});

test("로그인하지 않아도 볼 수 있지만 고칠 수는 없다", async ({ page, request }) => {
  await page.goto(VISITOR);
  await expect(page.getByRole("option").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /책 추가|빼기|점$|순서/ })).toHaveCount(0);
  for (const store of [/예스24에서 보기/, /알라딘에서 보기/])
    await expect(page.locator("main").getByRole("link", { name: store })).toBeVisible();
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["로그인", "공유하기", "고객센터", "문의하기"]);
  const library = await (await request.get("/api/library/dem2reader")).text();
  expect(library).not.toMatch(/profileId|displayName|demo-reader|memo/);
  const body = await (await request.get("/api/shelf/dem2reader/2026")).text();
  expect(body).not.toMatch(/profileId|displayName|demo-reader|email|독자|memo/);
  expect((await request.get("/api/shelf/nonexist22/2026")).status()).toBe(404);
});

for (const size of [
  { width: 1366, height: 650 },
  { width: 390, height: 664 },
  { width: 320, height: 568 },
  { width: 280, height: 653 },
  { width: 768, height: 1024 },
  { width: 568, height: 320 },
  { width: 844, height: 390 }, // 가로로 든 휴대폰 — 책 이름은 책 옆에 놓인다
]) {
  test(`${size.width}×${size.height} 에서 툴바 · 위쪽 줄 · 화살표 · 책 추가가 화면 안에 있고 서로 겹치지 않는다`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    // 제목이 길어도 두 줄까지다
    await fakeBooks(page, [{ title: "아주 긴 제목의 책 ".repeat(12) }]);
    await signIn(page);
    await pickYear(page, 2025);
    await expect(activeTitle(page)).toContainText("아주 긴 제목의 책");
    await page.waitForTimeout(1200);
    // 가장 낮은 화면은 예시 데이터를 알리는 띠만큼 길어 2px 스크롤된다. 끝까지 내리고 잰다
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const boxOf = async (locator: Locator) => (await locator.boundingBox())!;
    const toolbar = await boxOf(page.getByRole("navigation", { name: "화면" }));
    const rail = await boxOf(page.getByRole("group", { name: "연도" }));
    const stars = await boxOf(page.locator("main").getByRole("group", { name: /별점$/ }).first());
    const title = await boxOf(activeTitle(page));
    const book = await boxOf(selected(page).locator("[data-face=cover]"));
    const add = await boxOf(page.getByRole("button", { name: "책 추가" }));
    const prev = await boxOf(page.getByRole("button", { name: "이전 책" }));
    const next = await boxOf(page.getByRole("button", { name: "다음 책" }));
    const yes24 = await boxOf(page.locator("main").getByRole("link", { name: /예스24에서 보기/ }));
    const aladin = await boxOf(page.locator("main").getByRole("link", { name: /알라딘에서 보기/ }));
    const source = await boxOf(page.getByRole("contentinfo"));
    const list = await boxOf(page.getByRole("button", { name: "목록 열기" }));
    // 책장의 맨 위 한 줄. 왼쪽이 연도, 오른쪽이 목록 열기다. 한 해씩 옮기는 버튼은 휴대폰에는 없다
    const phone = size.width < 640 || size.height <= 480;
    for (const step of [newer(page), older(page)]) await expect(step).toHaveCount(phone ? 0 : 1);
    expect(rail.x + rail.width).toBeLessThanOrEqual(list.x);
    expect(list.x + list.width).toBeGreaterThan(size.width - 10);
    for (const button of [yearButton(page), ...(phone ? [] : [newer(page), older(page)])]) {
      const box = await boxOf(button);
      expect(Math.abs(box.y + box.height / 2 - list.y - list.height / 2)).toBeLessThan(2);
      expect(box.x + box.width).toBeLessThanOrEqual(rail.x + rail.width);
    }
    expect(rail.y + rail.height).toBeLessThanOrEqual(title.y);
    // 휴대폰에서는 툴바가 아래에, 넓은 화면과 가로로 든 휴대폰에서는 왼쪽에 세로로 있다
    if (size.width >= 540) {
      expect(toolbar.height).toBeGreaterThan(toolbar.width);
      expect(toolbar.x + toolbar.width).toBeLessThanOrEqual(prev.x);
    } else expect(toolbar.y).toBeGreaterThanOrEqual(book.y + book.height);
    // 네 버튼은 폭과 높이가 같고 이름이 잘리지 않는다
    const tabs = await page
      .getByRole("navigation", { name: "화면" })
      .getByRole("link")
      .evaluateAll((els) =>
        els.map((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const [box, text] = [el.getBoundingClientRect(), range.getBoundingClientRect()];
          return { width: box.width, height: box.height, fits: text.width <= box.width + 0.5 };
        }),
      );
    expect(tabs).toHaveLength(4);
    for (const each of tabs) {
      expect(Math.abs(each.width - tabs[0]!.width)).toBeLessThan(0.1);
      expect(Math.abs(each.height - tabs[0]!.height)).toBeLessThan(0.1);
      expect(Math.min(each.width, each.height)).toBeGreaterThanOrEqual(40);
      expect(each.fits).toBe(true);
    }
    expect(toolbar.y + toolbar.height).toBeLessThanOrEqual(size.height);
    expect(source.y + source.height).toBeLessThanOrEqual(size.height);
    expect(yes24.x).toBeLessThan(aladin.x);
    // 구매 버튼은 별점 아래, 표지 바로 위에 있다(가로로 든 휴대폰은 책 옆에 둔다)
    // 별을 누르려다 판매처가 열리지 않게 누르는 자리끼리 8px 넘게 비우고, 두 판매처 사이도 띄운다
    expect(yes24.y - stars.y - stars.height).toBeGreaterThanOrEqual(7.9);
    expect(aladin.x - yes24.x - yes24.width).toBeGreaterThanOrEqual(7.9);
    for (const store of [yes24, aladin])
      expect(Math.min(store.width, store.height)).toBeGreaterThanOrEqual(40);
    if (size.height > 480) {
      expect(book.y - yes24.y - yes24.height).toBeGreaterThanOrEqual(3.5);
      expect(book.y - yes24.y - yes24.height).toBeLessThanOrEqual(12);
    }
    // 출처는 화면의 가운데에 있다
    const note = await boxOf(page.getByRole("contentinfo").locator("p"));
    expect(Math.abs(note.x + note.width / 2 - size.width / 2)).toBeLessThan(1);
    // 아이콘 버튼은 보이는 크기가 작아도 48×48 을 누를 수 있다(이웃 버튼에 빼앗기지 않는다)
    const small = await page.evaluate(() => {
      const names =
        /(프로필 메뉴|연도 고르기|언어 고르기)$|^(목록 열기|이전 연도|다음 연도|이전 책|다음 책|책 추가|기록부|내 서재|어워드|둘러보기)$/;
      return [...document.querySelectorAll<HTMLElement>("button, a")].flatMap((el) => {
        const name = el.ariaLabel ?? el.textContent;
        if (!names.test(name) || !el.checkVisibility()) return [];
        const box = el.getBoundingClientRect();
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        const mine = (px: number, py: number) =>
          document.elementFromPoint(px, py)?.closest("button, a") === el;
        const reach = (dx: number, dy: number) => {
          let n = 0;
          while (n < 300 && mine(x + dx * (n + 0.5), y + dy * (n + 0.5))) n += 0.5;
          return n;
        };
        const [w, h] = [reach(-1, 0) + reach(1, 0), reach(0, -1) + reach(0, 1)];
        return w >= 47 && h >= 47 ? [] : [`${name} ${w}×${h}`]; // 0.5px 씩 재므로 1px 까지 모자라게 나온다
      });
    });
    expect(small).toEqual([]);
    const boxes = {
      toolbar,
      rail,
      stars,
      title,
      book,
      add,
      prev,
      next,
      yes24,
      aladin,
      source,
      list,
    };
    const names = Object.keys(boxes) as (keyof typeof boxes)[];
    for (const [i, a] of names.entries())
      for (const b of names.slice(i + 1)) {
        const [p, q] = [boxes[a], boxes[b]];
        const apart =
          p.x + p.width <= q.x || q.x + q.width <= p.x || p.y + p.height <= q.y || q.y + q.height <= p.y;
        expect(apart, `${a} 와 ${b}`).toBe(true);
      }
  });
}

for (const width of [280, 320, 360, 390, 1440]) {
  test(`목록보기(폭 ${width})의 별은 제목에 맞춰 서고, 손잡이와 휴지통은 줄의 가운데에 있다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await fakeBooks(page, [{ title: "두 줄이 되는 아주 긴 제목 ".repeat(6) }]);
    await signIn(page);
    await pickYear(page, 2025);
    await openList(page);
    await page.waitForTimeout(500);
    const rows = await page.locator("[data-row]").evaluateAll((els) =>
      els.slice(0, 2).map((row) => {
        const box = (el: Element) => el.getBoundingClientRect();
        const middle = (el: Element) => box(el).y + box(el).height / 2;
        const remove = row.querySelector("[data-remove]")!;
        const stars = [...row.querySelectorAll("[role=group] button")];
        /** 가운데에서 위아래로 눌리는 높이 */
        const reach = (el: Element) => {
          const x = box(el).x + box(el).width / 2;
          let n = 0;
          for (let y = box(el).y - 20; y < box(el).bottom + 20; y++)
            if (document.elementFromPoint(x, y)?.closest("button") === el) n++;
          return n;
        };
        return {
          height: box(row).height,
          off: [remove, row.querySelector("[data-grip]")!].map((el) => Math.abs(middle(el) - middle(row))),
          align: Math.abs(box(stars[0]!.querySelector("path")!).x - box(row.querySelector("h3")!).x),
          // 휴지통은 보이는 크기와 상관없이 48px 를 누른다
          gap: box(remove).x + box(remove).width / 2 - 24 - box(stars[4]!).right,
          widths: stars.map((el) => box(el).width),
          overlap: Math.max(...stars.slice(1).map((el, i) => box(stars[i]!).right - box(el).x)),
          reaches: [...stars, remove].map(reach),
        };
      }),
    );
    expect(rows[0]!.height).toBeGreaterThan(rows[1]!.height + 10);
    for (const row of rows) {
      expect(Math.max(...row.off)).toBeLessThanOrEqual(1);
      expect(row.align).toBeLessThanOrEqual(1.5);
      expect(row.gap).toBeGreaterThanOrEqual(7.9);
      expect(row.overlap).toBeLessThanOrEqual(0.1);
      expect(Math.min(...row.widths)).toBeGreaterThanOrEqual(width >= 390 ? 40 : width >= 360 ? 38 : 24);
      expect(Math.min(...row.reaches)).toBeGreaterThanOrEqual(47);
    }
  });
}

/** 버튼의 배경이 칠해져 있는지 */
const filled = (button: Locator) =>
  button.evaluate((el) => getComputedStyle(el).backgroundColor !== "rgba(0, 0, 0, 0)");

test("연도 버튼은 평소 배경이 없고, 올리거나 누르거나 열려 있을 때만 배경이 나온다", async ({ page }) => {
  await signIn(page);
  const button = yearButton(page);
  await expect(button).toHaveText("2026년");
  expect(await filled(button)).toBe(false);
  await button.hover();
  expect(await filled(button)).toBe(true);
  await button.click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.mouse.move(700, 700);
  expect(await filled(button)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect.poll(() => filled(button)).toBe(false);

  await page.getByRole("button", { name: "책 추가" }).click();
  const select = page.getByRole("combobox", { name: "연도" });
  expect(await filled(select)).toBe(false);
  await select.hover();
  expect(await filled(select)).toBe(true);
  await page.mouse.move(5, 5);
  await expect.poll(() => filled(select)).toBe(false);
});

test("손가락으로 누른 연도 버튼은 누르는 동안과 열려 있는 동안에만 배경이 있다", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await signIn(page);
  // 시트가 열린 동안에는 뒤의 버튼을 이름으로 찾을 수 없다
  const button = page.locator('[aria-label$="연도 고르기"]');
  const { width, height } = (await button.boundingBox())!;
  expect(height).toBe(48);
  expect(width).toBeGreaterThanOrEqual(48);
  expect(await filled(button)).toBe(false);
  await button.tap();
  const sheet = page.getByRole("dialog", { name: "연도" });
  await expect(sheet).toBeVisible();
  expect(await filled(button)).toBe(true);
  await sheet.getByRole("button", { name: "연도 닫기" }).tap();
  await expect(sheet).toHaveCount(0);
  await expect.poll(() => filled(button)).toBe(false);
  await context.close();
});

for (const [width, height] of [
  [280, 653],
  [390, 844],
  [390, 664],
  [768, 1024],
  [1440, 900],
] as const) {
  test(`${width}×${height} 에서 연도의 왼쪽 끝이 로고와 맞고, 연도의 배경 · 초점 테두리가 화면 안에 있다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await signIn(page);
    const button = yearButton(page);
    const text = await button.evaluate((el) => {
      const range = document.createRange();
      range.setStart(el, 0);
      range.setEndBefore(el.querySelector("svg")!);
      return range.getBoundingClientRect().left;
    });
    /** 글자의 왼쪽 끝 */
    const startOf = (el: Element) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect().left;
    };
    const logo = await page.locator("header > a").evaluate(startOf);
    expect(Math.abs(text - logo)).toBeLessThan(0.6);
    const box = (await button.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    // 같은 줄의 목록 열기 버튼과 높이가 같다
    expect(box.height).toBe((await page.getByRole("button", { name: "목록 열기" }).boundingBox())!.height);
    // 배경은 글자의 왼쪽에 그대로 15px 를 둔다
    expect(Math.abs(text - box.x - 15)).toBeLessThan(0.6);
    // 여는 버튼을 키보드로 골랐을 때의 테두리
    await page.keyboard.press("Tab");
    await button.focus();
    const reach = await button.evaluate((el) => {
      const { outlineOffset, outlineWidth, outlineStyle } = getComputedStyle(el);
      return { width: parseFloat(outlineWidth), out: parseFloat(outlineOffset), style: outlineStyle };
    });
    expect(reach.style).toBe("solid");
    expect(reach.width).toBe(2);
    expect(box.x - reach.width - reach.out).toBeGreaterThanOrEqual(0);
    // 목록은 글자 아래에 선다
    if (width >= 640) {
      await button.click();
      await page.waitForTimeout(300);
      expect(Math.abs((await page.getByRole("menu").boundingBox())!.x - text)).toBeLessThan(0.6);
    }
  });
}

for (const width of [280, 390, 1440]) {
  test(`글자를 200% 로 키워도(폭 ${width}) 툴바의 이름이 잘리지 않고 연도가 목록 열기와 겹치지 않는다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await signIn(page);
    await page.addStyleTag({ content: "html { font-size: 200% }" });
    const links = page.getByRole("navigation", { name: "화면" }).getByRole("link");
    const sizes = await links.evaluateAll((els) =>
      els.map((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return { width: el.getBoundingClientRect().width, text: range.getBoundingClientRect().width };
      }),
    );
    for (const each of sizes) {
      expect(each.text).toBeLessThanOrEqual(each.width + 0.5);
      expect(Math.abs(each.width - sizes[0]!.width)).toBeLessThan(0.1);
    }
    const year = (await yearButton(page).boundingBox())!;
    const list = (await page.getByRole("button", { name: "목록 열기" }).boundingBox())!;
    expect(year.x + year.width).toBeLessThanOrEqual(list.x);
  });
}

for (const [width, height] of [
  [390, 844],
  [280, 653],
  [1440, 900],
  [1080, 1920],
  [844, 390],
] as const) {
  test(`${width}×${height} 에서 어떤 책을 펼쳐도 제목은 그 자리에 있고, 책이 바로 아래까지 올라온다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const long = "두 줄이 되고도 남는 아주 긴 제목 ".repeat(8);
    await fakeBooks(page, [
      { title: "작은 책", widthMm: 105, heightMm: 148 },
      { title: long, widthMm: 152, heightMm: 225 },
      { title: "아주 큰 책", widthMm: 210, heightMm: 297 },
      { title: `${long}작은 책`, widthMm: 110, heightMm: 160 },
      { title: "보통 책", widthMm: 152, heightMm: 225 },
    ]);
    await signIn(page);
    await pickYear(page, 2025);
    await expect(activeTitle(page)).toHaveText("작은 책");
    await page.getByRole("listbox").focus();
    // 넘기는 내내 제목의 자리와, 보이는 책 정보를 책이 가리는지 적어 둔다
    await page.evaluate(() => {
      const seen = { tops: new Set<number>(), covered: 0 };
      Object.assign(window, { seen });
      const look = () => {
        const title = document.querySelector("[role=listbox] ~ div h2")!;
        const caption = title.parentElement!;
        seen.tops.add(Math.round(title.getBoundingClientRect().top * 10) / 10);
        if (Number(getComputedStyle(caption).opacity) > 0.5) {
          const info = caption.getBoundingClientRect();
          for (const cover of document.querySelectorAll("[data-turning] [data-face=cover]")) {
            const box = cover.getBoundingClientRect();
            const across = Math.min(box.right, info.right) - Math.max(box.left, info.left);
            if (across > 1) seen.covered = Math.max(seen.covered, info.bottom - box.top);
          }
        }
        requestAnimationFrame(look);
      };
      look();
    });
    const gaps: number[] = [];
    for (let i = 0; i < 5; i++) {
      if (i > 0) await page.keyboard.press("ArrowRight");
      await expect(selected(page)).toHaveAttribute("aria-posinset", String(i + 1));
      await page.waitForTimeout(1000);
      const link = (await page
        .locator("main")
        .getByRole("link", { name: /알라딘에서 보기/ })
        .boundingBox())!;
      const book = (await selected(page).locator("[data-face=cover]").boundingBox())!;
      gaps.push(Math.round(book.y - link.y - link.height));
      if (height > 480) {
        const shelf = (await page.getByRole("listbox").boundingBox())!;
        const title = (await activeTitle(page).boundingBox())!;
        expect(shelf.y + shelf.height - title.y).toBeLessThanOrEqual(808);
      }
    }
    // 빠르게 되돌아가도 마찬가지다
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("ArrowLeft");
      await page.waitForTimeout(90);
    }
    await page.waitForTimeout(800);
    const { tops, covered } = await page.evaluate(() => {
      const { seen } = window as unknown as { seen: { tops: Set<number>; covered: number } };
      return { tops: [...seen.tops], covered: seen.covered };
    });
    expect(tops).toHaveLength(1);
    if (height > 480) {
      expect(new Set(gaps)).toEqual(new Set([height > 700 ? 8 : 4]));
      expect(covered).toBeLessThanOrEqual(0);
    }
  });
}

test("동작 줄이기에서는 곧장 바뀐다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  await page.getByRole("listbox").focus();
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(60);
  const book = selected(page);
  await expect(book).toHaveAttribute("data-turning", "");
  expect(
    await book.locator("[data-face=cover]").evaluate((el) => (el as HTMLElement).style.transform),
  ).toContain("scaleX(1)");
  await page.getByRole("button", { name: "다음 책" }).click();
  await expect(selected(page)).toHaveAttribute("aria-posinset", "3");
  await tab(page, "내 서재").click();
  await page.locator("[data-library] li", { hasText: "월든" }).first().getByRole("button").click();
  await expect(activeTitle(page)).toHaveText("월든");
  await pickYear(page, 2025);
  await expect(page.getByRole("option").first()).toHaveAttribute("aria-setsize", "36");
});

test("책장에는 빼기 버튼이 없고, 구매 버튼은 넘기는 동안에는 사라진다", async ({ page }) => {
  await signIn(page, "?year=2025");
  await expect(page.getByRole("button", { name: /빼기$/ })).toHaveCount(0);
  const buy = page.locator("main").getByRole("link", { name: /알라딘에서 보기/ });
  await expect(buy).toBeVisible();
  const box = (await page.getByRole("listbox").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2, { steps: 4 });
  await expect(buy).toBeHidden();
  await page.mouse.up();
  await expect(buy).toBeVisible();
});

test("목록 위의 확인 창에서는 Esc 와 바깥 누르기가 확인 창에만 듣는다", async ({ page }) => {
  await signIn(page, "?year=2025");
  await openList(page);
  const list = page.getByRole("dialog", { name: "2025년" });
  const remove = list.getByRole("button", { name: /독서기록부에서 빼기$/ }).first();
  const asking = page.getByRole("alertdialog");
  await remove.click();
  await expect(asking).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(asking).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(asking).toHaveCount(0);
  await expect(list).toBeVisible();
  await expect(remove).toBeFocused();
  await page.waitForTimeout(300);
  await page.mouse.click(5, 5);
  await expect(list).toHaveCount(0);
});

test("검색어를 바꿔 가며 여러 권을 골라 고른 순서대로 꽂고, 이미 있는 책은 건너뛴다", async ({ page }) => {
  await signIn(page);
  await openEmpty(page, 2013);
  await page.getByRole("button", { name: "첫 책 추가" }).click();
  const dialog = page.getByRole("dialog");
  const pick = async (title: string) => {
    await page.getByRole("searchbox").fill(title);
    await page.keyboard.press("Enter");
    const item = dialog.getByRole("list", { name: "검색 결과" }).getByRole("button", { name: title }).first();
    await item.click();
    return item;
  };
  const submit = dialog.getByRole("button", { name: /권 추가$/ });
  await pick("햄릿");
  await pick("월든");
  const third = await pick("변신");
  await expect(submit).toHaveText("2013년에 3권 추가");
  await third.click();
  await expect(submit).toHaveText("2013년에 2권 추가");
  const [frame, button] = [(await dialog.boundingBox())!, (await submit.boundingBox())!];
  expect(button.width).toBeGreaterThan(frame.width - 40);

  // 실패해도 고른 책은 남는다
  const block = (route: Route) => (route.request().method() === "POST" ? route.abort() : route.continue());
  await page.route("**/s/**", block);
  await submit.click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(submit).toHaveText("2013년에 2권 추가");
  await page.unroute("**/s/**", block);
  await submit.click();
  await expect(count(page, "2013년 2권")).toHaveCount(1);
  await expect(activeTitle(page)).toHaveText(/햄릿/);
  await expect(selected(page)).toHaveAttribute("aria-posinset", "1");

  await page.getByRole("button", { name: "책 추가" }).click();
  await pick("변신");
  await pick("월든");
  await submit.click();
  await expect(page.getByText("2013년에 1권을 추가했습니다. 1권은 건너뛰었습니다")).toBeVisible();
  await expect(count(page, "2013년 3권")).toHaveCount(1);
  await expect(activeTitle(page)).toHaveText(/변신/);
});

test("검색창은 Enter 와 돋보기로 찾고, X 는 글자만 지운다", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "책 추가", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const query = page.getByRole("searchbox");
  const clear = dialog.getByRole("button", { name: "검색어 지우기" });
  const find = dialog.getByRole("button", { name: "찾기" });
  const results = dialog.getByRole("list", { name: "검색 결과" }).getByRole("button");
  let asked = 0;
  await page.route("**/s/**", async (route) => {
    if (route.request().method() === "POST") {
      asked++;
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    await route.continue();
  });
  await expect(query).toBeFocused();
  await expect(clear).toHaveCount(0);
  const pill = page.getByRole("search");
  const { height } = (await pill.boundingBox())!;
  expect(height).toBeGreaterThanOrEqual(48);
  expect(height).toBeLessThanOrEqual(56);
  // 노란 테두리가 없다
  expect(await query.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("none");
  await query.fill("변신");
  await expect(clear).toBeVisible();
  expect(asked).toBe(0); // 치는 동안에는 찾지 않는다
  await page.keyboard.press("Enter");
  await expect(find).toBeDisabled();
  await page.keyboard.press("Enter"); // 찾는 동안 또 눌러도 한 번이다
  await expect(results.first()).toBeVisible();
  expect(asked).toBe(1);
  await results.first().click();
  const found = await results.count();

  await query.focus();
  await clear.click();
  await expect(query).toHaveValue("");
  await expect(query).toBeFocused();
  await expect(clear).toHaveCount(0);
  await expect(results).toHaveCount(found);
  await expect(dialog.getByRole("button", { name: /1권 추가$/ })).toBeVisible();
  expect(asked).toBe(1);

  await query.fill("햄릿");
  await find.click();
  await expect(results.first()).toContainText("햄릿");
  expect(asked).toBe(2);
  await expect(dialog.getByRole("button", { name: /1권 추가$/ })).toBeVisible();

  // 고대비 모드에서는 초점이 테두리로 보인다
  await page.emulateMedia({ forcedColors: "active" });
  await query.focus();
  expect(await pill.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
});

/** 검색은 한 사람이 1분에 스무 번까지다. 다른 시험의 몫을 쓰지 않게 다른 사람으로 들어간다 */
async function signInAs(page: Page, user: string) {
  await page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
  await page.goto("/");
  await expect(page.getByRole("listbox")).toBeVisible();
}
/** 검색 요청만 세고, 고른 쪽에 따라 늦춘다 */
async function watchSearches(page: Page, delay: Partial<Record<"BOOK" | "FOREIGN", number>> = {}) {
  const asked: string[] = [];
  await page.route("**/s/**", async (route) => {
    const origin = /"origin":"(BOOK|FOREIGN)"/.exec(route.request().postData() ?? "")?.[1];
    if (origin === "BOOK" || origin === "FOREIGN") {
      asked.push(origin);
      await new Promise((resolve) => setTimeout(resolve, delay[origin] ?? 0));
    }
    await route.continue();
  });
  return asked;
}
const originButton = (page: Page, name: "국내" | "외국") =>
  page.getByRole("group", { name: "나온 곳" }).getByRole("button", { name, exact: true });

test("국내와 외국 중 고른 쪽만 찾고, 이미 본 결과는 다시 묻지 않는다", async ({ page }) => {
  await signInAs(page, "demo-reader-18");
  await page.getByRole("button", { name: "책 추가", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const query = page.getByRole("searchbox");
  const results = dialog.getByRole("list", { name: "검색 결과" }).getByRole("button");
  const [korean, foreign] = [originButton(page, "국내"), originButton(page, "외국")];
  const asked = await watchSearches(page);
  await expect(korean).toHaveAttribute("aria-pressed", "true");
  await expect(foreign).toHaveAttribute("aria-pressed", "false");

  // 찾을 말이 없으면 고르기만 한다
  await foreign.click();
  await expect(foreign).toHaveAttribute("aria-pressed", "true");
  await korean.click();
  expect(asked).toEqual([]);

  await query.fill("1984");
  await page.keyboard.press("Enter");
  await expect(results.first()).toContainText("조지 오웰");
  const frame = await dialog.boundingBox();
  await foreign.click();
  await expect(results).toHaveCount(1);
  await expect(results.first()).toContainText("Letters from the Winter of 1984");
  expect(await dialog.boundingBox()).toEqual(frame); // 권수가 달라져도 창은 그대로다
  await expect(query).toBeFocused();
  await korean.click();
  await expect(results.first()).toContainText("조지 오웰");
  await foreign.click();
  await expect(results.first()).toContainText("Letters from the Winter of 1984");
  expect(asked).toEqual(["BOOK", "FOREIGN"]);

  // 결과가 없으면 저절로 넘어가지 않고 다른 쪽을 권한다. 자판으로 눌러도 초점을 잃지 않는다
  await korean.click();
  await query.fill("Harbor");
  await page.keyboard.press("Enter");
  await expect(dialog.getByText("찾은 책이 없습니다")).toBeVisible();
  await expect(results).toHaveCount(0);
  const tryForeign = dialog.getByRole("button", { name: "외국도서에서 찾아보기" });
  await tryForeign.focus();
  await page.keyboard.press("Enter");
  await expect(results.first()).toContainText("The Paper Harbor");
  await expect(foreign).toBeFocused();
  await expect(foreign).toHaveAttribute("aria-pressed", "true");
  expect(asked).toEqual(["BOOK", "FOREIGN", "BOOK", "FOREIGN"]);
  await query.fill("데미안");
  await query.press("Enter");
  await dialog.getByRole("button", { name: "국내도서에서 찾아보기" }).click();
  await expect(results.first()).toContainText("헤르만 헤세");
  await expect(korean).toHaveAttribute("aria-pressed", "true");

  // ISBN 은 어느 쪽을 골랐든 나오고, 쪽을 바꿔도 다시 묻지 않는다
  asked.length = 0;
  await query.fill("979-0000-00120-6".replaceAll("-", " "));
  await query.press("Enter");
  await expect(results.first()).toContainText("The Paper Harbor");
  await foreign.click();
  await expect(results.first()).toContainText("The Paper Harbor");
  expect(asked).toEqual(["BOOK"]);
});

test("국내와 외국을 빠르게 오가도 늦게 온 옛 결과가 덮지 않고, 실패하면 옛 결과를 남기지 않는다", async ({
  page,
}) => {
  await signInAs(page, "demo-reader-19");
  await page.getByRole("button", { name: "책 추가", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const query = page.getByRole("searchbox");
  const results = dialog.getByRole("list", { name: "검색 결과" }).getByRole("button");
  const [korean, foreign] = [originButton(page, "국내"), originButton(page, "외국")];
  const asked = await watchSearches(page, { FOREIGN: 700 });
  await query.fill("1984");
  await page.keyboard.press("Enter");
  await expect(results.first()).toContainText("조지 오웰");
  await foreign.click();
  await korean.click();
  await expect(dialog.getByRole("button", { name: "찾기" })).toBeEnabled();
  await page.waitForTimeout(1200);
  await expect(results.first()).toContainText("조지 오웰");
  // 버린 답도 기억해 두었다
  await foreign.click();
  await expect(results.first()).toContainText("Letters from the Winter of 1984");
  expect(asked).toEqual(["BOOK", "FOREIGN"]);

  await page.unrouteAll();
  await page.route("**/s/**", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await query.fill("데미안");
  const frame = await dialog.boundingBox();
  await korean.click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(results).toHaveCount(0);
  expect(await dialog.boundingBox()).toEqual(frame);
});

test("외국 책도 골라 꽂는다", async ({ page }) => {
  await signInAs(page, "demo-reader-20");
  await openEmpty(page, 2015);
  await page.getByRole("button", { name: "첫 책 추가" }).click();
  await originButton(page, "외국").click();
  await page.getByRole("searchbox").fill("Harbor");
  await page.keyboard.press("Enter");
  await page.getByRole("list", { name: "검색 결과" }).getByRole("button").click();
  await page.getByRole("button", { name: "2015년에 1권 추가" }).click();
  await expect(activeTitle(page)).toHaveText("The Paper Harbor");
});

test("휴대폰에서 국내 · 외국을 눌러도 자판과 창이 그대로 있다", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await signInAs(page, "demo-reader-21");
  await page.getByRole("button", { name: "책 추가", exact: true }).tap();
  const query = page.getByRole("searchbox");
  const results = page.getByRole("list", { name: "검색 결과" }).getByRole("button");
  await query.fill("1984");
  await page.keyboard.press("Enter");
  await expect(results.first()).toContainText("조지 오웰");
  await page.evaluate(() => {
    const view = window.visualViewport!;
    Object.defineProperty(view, "height", { value: 508 });
    view.dispatchEvent(new Event("resize"));
  });
  const dialog = page.getByRole("dialog");
  await expect.poll(async () => (await dialog.boundingBox())!.height).toBe(508);
  // 초점이 한 번이라도 떠나면 자판이 내려갔다 올라온다
  const blurred = await query.evaluateHandle((el) => {
    const seen = { count: 0 };
    el.addEventListener("blur", () => seen.count++);
    return seen;
  });
  const parts = () => Promise.all([dialog, query, originButton(page, "외국")].map((p) => p.boundingBox()));
  const before = await parts();
  expect(before[2]!.height).toBeGreaterThanOrEqual(38);
  await originButton(page, "외국").tap();
  await expect(results.first()).toContainText("Letters from the Winter of 1984");
  expect(await parts()).toEqual(before);
  await originButton(page, "국내").tap();
  await expect(results.first()).toContainText("조지 오웰");
  expect(await parts()).toEqual(before);
  await query.fill("Harbor");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "외국도서에서 찾아보기" }).tap();
  await expect(results.first()).toContainText("The Paper Harbor");
  expect(await blurred.evaluate((seen) => seen.count)).toBe(0);
  await context.close();
});

test("빈 연도의 목록은 비어 있다고 알린다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await openEmpty(page, 2014);
  await openList(page);
  const list = page.getByRole("dialog", { name: "2014년" });
  await expect(list).toContainText("2014년에 추가한 책이 없습니다");
  // 앱바는 가리지 않고 맞닿는다
  const bar = (await page.locator("header").boundingBox())!;
  const y = bar.y + bar.height;
  await expect.poll(() => list.boundingBox()).toEqual({ x: 0, y, width: 390, height: 844 - y });
});

const bottomOf = async (part: Locator) => {
  const { y, height } = (await part.boundingBox())!;
  return y + height;
};
/** 390×844 에서 자판 뒤까지 창과 같은 색이 화면을 덮고, 그 자리를 눌러도 닫히지 않는다 */
async function expectCovered(page: Page, dialog: Locator) {
  const surface = page.locator("[data-slot=dialog-overlay]:visible");
  expect(await surface.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  const colorOf = (part: Locator) => part.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await colorOf(surface)).toBe(await colorOf(dialog));
  await page.mouse.click(195, 700);
  await page.waitForTimeout(300);
  await expect(dialog).toBeVisible();
}

test("휴대폰에서 책 추가는 화면을 다 쓰고, 자판이 올라와도 결과만 스크롤된다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page.getByRole("button", { name: "책 추가" }).click();
  const dialog = page.getByRole("dialog");
  await expect.poll(() => dialog.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  await page.getByRole("searchbox").fill("이");
  await page.keyboard.press("Enter");
  const results = page.getByRole("list", { name: "검색 결과" });
  await expect(results).toBeVisible();
  // 자판이 덮어 보이는 자리만 줄어든 것을 흉내 낸다
  await page.evaluate(() => {
    const view = window.visualViewport!;
    Object.defineProperty(view, "height", { value: 508 });
    view.dispatchEvent(new Event("resize"));
  });
  await expect.poll(async () => (await dialog.boundingBox())!.height).toBe(508);
  await results.getByRole("button").last().scrollIntoViewIfNeeded();
  for (const part of [
    page.getByRole("searchbox"),
    dialog.getByRole("button", { name: "닫기" }),
    results.getByRole("button").last(),
  ]) {
    const box = (await part.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(508);
  }
  await expectCovered(page, dialog);
  // 책을 고르면 나오는 꽂기 버튼도 자판 위에 있다
  await results.getByRole("button").last().click();
  await expect
    .poll(() => bottomOf(dialog.getByRole("button", { name: /1권 추가$/ })))
    .toBeLessThanOrEqual(508);
  await dialog.getByRole("button", { name: "닫기" }).click();
  await expect(dialog).toHaveCount(0);
});

test("넓은 화면에서 책 추가는 가운데 창이고, 바깥을 누르면 닫힌다", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "책 추가" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const [surface, popup] = [page.locator("[data-slot=dialog-overlay]:visible"), dialog].map((part) =>
    part.evaluate((el) => getComputedStyle(el).backgroundColor),
  );
  expect(await surface).not.toBe(await popup);
  await page.mouse.click(20, 400);
  await expect(dialog).toHaveCount(0);
});

test("두 번째 손가락이 닿아도 끌기가 이어진다", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await signIn(page);
  await page.waitForTimeout(1000);
  const cdp = await context.newCDPSession(page);
  const touch = (type: string, touchPoints: object[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints } as never);
  const x = () =>
    page.locator("[role=listbox] > div").evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
  await touch("touchStart", [{ x: 300, y: 500, id: 1 }]);
  for (let i = 1; i <= 10; i++) await touch("touchMove", [{ x: 300 - i * 10, y: 500, id: 1 }]);
  await page.waitForTimeout(50);
  const before = await x();
  await touch("touchStart", [
    { x: 200, y: 500, id: 1 },
    { x: 60, y: 400, id: 2 },
  ]);
  await touch("touchMove", [
    { x: 190, y: 500, id: 1 },
    { x: 60, y: 400, id: 2 },
  ]);
  await page.waitForTimeout(50);
  expect(Math.abs((await x()) - before + 10)).toBeLessThan(2);
  await context.close();
});

test("순위는 1 · 2 · 3위가 크고 4위부터 한 줄에 두 권이다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/rank?year=2025");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("어워드");
  await expect(page.getByText("2025년에 많이 읽은 책")).toBeVisible();
  const items = page.locator("main ol > li");
  await expect(items).toHaveCount(10);
  const boxes = await items.evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect),
  );
  expect(boxes[0]!.width).toBeGreaterThan(boxes[3]!.width * 1.8);
  expect(boxes[3]!.y).toBe(boxes[4]!.y);
  expect(boxes[5]!.y).toBeGreaterThan(boxes[3]!.y);
  await expect(page.getByText("4위", { exact: true })).toBeVisible();

  // 카드 전체가 버튼 하나고, 카드 안에 다른 버튼이나 링크는 없다
  await expect(page.locator("[data-ranking]").getByRole("link")).toHaveCount(0);
  await expect(page.locator("[data-ranking]").getByRole("button")).toHaveCount(10);
  for (const [i, item] of (await items.all()).entries()) {
    const title = await item.locator("h2").textContent();
    const card = item.getByRole("button", { name: `${i + 1}위 ${title}`, exact: true });
    const [inner, outer] = [(await card.boundingBox())!, (await item.boundingBox())!];
    expect(inner.width).toBeGreaterThanOrEqual(outer.width);
    expect(inner.height).toBeGreaterThanOrEqual(outer.height - 17);
    // 보이는 것은 아이콘과 숫자뿐이고, 글은 낭독기에만 들린다
    const stats = item.locator("[data-stats]");
    await expect(stats.locator(".sr-only")).toHaveText(/^\d+명, 평균 별점 \d\.\d점$/);
    await expect(stats.locator("[aria-hidden]").first()).toHaveText(/^\d+·\d\.\d$/);
    await expect(stats.locator("svg")).toHaveCount(2);
  }
});

for (const width of [320, 390, 768, 1440])
  test(`${width} 1 · 2 · 3위의 책은 크기가 같고 책등과 앞표지가 붙어 있으며, 메달은 앞표지의 오른쪽 위 귀퉁이에 있다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/rank?year=2025");
    const cards = page.locator("[data-ranking] ol").first().locator("li");
    await expect(cards).toHaveCount(3);
    const sizes: number[][] = [];
    for (const [i, card] of (await cards.all()).entries()) {
      await expect(card.locator(`[data-medal="${i + 1}"]`)).toBeVisible();
      const seen = await card.evaluate((el) => {
        const rect = (x: Element) => x.getBoundingClientRect();
        const front = el.querySelector("[data-front]")!;
        const [spine, face, medal, outer] = [
          rect(el.querySelector("[data-spine]")!),
          rect(front),
          rect(el.querySelector("[data-medal]")!),
          rect(el),
        ];
        // 기울어진 앞표지의 오른쪽 위 귀퉁이가 화면에서 어디인지
        const dot = document.createElement("i");
        dot.style.cssText = "position:absolute;top:0;right:0;width:0;height:0";
        front.append(dot);
        const corner = rect(dot);
        dot.remove();
        const texts = [...el.querySelectorAll("p, h2")].map(rect);
        return {
          size: [face.right - spine.x, Math.max(face.height, spine.height)],
          gap: face.x - spine.right,
          dx: medal.right - corner.x,
          dy: corner.y - medal.y,
          textRight: texts.every((t) => t.width <= 1 || t.x >= medal.right),
          cropped: face.bottom > outer.bottom,
          inCard: spine.x >= outer.x && medal.y >= outer.y,
        };
      });
      sizes.push(seen.size.map(Math.round));
      expect(seen.gap).toBeLessThanOrEqual(0);
      expect(Math.abs(seen.dx - 8)).toBeLessThan(1);
      expect(Math.abs(seen.dy - 8)).toBeLessThan(1);
      expect([seen.textRight, seen.cropped, seen.inCard]).toEqual([true, true, true]);
    }
    expect(sizes[1]).toEqual(sizes[0]);
    expect(sizes[2]).toEqual(sizes[0]);
  });

for (const [width, columns] of [
  [320, 2],
  [360, 3],
  [390, 3],
  [768, 5],
] as const)
  test(`${width} 어워드의 4위부터는 한 줄에 ${columns}권이고, 순위는 표지 안에 있다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/rank?year=2025");
    const items = page.locator("[data-ranking] ol").nth(1).locator("li");
    await expect(items).toHaveCount(7);
    const seen = await items.evaluateAll((els) =>
      els.map((el) => {
        const [cover, place] = [el.firstElementChild!, el.querySelector("p")!].map((x) =>
          x.getBoundingClientRect(),
        );
        return {
          top: Math.round(cover!.y),
          fills: Math.abs(cover!.width - el.getBoundingClientRect().width) < 0.5,
          inside:
            place!.x >= cover!.x &&
            place!.y >= cover!.y &&
            place!.right < cover!.right &&
            place!.y < cover!.y + 12,
        };
      }),
    );
    expect(seen.filter(({ top }) => top === seen[0]!.top)).toHaveLength(columns);
    expect(seen.every(({ fills, inside }) => fills && inside)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [1440, 900],
] as const) {
  test(`${width}×${height} 어워드의 연도 버튼은 독서기록부와 같은 자리에 있고, 고르면 맨 위부터 그 연도의 순위가 나온다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await signInAs(page, "demo-reader-10");
    const heading = page.getByRole("heading", { level: 1 }).filter({ visible: true });
    await expect(heading).toHaveAccessibleName("기록부");
    expect((await heading.boundingBox())!.width).toBe(1); // 이름은 낭독기에만 들린다
    const onShelf = (await yearButton(page).boundingBox())!;
    const look = (el: Element) => {
      const { font, color, borderRadius, padding } = getComputedStyle(el);
      return { font, color, borderRadius, padding };
    };
    const style = await yearButton(page).evaluate(look);
    // 이웃의 책장에서는 왼쪽에 선 뒤로 가기의 바로 옆이다. 그만큼 밀릴 뿐 높이와 크기, 생김새는 같다
    await page.goto(`${VISITOR}?year=2026`);
    await expect(page.locator("main [data-back]")).toHaveCount(1); // 기다리는 화면의 것이 사라진 뒤에 잰다
    const arrow = (await page.locator("main [data-back]").boundingBox())!;
    const beside = (await yearButton(page).boundingBox())!;
    expect(beside).toEqual({ ...onShelf, x: beside.x });
    expect(beside.x - arrow.x - arrow.width).toBeGreaterThanOrEqual(0);
    expect(beside.x - arrow.x - arrow.width).toBeLessThanOrEqual(4);
    expect(await yearButton(page).evaluate(look)).toEqual(style);
    await tab(page, "서재").click();
    const libraryTop = (await page.locator("[data-library] ul").boundingBox())!.y;
    await tab(page, "어워드").click();
    await page.waitForURL(/\/rank\?from=dem2reader/);
    const ranking = page.locator("[data-ranking]");
    await expect(ranking).toBeVisible();
    await expect(heading).toHaveText("어워드");
    expect((await heading.boundingBox())!.width).toBe(1);
    expect(await yearButton(page).boundingBox()).toEqual(onShelf);
    expect(await yearButton(page).evaluate(look)).toEqual(style);
    expect((await ranking.locator("ol").first().boundingBox())!.y).toBe(libraryTop);
    for (const step of [newer(page), older(page)]) await expect(step).toHaveCount(0);
    // 문구는 낭독기에만 들린다
    expect((await page.getByText("2026년에 많이 읽은 책").boundingBox())!.width).toBe(1);

    await ranking.evaluate((el) => el.scrollTo({ top: 300 }));
    await yearButton(page).click();
    const items = page
      .getByRole("menuitemradio")
      .or(page.getByRole("dialog", { name: "연도" }).locator("li button"));
    // 다른 테스트가 지난 연도에 책을 꽂으면 뒤에 더 생긴다
    await expect(items.nth(3)).toBeVisible();
    expect((await items.allTextContents()).slice(0, 4)).toEqual(["2026년", "2025년", "2024년", "2023년"]);
    await items.nth(1).click();
    await expect(page).toHaveURL(/\/rank\?year=2025&from=dem2reader$/);
    await expect(yearButton(page)).toHaveText("2025년");
    await expect(page.getByText("2025년에 많이 읽은 책")).toBeVisible();
    expect(await ranking.evaluate((el) => el.scrollTop)).toBe(0);
    // 연도를 바꾼 것은 뒤로 가기에 쌓이지 않는다
    await page.goBack();
    await expect(page.locator("[data-library]")).toBeVisible();
  });
}

test("목록을 열면 커버플로우에서 보던 책이 보이고, 닫으면 그 책이 그대로 펼쳐져 있다", async ({ page }) => {
  await signIn(page);
  await page.getByRole("listbox").focus();
  await page.keyboard.press("End");
  await expect(selected(page)).toHaveAttribute("aria-posinset", "100");
  await openList(page);
  const dialog = page.getByRole("dialog", { name: "2026년" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("예시 책 정보")).toBeVisible();
  await expect(page.locator("[data-row]").last()).toBeInViewport();
  await expect(page).toHaveURL(/view=list/);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "목록 열기" })).toBeFocused();
  await expect(selected(page)).toHaveAttribute("aria-posinset", "100");
});

test("마우스 휠 한 칸에 한 권씩 넘어간다", async ({ page }) => {
  await signIn(page);
  await page.getByRole("listbox").hover();
  for (const n of [2, 3]) {
    await page.mouse.wheel(0, 120);
    await expect(selected(page)).toHaveAttribute("aria-posinset", String(n));
    await page.waitForTimeout(400);
  }
  await page.mouse.wheel(0, -120);
  await expect(selected(page)).toHaveAttribute("aria-posinset", "2");
});

test("저장에 실패하면 되돌린다", async ({ page }) => {
  await signIn(page, "?year=2025");
  await expect(count(page, "2025년 36권")).toHaveCount(1);
  await openList(page);
  const title = await page.locator("[data-row] h3").first().textContent();
  await page.route("**/s/**", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  const remove = page.getByRole("button", { name: `${title} 독서기록부에서 빼기` });
  await expect(remove).toHaveCount(1);
  await remove.click();
  await page.getByRole("button", { name: "책 빼기" }).click();
  await expect(page.getByText("책을 빼지 못했습니다")).toBeVisible();
  await expect(count(page, "2025년 36권")).toHaveCount(1);
});

test("순위에서 새 연도에 꽂고 돌아오면 그 연도가 보인다", async ({ page }) => {
  await signIn(page);
  await tab(page, "어워드").click();
  await page.waitForURL(/\/rank/); // 책장에도 같은 연도 버튼이 있다
  await pickYear(page, 2023);
  await expect(page.getByText("2023년에 많이 읽은 책")).toBeVisible();
  await page.locator("[data-rank-book]").first().click();
  await page.getByRole("dialog").getByRole("button", { name: "2023년에 추가" }).click();
  await expect(page.getByRole("dialog").getByRole("status")).toHaveText("추가했습니다");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await tab(page, "기록부").click();
  await pickYear(page, 2023);
  await expect(count(page, "2023년 1권")).toHaveCount(1);
});

const rowIds = (page: Page) =>
  page.locator("[data-row]").evaluateAll((rows) => rows.map((row) => (row as HTMLElement).dataset.row!));
const centerOf = async (locator: Locator) => {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** 책이 없는 연도로 간다 */
async function openEmpty(page: Page, year: number) {
  await pickYear(page, year);
  await expect(count(page, `${year}년 0권`)).toHaveCount(1);
}

test("별점을 주면 어워드에 들어가고, 지우면 다시 빠진다", async ({ page }) => {
  await signInAs(page, "demo-reader-12");
  await openEmpty(page, 2008);
  await page.getByRole("button", { name: "첫 책 추가" }).click();
  await page.getByRole("searchbox").fill("햄릿");
  await page.keyboard.press("Enter");
  await page.getByRole("list", { name: "검색 결과" }).getByRole("button").first().click();
  await page.getByRole("button", { name: "2008년에 1권 추가" }).click();
  await expect(activeTitle(page)).toHaveText("햄릿");

  const caption = page.locator("[role=listbox] ~ div:has(> h2)");
  const stars = caption.getByRole("group", { name: /별점$/ });
  const four = stars.getByRole("button", { name: /^4점/ });
  const awards = async (listed: boolean) => {
    await tab(page, "어워드").click();
    await expect(page.getByRole("heading", { name: "어워드" })).toBeVisible();
    await yearButton(page).click();
    const items = page.getByRole("menuitemradio");
    await expect(items.first()).toBeVisible();
    await expect(items.filter({ hasText: "2008년" })).toHaveCount(listed ? 1 : 0);
    if (listed) {
      await items.filter({ hasText: "2008년" }).click();
      await expect(page.locator("[data-ranking] h2")).toHaveText(["햄릿"]);
      await expect(page.locator("[data-stats] .sr-only")).toHaveText("1명, 평균 별점 4.0점");
    } else {
      // 메뉴가 열리는 순간(20ms 안)의 Esc 는 듣지 않는다. 닫힐 때까지 누른다
      await expect(async () => {
        await page.keyboard.press("Escape");
        await expect(items).toHaveCount(0, { timeout: 500 });
      }).toPass();
    }
    await tab(page, "기록부").click();
    await expect(activeTitle(page)).toHaveText("햄릿");
  };

  await awards(false);

  await four.click();
  await expect(four).toHaveAttribute("aria-pressed", "true");
  await page.waitForLoadState("networkidle");
  await awards(true);

  await four.click();
  await expect(four).toHaveAttribute("aria-pressed", "false");
  await page.waitForLoadState("networkidle");
  await awards(false);
});

test("책이 없는 연도도 골라 꽂을 수 있고, 보기만 해서는 책장에 남지 않는다", async ({ page }) => {
  await signIn(page);
  const mine = new URL(page.url()).pathname;
  const yearsOf = async () =>
    ((await (await page.request.get(`/api/shelf/${mine.slice(3)}/2026`)).json()) as { years: number[] })
      .years;
  await openEmpty(page, 2011);
  await expect(page.getByText("2011년에 추가한 책이 없습니다").filter({ visible: true })).toBeVisible();
  await expect(page).toHaveURL(/year=2011/);
  await page.reload();
  await expect(yearButton(page)).toHaveText("2011년");
  await expect(page.getByText("2011년에 추가한 책이 없습니다").filter({ visible: true })).toBeVisible();
  expect(await yearsOf()).not.toContain(2011);

  // 툴바의 책 추가도 보고 있는 연도로 열린다. 다른 화면에서는 책장에 있는 최근 연도다
  await page.getByRole("button", { name: "책 추가", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "연도" })).toHaveValue("2011");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await tab(page, "내 서재").click();
  await page.getByRole("button", { name: "책 추가", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "연도" })).toHaveValue("2026");
  await page.keyboard.press("Escape");
  await tab(page, "기록부").click();

  await page.getByRole("button", { name: "첫 책 추가" }).click();
  await page.getByRole("searchbox").fill("햄릿");
  await page.keyboard.press("Enter");
  await page.getByRole("list", { name: "검색 결과" }).getByRole("button").first().click();
  await page.getByRole("button", { name: "2011년에 1권 추가" }).click();
  await expect(count(page, "2011년 1권")).toHaveCount(1);
  expect(await yearsOf()).toContain(2011);
  await yearButton(page).click();
  await expect(page.getByRole("menuitemradio", { name: /^2011년/ })).toHaveText("2011년1권");
  await expect(page.getByRole("menuitemradio", { name: /^2009년/ })).toHaveText("2009년");
  await page.keyboard.press("Escape");

  // 남에게는 책이 있는 연도만 보인다
  await page.context().clearCookies();
  await page.reload();
  await expect(yearButton(page)).toHaveText("2011년");
  await yearButton(page).click();
  await expect(page.getByRole("menuitemradio", { name: /^2011년/ })).toBeVisible();
  await expect(page.getByRole("menuitemradio", { name: /^2009년/ })).toHaveCount(0);
});

test("올해와 가장 먼 해에서는 그쪽으로 옮길 수 없고, 초점은 남는다. 이상한 연도는 처음 연도로 연다", async ({
  page,
}) => {
  await signIn(page, "?year=2025");
  const place = await older(page).boundingBox();
  await expect(newer(page)).toBeEnabled();
  await newer(page).focus();
  await page.keyboard.press("Enter");
  await expect(yearButton(page)).toHaveText("2026년");
  await expect(newer(page)).toBeDisabled();
  await expect(newer(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(count(page, "2026년 100권")).toHaveCount(1);
  expect(await older(page).boundingBox()).toEqual(place);

  const mine = new URL(page.url()).pathname;
  await page.goto(`${mine}?year=1951`);
  await older(page).click();
  await expect(count(page, "1950년 0권")).toHaveCount(1);
  await expect(older(page)).toBeDisabled();
  await expect(older(page)).toBeFocused();
  await expect(newer(page)).toBeEnabled();
  for (const year of ["2027", "1949", "2020.5", "abc", ""]) {
    await page.goto(`${mine}?year=${year}`);
    await expect(yearButton(page)).toHaveText("2026년");
  }
});

test("연도 메뉴는 고른 연도가 보이게 열리고, 방향키가 거기서 시작한다", async ({ page }) => {
  await signIn(page, "?year=1990");
  await yearButton(page).focus();
  await page.keyboard.press("Enter");
  const item = page.getByRole("menuitemradio", { name: "1990년" });
  await expect(item).toBeFocused();
  await expect(item).toBeInViewport({ ratio: 1 });
  await expect(item).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("menuitemradio").first()).toHaveText(/^2026년/);
  await expect(page.getByRole("menuitemradio").last()).toHaveText("1950년");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(count(page, "1989년 0권")).toHaveCount(1);
  await expect(yearButton(page)).toBeFocused();
});

test("휴대폰에서는 연도가 바텀시트로 뜨고, 목록을 밀어도 시트는 그대로다", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await signIn(page, "?year=1990");
  const sheet = page.getByRole("dialog", { name: "연도" });
  await yearButton(page).tap();
  await page.waitForTimeout(400);
  const current = sheet.getByRole("button", { name: "1990년" });
  await expect(current).toHaveAttribute("aria-current", "true");
  await expect(current).toBeInViewport({ ratio: 1 });
  const box = (await sheet.boundingBox())!;
  expect(box.y + box.height).toBe(844);

  const cdp = await context.newCDPSession(page);
  const swipe = async (from: number, distance: number) => {
    const at = (y: number) => [{ x: 120, y }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(from) });
    for (let i = 1; i <= 10; i++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: at(from + (distance * i) / 10),
      });
      await page.waitForTimeout(16);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  // 목록은 스크롤만 되고, 손잡이를 끌면 닫힌다
  const list = sheet.locator("[data-year-list]");
  const before = await list.evaluate((el) => el.scrollTop);
  await swipe(box.y + 150, 200);
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeLessThan(before - 100);
  expect(await sheet.boundingBox()).toEqual(box);
  await swipe(box.y + 24, 200);
  await expect(sheet).toHaveCount(0);
  await expect(yearButton(page)).toHaveText("1990년");

  await yearButton(page).tap();
  await list.evaluate((el) => el.scrollTo({ top: 0 }));
  await sheet.getByRole("button", { name: /^2025년/ }).tap();
  await expect(sheet).toHaveCount(0);
  await expect(count(page, "2025년 36권")).toHaveCount(1);
  await expect(yearButton(page)).toBeFocused();
  await context.close();
});

test("남의 책장에서는 책이 있는 연도 사이만 옮긴다", async ({ page }) => {
  await page.route("**/api/shelf/dem2reader/*", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { years: number[] };
    await route.fulfill({ response, json: { ...body, years: body.years.filter((year) => year !== 2024) } });
  });
  await page.goto(`${VISITOR}?year=2015`); // 없는 연도
  await expect(yearButton(page)).toHaveText("2026년");
  await older(page).click();
  await expect(count(page, "2025년")).toHaveCount(1);
  // 가운데가 비면 건너뛴다
  await older(page).click();
  await expect(yearButton(page)).toHaveText("2023년");
  await expect(older(page)).toBeDisabled();
  await yearButton(page).click();
  await expect(page.getByRole("menuitemradio")).toHaveText([/^2026년/, /^2025년/, /^2023년/]);
});

test("위아래를 빠르게 눌러도 마지막에 고른 연도만 나온다", async ({ page }) => {
  await signIn(page);
  await expect(page.locator("main [data-on] h2")).toBeVisible(); // 누를 수 있게 된 뒤에 시작한다
  const asked: string[] = [];
  await page.route("**/api/shelf/*/*", async (route) => {
    asked.push(route.request().url().split("/").at(-1)!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    await route.continue();
  });
  /** 누르는 동안 화면에 나온 연도를 프레임마다 적는다 */
  const hurry = (name: string, times: number) =>
    page.evaluate(
      async ([label, n]) => {
        const button = document.querySelector<HTMLElement>(`[aria-label="${label}"]`)!;
        const live = document.querySelector("main > [aria-live]")!;
        const seen = new Set<string>();
        let on = true;
        const look = () => {
          seen.add(live.textContent.slice(0, 5));
          if (on) requestAnimationFrame(look);
        };
        look();
        for (let i = 0; i < n; i++) {
          button.click();
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
        await new Promise((resolve) => setTimeout(resolve, 1200));
        on = false;
        return [...seen];
      },
      [name, times] as const,
    );
  expect(await hurry("이전 연도", 10)).toEqual(["2026년", "2016년"]);
  await expect(page.getByText("2016년에 추가한 책이 없습니다").filter({ visible: true })).toBeVisible();
  await expect(page).toHaveURL(/year=2016/);
  // 지나간 연도는 처음 누른 것 말고는 묻지 않는다
  expect(asked.length).toBeLessThanOrEqual(2);
  expect(await hurry("다음 연도", 10)).toEqual(["2016년", "2026년"]);
  await expect(count(page, "2026년 100권")).toHaveCount(1);
  await expect(activeTitle(page)).toBeVisible();
  await expect(page.getByText(/^\d+년 독서기록부를 불러오는 중/)).toHaveCount(0);
});

test("연도를 바꾸는 중에 창을 열어도 고른 연도에 꽂는다", async ({ page }) => {
  await signIn(page);
  await page.route("**/api/shelf/*/2024", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await pickYear(page, 2024);
  await page.getByRole("button", { name: "책 추가" }).click();
  await expect(page.getByRole("combobox", { name: "연도" })).toHaveValue("2024");
  await expect(count(page, "2024년")).toHaveCount(1);
  await expect(page.getByRole("combobox", { name: "연도" })).toHaveValue("2024");
});

test("책 추가 창에서 연도를 바꿔 꽂는다. 홈은 그 연도로 옮겨 가고, 내 서재와 순위는 그대로 있는다", async ({
  page,
}) => {
  await signIn(page);
  const add = page.getByRole("button", { name: "책 추가", exact: true });
  const year = page.getByRole("combobox", { name: "연도" });
  const dialog = page.getByRole("dialog");
  const pick = async (title: string) => {
    await page.getByRole("searchbox").fill(title);
    await page.keyboard.press("Enter");
    await dialog
      .getByRole("list", { name: "검색 결과" })
      .getByRole("button", { name: title })
      .first()
      .click();
  };
  // 책이 있는 해라야 다른 화면에서도 고를 수 있다
  await openEmpty(page, 2010);
  await page.getByRole("button", { name: "첫 책 추가" }).click();
  await pick("페스트");
  await dialog.getByRole("button", { name: "2010년에 1권 추가" }).click();
  await expect(count(page, "2010년 1권")).toHaveCount(1);
  await pickYear(page, 2025);
  // 홈에서는 보고 있는 연도가 골라져 있고, 바꿔도 고른 책은 남는다
  await add.click();
  await expect(year).toHaveValue("2025");
  await pick("햄릿");
  await expect(dialog.getByRole("button", { name: "2025년에 1권 추가" })).toBeVisible();
  await year.selectOption("2010");
  await dialog.getByRole("button", { name: "2010년에 1권 추가" }).click();
  await expect(yearButton(page)).toHaveText("2010년");
  await expect(count(page, "2010년 2권")).toHaveCount(1);
  await expect(activeTitle(page)).toHaveText(/햄릿/);

  // 내 서재와 순위에서는 가장 최근 연도가 골라져 있다
  await tab(page, "내 서재").click();
  await expect(page.locator("[data-library-book]").first()).toBeVisible();
  await add.click();
  await expect(year).toHaveValue("2026");
  await year.selectOption("2010");
  await pick("변신");
  await dialog.getByRole("button", { name: "2010년에 1권 추가" }).click();
  await expect(page.getByText("2010년에 1권을 추가했습니다")).toBeVisible();
  await expect(tab(page, "내 서재")).toHaveAttribute("aria-current", "page");

  await tab(page, "어워드").click();
  await expect(page.getByText("2026년에 많이 읽은 책")).toBeVisible();
  await add.click();
  await expect(year).toHaveValue("2026");
  await year.selectOption("2010");
  await pick("월든");
  await dialog.getByRole("button", { name: "2010년에 1권 추가" }).click();
  await expect(page.getByText("2010년에 1권을 추가했습니다")).toBeVisible();
  await expect(tab(page, "어워드")).toHaveAttribute("aria-current", "page");

  // 홈의 책장에 바로 들어와 있다
  await tab(page, "기록부").click();
  await expect(yearButton(page)).toHaveText("2010년");
  await expect(count(page, "2010년 4권")).toHaveCount(1);
});

test("목록에서 끌어 바꾼 순서가 저장되고 커버플로우에도 이어진다", async ({ page }) => {
  await signIn(page);
  await openEmpty(page, 2012);
  for (const [i, title] of ["햄릿", "월든", "변신"].entries()) {
    await page.getByRole("button", { name: i ? "책 추가" : "첫 책 추가" }).click();
    await page.getByRole("searchbox").fill(title);
    await page.keyboard.press("Enter");
    await page.getByRole("list", { name: "검색 결과" }).getByRole("button").first().click();
    await page.getByRole("button", { name: "2012년에 1권 추가" }).click();
    await expect(count(page, `2012년 ${i + 1}권`)).toHaveCount(1);
  }
  await openList(page);
  await page.waitForTimeout(400);
  const [a, b, c] = await rowIds(page);
  const grips = page.locator("[data-grip]");

  // 끝의 책을 맨 위로. 끄는 동안 다른 줄은 transform 으로만 비켜난다
  const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/s/"));
  const [from, top] = [await centerOf(grips.nth(2)), await centerOf(grips.nth(0))];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(top.x, top.y - 10, { steps: 8 });
  await expect(page.locator("[data-row]").first()).toHaveAttribute("style", /translate3d\(0px, \d/);
  expect(await rowIds(page)).toEqual([a, b, c]);
  await page.mouse.up();
  expect(await rowIds(page)).toEqual([c, a, b]);
  await (await saved).finished();

  // 키보드로 한 칸 내리고, 낭독기에 알린다
  const moved = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/s/"));
  await grips.first().focus();
  await page.keyboard.press("ArrowDown");
  expect(await rowIds(page)).toEqual([a, c, b]);
  await expect(page.getByText("3권 중 2번째로 옮겼습니다")).toHaveCount(1);
  await expect(grips.nth(1)).toBeFocused();
  await (await moved).finished();
  await page.reload();
  await expect(page.locator("[data-row]").first()).toBeVisible();
  expect(await rowIds(page)).toEqual([a, c, b]);
  await closeList(page);
  await expect(page.getByRole("option").first()).toHaveAttribute("id", `book-${a}`);
  await expect(page.getByRole("option").nth(1)).toHaveAttribute("id", `book-${c}`);

  // 저장하지 못하면 되돌린다
  await openList(page);
  await page.route("**/s/**", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await grips.first().focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText("순서를 저장하지 못했습니다")).toBeVisible();
  await expect.poll(() => rowIds(page)).toEqual([a, c, b]);
});

test("100권 목록의 가장자리로 끌면 저절로 스크롤되고, Esc 를 누르면 그대로다", async ({ page }) => {
  await signIn(page, "?view=list&year=2026").catch(() => {});
  await expect(page.locator("[data-row]").first()).toBeVisible();
  const before = await rowIds(page);
  const grip = page.locator("[data-grip]").first();
  const { x, y } = await centerOf(grip);
  const bottom = await page
    .locator("[role=dialog] [tabindex='-1']:has(ul)")
    .evaluate((el) => el.getBoundingClientRect().bottom);
  const scrolled = () =>
    page
      .locator("[data-row]")
      .first()
      .evaluate((el) => el.closest("[tabindex='-1']")!.scrollTop);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, bottom - 20, { steps: 6 });
  await expect.poll(scrolled).toBeGreaterThan(1200);
  // 끄는 줄은 스크롤되는 동안에도 손 아래에 있다
  expect(Math.abs((await centerOf(grip)).y - (bottom - 20))).toBeLessThan(60);
  // 끄는 중의 Esc 는 끌기만 그만두고 창은 그대로다
  await page.keyboard.press("Escape");
  await page.mouse.move(5, 5);
  await page.mouse.up();
  await page.waitForTimeout(300);
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await rowIds(page)).toEqual(before);
  expect(await page.locator("[data-row][style*=transform]").count()).toBe(0);
});

test("손잡이가 아닌 곳을 밀면 스크롤되고, 손잡이를 끌다 터치가 끊기면 그대로다", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await signIn(page, "?year=2025");
  await openList(page);
  await page.waitForTimeout(400);
  const before = await rowIds(page);
  const cdp = await context.newCDPSession(page);
  const touch = (type: string, points: object[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points } as never);
  const list = page.locator("[role=dialog] [tabindex='-1']:has(ul)");
  const grip = await centerOf(page.locator("[data-grip]").first());

  await touch("touchStart", [grip]);
  for (let i = 1; i <= 10; i++) {
    await touch("touchMove", [{ x: grip.x, y: grip.y + i * 22 }]);
    await page.waitForTimeout(16);
  }
  expect(await list.evaluate((el) => el.scrollTop)).toBe(0);
  await expect(page.locator("[data-row][data-dragging]")).toHaveCount(1);
  await touch("touchCancel", []);
  await page.waitForTimeout(300);
  await expect(page.locator("[data-row][data-dragging]")).toHaveCount(0);
  expect(await rowIds(page)).toEqual(before);

  await touch("touchStart", [{ x: 220, y: 600 }]);
  for (let i = 1; i <= 10; i++) {
    await touch("touchMove", [{ x: 220, y: 600 - i * 22 }]);
    await page.waitForTimeout(16);
  }
  await touch("touchEnd", []);
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
  await context.close();
});

test("공유하기는 연도 없이 책장 주소를 건넨다", async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(navigator, { share: undefined });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (text: string) => Object.assign(window, { copied: text }) },
    });
  });
  await page.goto(`${VISITOR}?year=2025`);
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await page.getByRole("menuitem", { name: "공유하기" }).click();
  await expect(page.getByText("주소를 복사했습니다")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toMatch(
    /\/s\/dem2reader$/,
  );
});

test.describe("고해상도 화면", () => {
  test.use({ deviceScaleFactor: 2 });
  const cover = (page: Page) => selected(page).locator("[data-face=cover]");
  const sharp = (page: Page) => cover(page).locator('img[src$="/XL"]');

  test("양옆 표지를 미리 받아, 넘기는 순간부터 같은 자리에 XL 이 있다", async ({ page }) => {
    await signIn(page);
    await expect(sharp(page)).toHaveCount(1);
    await page.waitForTimeout(1200); // 다 펼쳐진 뒤에 자리를 잰다
    expect(await sharp(page).boundingBox()).toEqual(
      await cover(page).locator('img[src$="/L"]').boundingBox(),
    );
    expect(await sharp(page).evaluate((el: HTMLImageElement) => el.complete && el.naturalHeight)).toBe(1200);
    const layers = page.locator('[data-face=cover] img[src$="/XL"]');
    await expect.poll(() => layers.count()).toBeGreaterThan(2);

    await page.getByRole("listbox").focus();
    // 펼쳐지기 시작한 프레임에 이미 겹쳐 있는지 본다
    const ready = page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          const first = document.querySelector("[data-turning]");
          const look = () => {
            const book = document.querySelector("[data-turning][aria-selected=true]");
            if (!book || book === first) requestAnimationFrame(look);
            else resolve(book.querySelector('[data-face=cover] img[src$="/XL"]') !== null);
          };
          look();
        }),
    );
    await page.keyboard.press("ArrowRight");
    expect(await ready).toBe(true);

    // 멀리 넘겨도 큰 이미지는 정해 둔 수만 들고 있고, 겹친 이미지는 깨지지 않는다
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(80);
    }
    await expect(selected(page)).toHaveAttribute("aria-posinset", "14");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    expect(await layers.count()).toBeLessThanOrEqual(6);
    const broken = await page
      .locator('[data-face] img[src$="/XL"]')
      .evaluateAll((els) => els.filter((el) => (el as HTMLImageElement).naturalWidth === 0).length);
    expect(broken).toBe(0);
  });

  test("늦게 온 XL 은 L 위에 서서히 떠오른다", async ({ page }) => {
    // 효과는 0.3초면 끝나 밖에서 들여다보면 놓칠 수 있다. 부르는 순간을 페이지 안에서 적어 둔다
    await page.addInitScript(() => {
      const fades: object[] = [];
      Object.assign(window, { fades });
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (keyframes, options) {
        const animation = animate.call(this, keyframes, options);
        if (this instanceof HTMLImageElement && this.src.endsWith("/XL")) {
          const [from] = (animation.effect as KeyframeEffect).getKeyframes();
          const book = this.closest<HTMLElement>("[data-book-id]");
          fades.push({
            book: book?.id,
            from: from?.opacity,
            lasts: Number(animation.effect?.getTiming().duration) > 100,
          });
        }
        return animation;
      };
    });
    let release = () => {};
    const opened = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\/cover\/.*\/XL$/, async (route) => {
      await opened;
      await route.continue();
    });
    await signIn(page);
    await expect(cover(page).locator('img[src$="/L"]')).toHaveCSS("opacity", "1");
    await expect(cover(page)).toHaveAttribute("style", /scaleX\(1\)/);
    await expect(sharp(page)).toHaveCount(0);
    release();
    await expect(sharp(page)).toHaveCSS("opacity", "1");
    // 펼친 책에서 한 번만. 접혀 있는 양옆 표지에는 효과가 없다
    const book = await selected(page).getAttribute("id");
    expect(await page.evaluate(() => (window as unknown as { fades: object[] }).fades)).toEqual([
      { book, from: "0", lasts: true },
    ]);
  });

  test("XL 이 없거나 대체 이미지면 L 을 그대로 둔다", async ({ page }) => {
    await signIn(page);
    await page.getByRole("listbox").focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
    for (const title of ["죄와 벌", "노인과 바다"]) {
      await expect(activeTitle(page)).toHaveText(title);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(400);
      await expect(sharp(page)).toHaveCount(0);
      await expect(cover(page).locator('img[src$="/L"]')).toHaveCSS("opacity", "1");
      await page.keyboard.press("ArrowRight");
    }
  });

  test("작은 표지는 작은 크기만, 순위 1위는 XL 을 받는다", async ({ page }) => {
    const requested: string[] = [];
    page.on("request", (r) => r.url().includes("/demo-image/") && requested.push(r.url()));
    await page.goto("/rank?year=2025");
    await expect(page.locator("main ol").first().locator('img[src$="/XL"]').first()).toBeVisible();
    const small = page.locator("main ol").nth(1).locator("img");
    for (const img of await small.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.currentSrc)).toMatch(/\/M$/);
    }
    await page.goto(`${VISITOR}?view=list`);
    await expect(page.locator("[data-row] img").first()).toBeVisible();
    requested.length = 0;
    await page.waitForTimeout(1200);
    expect(requested.filter((url) => url.endsWith("/XL"))).toEqual([]);
  });
});

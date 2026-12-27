import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// 시험마다 다른 사람으로 들어가 목록이 섞이지 않게 한다. 이웃의 닉네임은 "책 읽는 고양이" 다
const CAT = "dem2nanum2";
const MEMO = "개똥아";

async function openAs(page: Page, user: string, path: string) {
  await page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
  await page.goto(path);
}
const code = (page: Page) => page.getByLabel("이웃의 초대코드나 독서기록부 주소");
const rows = (page: Page) => page.locator("[data-friend-row]");
const opener = (page: Page) => page.locator("[data-add-friend]");
const refusal = (page: Page) => page.locator("#friend-code-message");
/** 제목 줄의 버튼으로 창을 열어 넣는다. 거절당해 열려 있으면 그 창에 이어서 넣는다 */
async function add(page: Page, text: string, memo?: string) {
  if (!(await code(page).isVisible())) await opener(page).click();
  await code(page).fill(text);
  if (memo) await page.getByLabel(/^내 메모/).fill(memo);
  await page.getByRole("button", { name: "추가", exact: true }).click();
}
const added = (page: Page) => expect(page.getByRole("dialog")).toHaveCount(0);

test("코드로 이웃을 저장하고 메모를 붙이면 목록과 이웃의 책장에 나오고, 빼면 사라진다", async ({ page }) => {
  await openAs(page, "demo-reader-12", "/friends");
  await expect(page.getByText("아직 저장한 이웃이 없습니다")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "이웃의 독서기록부" })).toBeVisible();
  const mine = refusal(page);
  // 빈 목록에서도 바로 추가할 수 있다
  await page.locator("section").getByRole("button", { name: "이웃의 독서기록부 추가" }).click();
  await expect(code(page)).toBeFocused();
  await add(page, "abc");
  await expect(mine).toContainText("10자리");
  await add(page, "zzzzz-zzzzz");
  await expect(mine).toHaveText("이 코드의 독서기록부가 없습니다");
  await add(page, "DEM2N ANUM2");
  await expect(rows(page)).toHaveText(["책 읽는 고양이"]);
  await added(page);
  await expect(page.getByText("목록에 저장했습니다")).toBeVisible();
  await expect(opener(page)).toBeFocused();
  await add(page, `https://example.com/s/${CAT}?year=2025`);
  await expect(mine).toHaveText("이미 목록에 있는 이웃입니다");
  // 실패해도 쓴 것이 남고, 닫았다 열면 비어 있다
  await expect(code(page)).toHaveValue(/example\.com/);
  await page.keyboard.press("Escape");
  await added(page);
  await opener(page).click();
  await expect(code(page)).toHaveValue("");
  await add(page, "dem2r-eader");
  // 나중에 추가한 사람이 위다
  await expect(rows(page)).toHaveText(["익명의 사용자", "책 읽는 고양이"]);

  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "익명의 사용자 메모 고치기" }).click();
  await expect(dialog.getByLabel("내 메모")).toBeFocused();
  await dialog.getByLabel("내 메모").fill("가".repeat(21));
  await expect(dialog.getByRole("button", { name: "저장" })).toBeDisabled();
  await dialog.getByLabel("내 메모").fill(`  ${MEMO} `);
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(rows(page).first().locator("[data-friend-memo]")).toContainText(MEMO);

  await rows(page).first().click();
  await expect(page).toHaveURL(/\/s\/dem2reader$/);
  await expect(page.getByRole("option").first()).toBeVisible();
  await expect(page.locator("[data-back] [data-friend]")).toContainText(/익명의 사용자.*개똥아/);
  // 이웃의 책장에서 둘러보기를 거쳐 독서기록부로 가면 내 책장이다
  const nav = page.getByRole("navigation", { name: "화면" });
  await nav.getByRole("link", { name: "둘러보기" }).click();
  await expect(rows(page)).toHaveCount(2);
  await nav.getByRole("link", { name: "독서기록부" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "독서기록부" })).toBeVisible();

  await nav.getByRole("link", { name: "둘러보기" }).click();
  await page.getByRole("button", { name: "개똥아 메모 고치기" }).click();
  await dialog.getByLabel("내 메모").fill(" ");
  await dialog.getByRole("button", { name: "저장" }).click();
  await expect(rows(page)).toHaveText(["익명의 사용자", "책 읽는 고양이"]);
  // 전에 열어 둔 이웃의 책장에도 지운 메모가 남아 있지 않다
  await rows(page).first().click();
  const tag = page.locator("[data-back] [data-friend]").filter({ visible: true });
  await expect(tag).toHaveText("익명의 사용자");
  await nav.getByRole("link", { name: "둘러보기" }).click();
  await page.getByRole("button", { name: "익명의 사용자 목록에서 빼기" }).click();
  const asking = page.getByRole("alertdialog");
  await asking.getByRole("button", { name: "그대로 두기" }).click();
  await expect(rows(page)).toHaveCount(2);
  await page.getByRole("button", { name: "익명의 사용자 목록에서 빼기" }).click();
  await asking.getByRole("button", { name: "목록에서 빼기" }).click();
  await expect(asking).toHaveCount(0);
  await expect(rows(page)).toHaveText(["책 읽는 고양이"]);
  // 저장하지 않은 사람의 책장에는 이름이 없다
  await page.goto("/s/dem2reader");
  await expect(page.getByRole("option").first()).toBeVisible();
  await expect(page.locator("[data-friend]")).toHaveCount(0);
});

test("메모와 닉네임은 저장한 사람의 응답에만 있고, 상대는 저장된 것을 알 수 없다", async ({
  page,
  playwright,
}) => {
  const secret = "비밀메모칠칠";
  await openAs(page, "demo-reader-13", "/friends");
  // 추가하면서 바로 메모를 붙인다. 너무 길면 보낼 수 없다
  await opener(page).click();
  await page.getByLabel(/^내 메모/).fill("가".repeat(21));
  await code(page).fill(CAT);
  await expect(page.getByRole("button", { name: "추가", exact: true })).toBeDisabled();
  await add(page, CAT, secret);
  await added(page);
  await expect(page.locator("[data-friend-memo]")).toBeVisible();
  const mine = await page.request.get(`/s/${CAT}`);
  expect(await mine.text()).toContain(secret);
  expect(mine.headers()["cache-control"]).toMatch(/no-store/);

  const paths = [`/s/${CAT}`, "/friends", "/rank", "/", `/api/shelf/${CAT}/2026`, `/api/library/${CAT}`];
  const look = async (request: APIRequestContext) => {
    const bodies: string[] = [];
    for (const path of paths)
      for (const headers of [{}, { RSC: "1" }] as Record<string, string>[])
        bodies.push(await (await request.get(path, { headers })).text());
    return bodies.join("\n");
  };
  const as = (user: string) =>
    playwright.request.newContext({
      baseURL: "http://127.0.0.1:3113",
      extraHTTPHeaders: user ? { Cookie: `mbs-demo-user=${user}` } : {},
    });
  // 로그인하지 않은 사람, 관계없는 사람, 메모가 붙은 본인(demo-reader-1)
  for (const user of ["", "demo-reader-14", "demo-reader-1"]) {
    const request = await as(user);
    const seen = await look(request);
    expect(seen).not.toContain(secret);
    expect(seen).not.toContain("demo-reader-13");
    if (user !== "demo-reader-1") expect(seen).not.toContain("책 읽는 고양이");
    if (user) expect(await (await request.get("/friends")).text()).toContain("아직 저장한 이웃이 없습니다");
    await request.dispose();
  }
});

test("이웃의 이름과 메모가 길어도 연도와 목록 버튼은 그대로고, 자리가 모자라면 메모부터 줄어든다", async ({
  page,
}) => {
  test.setTimeout(60_000);
  // 스무 자를 꽉 채운 닉네임
  const long = "가나다라마바사아자차카타파하거너더러머버";
  await openAs(page, "demo-reader-9", "/friends");
  await page.getByRole("button", { name: /프로필 메뉴$/ }).click();
  await page.getByRole("menuitem", { name: "내 정보" }).click();
  await page.locator("#nickname").fill(long);
  await page.locator("#nickname").press("Enter");
  await expect(page.locator(`header button[aria-label^="${long}"]`)).toBeAttached();
  const theirs = (await page.locator("[data-my-code]").textContent())!;

  await openAs(page, "demo-reader-15", "/friends");
  const memo = "아주아주긴메모스무자를꽉채워서쓴메모다요";
  await add(page, CAT, memo);
  await added(page);
  await add(page, theirs, memo);
  await added(page);
  await expect(rows(page)).toHaveCount(2);

  /** 왼쪽부터 뒤로 가기, 연도(그 옆의 버튼까지), 목록 열기나 정렬하기 */
  const boxesOf = () =>
    page
      .locator("[data-back], [data-back] + div button, main button[aria-haspopup]")
      .filter({ visible: true })
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
  for (const [width, height] of [
    [280, 653],
    [320, 568],
    [390, 844],
    [640, 800],
    [844, 390],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/friends");
    await expect(rows(page).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const lang of width === 320 ? ["ko", "en", "zh-Hans", "zh-Hant", "ja"] : ["ko"]) {
      await page.context().addCookies([{ name: "lang", value: lang, url: "http://127.0.0.1:3113" }]);
      // 저장하지 않은 이웃의 책장에서 버튼의 원래 크기를 잰다
      await page.goto("/s/dem2reader");
      await expect(page.locator("[data-back]:visible")).toBeVisible();
      const usual = (await boxesOf()).slice(1).map((box) => box.width);
      for (const neighbor of [CAT, theirs.replace("-", "")]) {
        const where = `${neighbor === CAT ? "보통" : "긴"} 이름 ${lang} ${width}`;
        await page.goto(`/s/${neighbor}`);
        await expect(page.locator("[data-back] [data-friend]:visible")).toBeVisible();
        const boxes = await boxesOf();
        expect(
          boxes.slice(1).map((box) => box.width),
          where,
        ).toEqual(usual);
        for (const [i, box] of boxes.slice(1).entries())
          expect(box.x, where).toBeGreaterThanOrEqual(boxes[i]!.x + boxes[i]!.width - 0.1);
        expect(boxes.at(-1)!.x + boxes.at(-1)!.width, where).toBeLessThanOrEqual(width);
        // 메모가 보이면 이름은 잘리지 않았다. 아주 좁지 않으면 보통 길이의 이름은 늘 다 보인다
        const seen = await page.locator("[data-friend]:visible > span").evaluate((line) => {
          const [name, memo] = [...line.children] as HTMLElement[];
          return {
            whole: name!.scrollWidth <= name!.clientWidth,
            memo: memo!.getBoundingClientRect().top < line.getBoundingClientRect().bottom,
          };
        });
        expect(seen.whole || !seen.memo, where).toBe(true);
        if (neighbor === CAT && width >= 320) expect(seen.whole, where).toBe(true);
        if (width === 1440) expect(seen, where).toEqual({ whole: true, memo: true });
        // 내 서재에서도 뒤로 가기는 그대로다
        await page.getByRole("navigation").getByRole("link").nth(1).click();
        await expect(page.locator("[data-library-book]").first()).toBeVisible();
        expect((await boxesOf())[0], where).toEqual(boxes[0]);
      }
    }
    await page.context().clearCookies({ name: "lang" });
  }
});

test("둘러보기의 추가 버튼은 제목 줄의 오른쪽 끝에 있고, 제목 옆의 베타 딱지는 또렷하다", async ({
  page,
}) => {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await openAs(page, "demo-reader-14", "/friends");
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toHaveText("둘러보기 베타");
    const [head, button] = [(await title.boundingBox())!, (await opener(page).boundingBox())!];
    expect(Math.abs(head.y + head.height / 2 - button.y - button.height / 2)).toBeLessThanOrEqual(1);
    expect(width - button.x - button.width).toBeLessThanOrEqual(8);
    await expect(page.locator("header button")).toHaveCount(2);
    await expect(page.getByRole("navigation", { name: "화면" })).not.toContainText("베타");
  }
  const contrast = await page.locator("[data-beta]").evaluate((el) => {
    const light = (color: string) => {
      const [r, g, b] = color.match(/[\d.]+/g)!.map((n) => {
        const c = Number(n) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05;
    };
    const { color, backgroundColor } = getComputedStyle(el);
    return light(backgroundColor) / light(color);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
});

test("내 정보에서 내 초대코드를 복사하고, 그 코드는 추가할 수 없다", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-write"]);
  await openAs(page, "demo-reader-16", "/friends");
  await page.getByRole("button", { name: /프로필 메뉴$/ }).click();
  await page.getByRole("menuitem", { name: "내 정보" }).click();
  const code = page.locator("[data-my-code]");
  await expect(code).toHaveText(/^[a-z2-9]{5}-[a-z2-9]{5}$/);
  const shown = await code.textContent();
  await page.evaluate(() => {
    navigator.clipboard.writeText = async (text) => void Object.assign(window, { copied: text });
  });
  await page.getByRole("button", { name: "복사", exact: true }).click();
  await expect(page.getByText("코드를 복사했습니다")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe(shown);
  await page.keyboard.press("Escape");
  await add(page, shown!);
  await expect(refusal(page)).toHaveText("내 코드입니다. 이웃의 코드를 넣어 주세요");
  // 마구 넣으면 잠시 막는다
  for (let i = 0; i < 20; i++) {
    await add(page, "zzzzzzzzzz");
    await expect(refusal(page)).not.toBeEmpty();
  }
  await expect(refusal(page)).toContainText("1분 뒤에");
});

test("추가 창은 휴대폰에서 화면을 다 덮고, 자판이 올라와도 버튼이 보이며, 뒤로 가기로 닫힌다", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await openAs(page, "demo-reader-18", "/friends");
  await opener(page).tap();
  const dialog = page.getByRole("dialog", { name: "이웃의 독서기록부 추가" });
  await expect(code(page)).toBeFocused();
  await expect.poll(() => dialog.boundingBox()).toMatchObject({ x: 0, y: 0, width: 390, height: 844 });
  await page.evaluate(() => {
    Object.defineProperty(visualViewport!, "height", { value: 420, configurable: true });
    visualViewport!.dispatchEvent(new Event("resize"));
  });
  const send = page.getByRole("button", { name: "추가", exact: true });
  const box = (await send.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(420);
  // 자판 뒤까지 창의 색이다
  const [sheet, popup] = await page.evaluate(() =>
    ["[data-slot=dialog-overlay]", "[data-slot=dialog-content]"].map(
      (each) => getComputedStyle(document.querySelector(each)!).backgroundColor,
    ),
  );
  expect(sheet).toBe(popup);
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/friends$/);
  await expect(page.getByRole("heading", { level: 1, name: "둘러보기" })).toBeVisible();
  await context.close();
});

test("로그인하지 않은 사람은 둘러보기에서 로그인 안내를 본다", async ({ page }) => {
  await page.goto("/friends");
  await page.locator("main").getByRole("link", { name: "로그인" }).click();
  await expect(page).toHaveURL(/\/login/);
});

test("고객센터는 누구나 보고, 공개한 공지만 글 그대로 나온다", async ({ page, request }) => {
  await page.goto("/rank");
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await page.getByRole("menuitem", { name: "고객센터" }).click();
  await expect(page).toHaveURL(/\/support$/);
  const notices = page.locator("main li a").filter({ visible: true });
  await expect(notices).toHaveText([/^둘러보기가 생겼습니다2026년 12월 28일$/, /^마이북스탠다드를 엽니다/]);
  await expect(page.getByRole("navigation", { name: "화면" }).locator("[aria-current]")).toHaveCount(0);
  await notices.first().click();
  const article = page.locator("article");
  await expect(article.getByRole("heading", { name: "둘러보기가 생겼습니다" })).toBeVisible();
  await expect(article).toContainText("<b>이 줄은 꾸밈 없이 그대로 보입니다</b>");
  await expect(article.getByRole("link")).toHaveAttribute("href", "https://example.com/friends");
  await expect(page).toHaveTitle("둘러보기가 생겼습니다 · 마이북스탠다드");
  await page.getByRole("link", { name: "고객센터" }).click();
  await expect(notices).toHaveCount(2);
  const draft = "/support/00000000-0000-4000-8000-0000000000a3";
  await page.goto(draft);
  await expect(page.getByRole("heading", { name: "찾을 수 없는 공지입니다" })).toBeVisible();
  for (const path of [draft, "/support"])
    expect(await (await request.get(path)).text()).not.toMatch(/쓰다 만 공지|아직 공개하지/);
});

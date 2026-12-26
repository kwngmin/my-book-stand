import { expect, test, type BrowserContext, type Page } from "@playwright/test";

// 메모 창 · 바텀시트 · 닉네임. 책장 기록을 바꾸는 시험은 서로 다른 책을 쓴다.
const VISITOR = "/s/dem2reader";
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

async function signIn(page: Page, query = "?year=2025") {
  await page.goto("/login");
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  await page.goto(new URL(page.url()).pathname + query);
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.waitForTimeout(1000); // 첫 책이 다 펼쳐진 뒤
}

const cover = (page: Page) => page.locator("[role=option][aria-selected=true] [data-face=cover]");
const memo = (page: Page) => page.getByRole("dialog", { name: "메모" });
const field = (page: Page) => memo(page).getByRole("textbox");
const save = (page: Page) => memo(page).getByRole("button", { name: "저장" });
const sheet = (page: Page) => page.getByRole("dialog", { name: "2025년" });
const touchOn = async (context: BrowserContext, page: Page) => {
  const cdp = await context.newCDPSession(page);
  return (type: "touchStart" | "touchMove" | "touchEnd", points: { x: number; y: number }[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
};

test("펼친 책을 누르면 메모를 쓰고, 고치고, 비워서 지운다. 실패해도 쓴 글이 남는다", async ({ page }) => {
  await signIn(page);
  await cover(page).click();
  await expect(field(page)).toBeFocused();
  await expect(memo(page).getByRole("link", { name: /예스24에서 보기/ })).toBeVisible();
  await expect(save(page)).toBeDisabled();
  await field(page).fill("첫 줄\n<b>둘째</b> 줄 📚");
  await expect(memo(page).getByText("983자 남음")).toBeVisible();
  const block = "**/s/**";
  await page.route(block, (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await save(page).click();
  await expect(memo(page).getByRole("alert")).toContainText("다시 시도해 주세요");
  await expect(field(page)).toHaveValue("첫 줄\n<b>둘째</b> 줄 📚");
  await page.unroute(block);
  await save(page).click();
  await expect(memo(page)).toHaveCount(0);

  await page.reload();
  await page.waitForTimeout(1000);
  await page.getByRole("listbox").focus();
  await page.keyboard.press("Enter");
  await expect(field(page)).toHaveValue("첫 줄\n<b>둘째</b> 줄 📚");
  await field(page).fill("가".repeat(1001));
  await expect(memo(page).getByText("1자 넘었습니다")).toBeVisible();
  await expect(save(page)).toBeDisabled();

  // 저장하지 않고 닫으면 한 번 묻고, 버린 글은 다시 열 때 나오지 않는다
  await page.keyboard.press("Escape");
  const asking = page.getByRole("alertdialog");
  await asking.getByRole("button", { name: "계속 쓰기" }).click();
  await expect(field(page)).toHaveValue("가".repeat(1001));
  await page.keyboard.press("Escape");
  await asking.getByRole("button", { name: "저장하지 않고 닫기" }).click();
  await expect(memo(page)).toHaveCount(0);
  await cover(page).click();
  await expect(field(page)).toHaveValue("첫 줄\n<b>둘째</b> 줄 📚");
  await page.keyboard.press("Escape");
  await expect(memo(page)).toHaveCount(0);

  // 책을 빼면 메모도 지워진다고 알린다
  await page.getByRole("button", { name: "목록보기" }).click();
  await page.locator("[data-remove]").first().click();
  await expect(asking).toContainText("메모도 함께 지워집니다");
  await asking.getByRole("button", { name: "그대로 두기" }).click();
  await page.keyboard.press("Escape");

  await page.getByRole("listbox").focus();
  await page.keyboard.press("Enter");
  await field(page).fill("  \n ");
  await save(page).click();
  await expect(memo(page)).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(field(page)).toHaveValue("");
});

test("메모는 방문자에게 내용도, 있다는 사실도 나가지 않는다", async ({ page, request }) => {
  // 책장 주인(demo-reader-0)으로 쓴 뒤 방문자로 본다
  await page.goto("/login");
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  const [cookie] = (await page.context().cookies()).filter(({ value }) => value === "demo-me");
  await page.context().addCookies([{ ...cookie!, value: "demo-reader-0" }]);
  await page.goto(`${VISITOR}?year=2025`);
  // 닉네임을 받지 못한 사람은 무작위 ID 대신 이렇게 보인다
  await expect(page.locator("header")).toContainText("익명의 사용자");
  await expect(page.locator("header")).not.toContainText(/님|dem2reader/);
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await page.getByRole("menuitem", { name: "내 정보" }).click();
  await expect(page.getByLabel("닉네임", { exact: true })).toHaveValue("");
  await expect(page.getByPlaceholder("익명의 사용자")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(1000);
  await page.getByRole("listbox").focus();
  await page.keyboard.press("Enter");
  await field(page).fill("비밀메모-7391");
  await save(page).click();
  await expect(memo(page)).toHaveCount(0);
  const mine = await page.request.get("/api/shelf/dem2reader/2025");
  expect(await mine.text()).toContain("비밀메모-7391");

  // 로그인하지 않은 사람과 다른 계정으로 로그인한 사람
  const visitors: Record<string, string>[] = [{}, { cookie: `${cookie!.name}=demo-me` }];
  for (const headers of visitors) {
    for (const url of [
      `${VISITOR}?year=2025`,
      `${VISITOR}?year=2025&view=list`,
      "/api/shelf/dem2reader/2025",
      "/api/library/dem2reader",
      "/rank?year=2025",
    ])
      for (const rsc of [false, true]) {
        const response = await request.get(url, { headers: rsc ? { ...headers, rsc: "1" } : headers });
        expect(response.ok()).toBe(true);
        expect(await response.text(), url).not.toMatch(/비밀메모|memo\\*"/);
      }
  }
  await page.context().clearCookies();
  await page.goto(`${VISITOR}?year=2025`);
  await page.waitForTimeout(1000);
  await cover(page).click();
  await page.getByRole("listbox").focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("넘기는 중에는 메모가 열리지 않고, 두 번 눌러도 창이 닫히지 않는다", async ({ browser }) => {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  await signIn(page);
  const touch = await touchOn(context, page);
  const at = { x: 195, y: 640 };
  // 세게 밀고 미끄러지는 동안 누른다
  await touch("touchStart", [{ x: 330, y: at.y }]);
  for (let x = 300; x >= 60; x -= 40) await touch("touchMove", [{ x, y: at.y }]);
  await touch("touchEnd", []);
  await page.waitForTimeout(60);
  await page.touchscreen.tap(at.x, at.y);
  await page.waitForTimeout(700);
  await expect(memo(page)).toHaveCount(0);

  await page.waitForTimeout(500);
  await page.touchscreen.tap(at.x, at.y);
  await page.waitForTimeout(120);
  await page.touchscreen.tap(at.x, at.y);
  await page.waitForTimeout(300);
  await expect(memo(page)).toBeVisible();
  const box = (await memo(page).boundingBox())!;
  expect(box.y).toBe(16);
  expect(Math.abs(box.x + box.width / 2 - 195)).toBeLessThan(1);
  expect(
    await field(page).evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(16);

  // 자판이 올라오고, 휴대폰을 펴고 접어도 쓰던 글과 저장 버튼이 남는다
  await field(page).fill("쓰던 글\n".repeat(60));
  await page.evaluate(() => {
    const view = window.visualViewport!;
    Object.defineProperty(view, "height", { value: 230, configurable: true });
    view.dispatchEvent(new Event("resize"));
  });
  await expect.poll(async () => (await memo(page).boundingBox())!.height).toBeLessThanOrEqual(230);
  for (const part of [field(page), save(page)]) {
    const { y, height } = (await part.boundingBox())!;
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y + height).toBeLessThanOrEqual(230);
  }
  await page.setViewportSize({ width: 890, height: 626 });
  await page.waitForTimeout(300);
  await expect(field(page)).toHaveValue("쓰던 글\n".repeat(60));
  await expect(save(page)).toBeInViewport({ ratio: 1 });
  await context.close();
});

test("바텀시트는 손잡이를 끌어내리거나 눌러서 닫고, 조금 끌면 제자리로 돌아온다", async ({ browser }) => {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  await signIn(page);
  const touch = await touchOn(context, page);
  const open = async () => {
    await page.getByRole("button", { name: "목록보기" }).tap();
    await expect(sheet(page)).toBeVisible();
    await page.waitForTimeout(400);
  };
  const top = async () => (await sheet(page).boundingBox())!.y;
  const pull = async (from: number, distance: number, steps: number, wait = 0) => {
    await touch("touchStart", [{ x: 195, y: from }]);
    for (let i = 1; i <= steps; i++) {
      await touch("touchMove", [{ x: 195, y: from + (distance * i) / steps }]);
      await page.waitForTimeout(16);
    }
    if (wait) await page.waitForTimeout(wait);
  };

  await open();
  await expect(sheet(page).getByRole("button", { name: "닫기", exact: true })).toHaveCount(0);
  const start = await top();
  await pull(start + 20, 120, 8, 120);
  expect(Math.abs((await top()) - start - 120)).toBeLessThan(20); // 첫 걸음(15px)은 끌기인지 알아보는 데 쓴다
  await touch("touchEnd", []);
  await expect.poll(top).toBe(start);

  // 목록을 맨 위에서 더 내려도 닫히지 않는다
  await pull(start + 300, 300, 10);
  await touch("touchEnd", []);
  await page.waitForTimeout(400);
  expect(await top()).toBe(start);

  // 짧아도 빠르게 튕기면 닫힌다
  await pull(start + 60, 110, 4);
  await touch("touchEnd", []);
  await expect(sheet(page)).toHaveCount(0);

  // 천천히 멀리 끌어도, 손잡이를 눌러도, 앱바를 눌러도 닫힌다
  await open();
  expect(await top()).toBe(start);
  await pull(start + 20, 420, 14, 120);
  await touch("touchEnd", []);
  await expect(sheet(page)).toHaveCount(0);
  await open();
  await sheet(page).getByRole("button", { name: "목록 닫기" }).tap();
  await expect(sheet(page)).toHaveCount(0);
  await open();
  const shelf = page.url().split("?")[0];
  await page.touchscreen.tap(350, 52);
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByRole("menu")).toHaveCount(0);
  expect(page.url().split("?")[0]).toBe(shelf);

  // 열린 채 펼치면 가운데 창이 되고, 끄던 줄은 제자리로 돌아간다
  await open();
  const grip = (await page.locator("[data-grip]").first().boundingBox())!;
  await touch("touchStart", [{ x: grip.x + 18, y: grip.y + 40 }]);
  await touch("touchMove", [{ x: grip.x + 18, y: grip.y + 160 }]);
  await expect(page.locator("[data-row][data-dragging]")).toHaveCount(1);
  await page.setViewportSize({ width: 890, height: 626 });
  await expect(page.locator("[data-row][data-dragging]")).toHaveCount(0);
  await touch("touchEnd", []);
  await expect(sheet(page).getByRole("button", { name: "닫기", exact: true })).toBeVisible();
  await context.close();
});

for (const [width, height] of [
  [466, 560], // 접은 iPhone Duo 에서 주소창을 뺀 높이
  [626, 890],
  [416, 540], // 접은 갤럭시 Z 폴드8
  [816, 500],
  [280, 653],
  [568, 220],
  [1080, 1920],
] as const) {
  test(`${width}×${height} 에서 긴 글자와 큰 책을 넣어도 겹치거나 넘치지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route("**/api/shelf/*/2025", async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as { books: object[] };
      const title = "띄어쓰기없는아주긴제목".repeat(12);
      const books = body.books.map((book) => ({
        ...book,
        title,
        author: "Longlonglong".repeat(9),
        heightMm: 297,
      }));
      const years = Array.from({ length: 40 }, (_, i) => 2026 - i);
      await route.fulfill({ response, json: { ...body, books, years } });
    });
    await signIn(page, "");
    await page
      .getByRole("group", { name: "연도" })
      .getByRole("button", { name: "2025", exact: true })
      .evaluate((el: HTMLElement) => el.click());
    await expect(page.locator("main h2").first()).toContainText("띄어쓰기없는");
    await page.waitForTimeout(900);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const overlaps = await page.evaluate(() => {
      const parts = [
        ...document.querySelectorAll<HTMLElement>(
          "main h2, main button, main a, [aria-selected=true] [data-face=cover]",
        ),
      ].filter((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
      const name = (el: HTMLElement) => el.ariaLabel ?? el.dataset.face ?? el.tagName;
      const out: string[] = [];
      parts.forEach((a, i) => {
        for (const b of parts.slice(i + 1)) {
          // 떠 있는 버튼과 화살표는 넓은 표지 위에 얹힐 수 있다
          if ((a.dataset.face ?? b.dataset.face) && [a, b].some((el) => /책 꽂기|이전|다음/.test(name(el))))
            continue;
          const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
          const x = Math.min(p.right, q.right) - Math.max(p.left, q.left);
          const y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
          if (x > 1 && y > 1) out.push(`${name(a)} × ${name(b)}`);
        }
      });
      return out;
    });
    expect(overlaps).toEqual([]);
  });
}

test("내보내기는 준비 중이라고 알리고, 문의하기는 메일을 연다", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "내보내기" }).click();
  await expect(page.getByText("내보내기는 준비 중입니다")).toBeVisible();
  await expect(page.getByRole("link", { name: "문의하기" })).toHaveAttribute("href", /^mailto:.+@.+/);
});

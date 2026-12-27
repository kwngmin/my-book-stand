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
/** 입력칸은 누른 순간 초점을 받는다. 다 뒤집혀 누를 수 있을 때까지 기다린다 */
const opened = async (page: Page) => {
  await expect(field(page)).toBeFocused();
  await expect(memo(page).locator("[data-turned]")).toHaveCount(1);
};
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
  await opened(page);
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
  await page.getByRole("button", { name: "목록 열기" }).click();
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
  await expect(page.getByRole("button", { name: /프로필 메뉴/ })).toContainText("익명의 사용자");
  await expect(page.getByRole("button", { name: /프로필 메뉴/ })).not.toContainText(/님|dem2reader/);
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
  const at = { x: 195, y: 450 }; // 올라선 책의 가운데쯤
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
  // 휴대폰에서는 화면을 다 쓴다
  await expect.poll(() => memo(page).boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  expect((await field(page).boundingBox())!.height).toBeGreaterThan(600);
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
  const closing = memo(page).getByRole("button", { name: "닫기" });
  for (const part of [field(page), save(page), closing, memo(page).getByText(/자 남음/)]) {
    const { y, height } = (await part.boundingBox())!;
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y + height).toBeLessThanOrEqual(230);
  }
  await page.setViewportSize({ width: 890, height: 626 });
  await page.waitForTimeout(300);
  await expect(field(page)).toHaveValue("쓰던 글\n".repeat(60));
  await expect(save(page)).toBeInViewport({ ratio: 1 });
  // 넓은 화면에서는 가운데 창
  expect(await memo(page).boundingBox()).toEqual({ x: 189, y: 32, width: 512, height: 562 });
  await context.close();
});

test("바텀시트는 손잡이를 끌어내리거나 눌러서 닫고, 조금 끌면 제자리로 돌아온다", async ({ browser }) => {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  await signIn(page);
  const touch = await touchOn(context, page);
  const open = async () => {
    await page.getByRole("button", { name: "목록 열기" }).tap();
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

test("바텀시트를 끌어내려 닫을 때 옅어진 막이 다시 어두워지지 않는다", async ({ browser }) => {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  await signIn(page);
  const touch = await touchOn(context, page);
  for (const [opener, distance] of [
    ["목록 열기", 300],
    [/연도 고르기$/, 200],
    [/프로필 메뉴$/, 130],
  ] as const) {
    await page.getByRole("button", { name: opener }).tap();
    await page.waitForTimeout(450);
    const y = (await page.locator("[data-sheet-handle]:visible").boundingBox())!.y + 24;
    // 천천히 끌어 놓으면 시트가 막보다 늦게 닫힌다
    await touch("touchStart", [{ x: 195, y }]);
    for (let i = 1; i <= 10; i++) {
      await touch("touchMove", [{ x: 195, y: y + (distance * i) / 10 }]);
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(120);
    await page.evaluate(() => {
      const seen: number[] = [];
      Object.assign(window, { seen });
      const look = () => {
        const overlay = [...document.querySelectorAll<HTMLElement>("[data-slot=dialog-overlay]")].find(
          (el) => el.getClientRects().length > 0,
        );
        if (overlay) seen.push(Number(getComputedStyle(overlay).opacity));
        requestAnimationFrame(look);
      };
      look();
    });
    await touch("touchEnd", []);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
    expect(seen.length).toBeGreaterThan(5);
    expect(seen.every((value, i) => i === 0 || value <= seen[i - 1]! + 0.001)).toBe(true);
    await page.reload();
    await page.waitForTimeout(1000);
  }
  await context.close();
});

test("휴대폰에서는 프로필 메뉴가 바텀시트로 뜨고, 크기가 바뀌면 닫힌다", async ({ browser }) => {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  await page.addInitScript(() => {
    navigator.share = async () => {
      document.title = `공유 ${navigator.userActivation.isActive}`;
    };
  });
  await signIn(page);
  const touch = await touchOn(context, page);
  const profile = page.getByRole("button", { name: "프로필 메뉴" });
  const menu = page.getByRole("dialog", { name: "프로필 메뉴" });
  const open = async () => {
    await profile.tap();
    await expect(menu).toBeVisible();
    await page.waitForTimeout(400);
  };
  await expect(profile).toHaveAttribute("aria-haspopup", "dialog");
  await open();
  await expect(menu.getByRole("listitem")).toHaveText([
    "내 정보",
    "내려받기 준비 중",
    "공유하기",
    "고객센터",
    "문의하기",
    "로그아웃",
  ]);
  for (const entry of await menu.getByRole("listitem").all())
    expect((await entry.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  const box = (await menu.boundingBox())!;
  expect(box.y + box.height).toBe(844);
  expect(box.height).toBeLessThan(400); // 내용만큼만 올라온다

  // 끌어내리거나 바깥을 누르면 닫히고 초점은 버튼으로 돌아간다
  await touch("touchStart", [{ x: 195, y: box.y + 20 }]);
  for (let i = 1; i <= 8; i++) {
    await touch("touchMove", [{ x: 195, y: box.y + 20 + i * 20 }]);
    await page.waitForTimeout(16);
  }
  await touch("touchEnd", []);
  await expect(menu).toHaveCount(0);
  await expect(profile).toBeFocused();
  await open();
  await page.touchscreen.tap(195, 200);
  await expect(menu).toHaveCount(0);

  // 공유는 누른 순간에 부른다
  await open();
  await menu.getByRole("button", { name: "공유하기" }).tap();
  await expect(page).toHaveTitle("공유 true");
  await expect(menu).toHaveCount(0);

  // 잇달아 눌러도 내려가며 지나가는 다른 항목이 눌리지 않고, 시트가 닫힌 뒤 내 정보가 뜬다
  await open();
  const info = (await menu.getByRole("button", { name: "내 정보" }).boundingBox())!;
  for (let i = 0; i < 4; i++) {
    await page.touchscreen.tap(info.x + 50, info.y + 20);
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(500);
  expect(page.url()).toContain("/s/");
  await page.reload();
  await expect(page.getByRole("listbox")).toBeVisible();
  await open();
  await menu.getByRole("button", { name: "내 정보" }).tap();
  const account = page.getByRole("dialog", { name: "내 정보" });
  await expect(account).toBeVisible();
  await expect(menu).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(account).toHaveCount(0);
  await expect(profile).toBeFocused();

  // 돌려도 휴대폰이면 그대로, 펴서 넓어지면 닫히고 메뉴로 뜬다
  await open();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(200);
  await expect(menu).toBeVisible();
  await page.setViewportSize({ width: 890, height: 626 });
  await expect(menu).toHaveCount(0);
  await expect(profile).toBeFocused();
  await profile.tap();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(menu).toHaveCount(0);

  // 순위로 가서 시트를 연 채 뒤로 가도 남지 않는다
  await open();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await page.getByRole("link", { name: /어워드/ }).tap();
  await page.waitForURL(/\/rank/);
  await page.waitForTimeout(400);
  await open();
  await page.goBack();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("heading", { name: "어워드" })).toBeVisible();
  await expect(menu).toHaveCount(0);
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
    await page.getByRole("button", { name: /연도 고르기$/ }).click();
    await page
      .getByRole("menuitemradio", { name: /^2025년/ })
      .or(page.getByRole("dialog").getByRole("button", { name: /^2025년/ }))
      .click();
    await expect(page.locator("[role=listbox] ~ div h2")).toContainText("띄어쓰기없는");
    await page.waitForTimeout(900);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const overlaps = await page.evaluate(() => {
      const parts = [
        ...document.querySelectorAll<HTMLElement>(
          "main h2, main button, main a, [aria-selected=true] [data-face=cover]",
        ),
      ].filter((el) => {
        if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
        return true;
      });
      const name = (el: HTMLElement) => el.ariaLabel ?? el.dataset.face ?? el.tagName;
      const out: string[] = [];
      parts.forEach((a, i) => {
        for (const b of parts.slice(i + 1)) {
          // 떠 있는 버튼과 화살표는 넓은 표지 위에 얹힐 수 있다
          if ((a.dataset.face ?? b.dataset.face) && [a, b].some((el) => /책 추가|이전|다음/.test(name(el))))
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

test("내려받기는 준비 중이라고 알린다", async ({ page }) => {
  await signIn(page);
  await expect(page.locator("main").getByRole("button", { name: /내보내기|내려받기|공유하기/ })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await page.getByRole("menuitem", { name: "내려받기 준비 중" }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.getByText("내려받기는 준비 중입니다")).toBeVisible();
  await expect(page.getByRole("contentinfo")).not.toContainText("문의하기");
});

test("목록 시트의 위 끝은 앱바의 아래 끝에 꼭 맞닿는다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  const header = page.locator("header").filter({ visible: true });
  const bottom = async () => {
    const { y, height } = (await header.boundingBox())!;
    return y + height;
  };
  // 소수점 높이의 앱바, 주소창이 보였다 사라지는 높이, 가로로 든 화면, 페이지가 밀리는 아주 낮은 화면
  for (const [width, height, bar, scroll] of [
    [390, 844, "", 0],
    [390, 664, "", 0],
    [390, 844, "55.4px", 0],
    [844, 390, "", 0],
    [568, 220, "", 30],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate((value) => document.documentElement.style.setProperty("--app-bar", value), bar);
    await page.evaluate((y) => window.scrollTo(0, y), scroll);
    await page.waitForTimeout(100);
    await page.getByRole("button", { name: "목록 열기" }).evaluate((el: HTMLElement) => el.click());
    await page.waitForTimeout(450);
    expect((await sheet(page).boundingBox())!.y).toBeCloseTo(Math.max(0, await bottom()), 1);
    if (height === 664) {
      // 연 채로 주소창이 사라진다
      await page.setViewportSize({ width, height: 844 });
      await page.waitForTimeout(100);
      expect((await sheet(page).boundingBox())!.y).toBeCloseTo(await bottom(), 1);
    }
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toHaveCount(0);
  }
  // 연도 시트도 끝까지 커지면 같다
  await page.evaluate(() => document.documentElement.style.setProperty("--app-bar", ""));
  await page.setViewportSize({ width: 390, height: 664 });
  await page.addStyleTag({ content: "[role=dialog] [data-year-list] { max-height: none !important }" });
  await page.getByRole("button", { name: /연도 고르기$/ }).click();
  await page.waitForTimeout(450);
  const years = (await page.getByRole("dialog", { name: "연도" }).boundingBox())!;
  expect(years.y).toBeCloseTo(await bottom(), 1);
  expect(years.y + years.height).toBeCloseTo(664, 1);
});

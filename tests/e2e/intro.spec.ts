import { expect, test } from "@playwright/test";

const start = "로그인하고 시작하기";

for (const [width, height, touch] of [
  [390, 844, true],
  [390, 664, true],
  [320, 568, true],
  [844, 390, true],
  [1440, 900, false],
] as const) {
  test(`소개 화면 ${width}×${height}: 책장을 밀어 볼 수 있고 시작 버튼이 첫 화면에 있다`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
    });
    const page = await context.newPage();
    const asked: string[] = [];
    page.on("request", (request) => asked.push(request.url()));
    await page.goto("/");
    const button = page.getByRole("link", { name: start }).first();
    const chosen = page.locator("[role=option][aria-selected=true]");
    // 네 권 앞에서 밀려 와 이 책이 펼쳐진다
    await expect(chosen).toHaveAttribute("aria-posinset", "16");
    const box = (await button.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    // 낮은 화면에서도 무슨 서비스인지 첫 화면에서 알 수 있다
    const lead = (await page.getByText("읽은 책을 연도별로 기록하는 나의 독서기록부").boundingBox())!;
    expect(lead.y + lead.height).toBeLessThanOrEqual(height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.locator("main").getByRole("link", { name: /예스24|알라딘/ })).toHaveCount(0);
    await page.waitForTimeout(700);

    const shelf = (await page.getByRole("listbox").boundingBox())!;
    const y = shelf.y + shelf.height * 0.6;
    const x = shelf.x + shelf.width * 0.7;
    const cdp = await context.newCDPSession(page);
    const send = (type: string, at: number) =>
      touch
        ? cdp.send("Input.dispatchTouchEvent", {
            type: { down: "touchStart", move: "touchMove", up: "touchEnd" }[type] as "touchStart",
            touchPoints: type === "up" ? [] : [{ x: at, y }],
          })
        : type === "move"
          ? page.mouse.move(at, y)
          : type === "down"
            ? page.mouse.move(at, y).then(() => page.mouse.down())
            : page.mouse.up();
    await send("down", x);
    for (let i = 1; i <= 10; i++) await send("move", x - i * 16);
    await send("up", x - 160);
    await expect.poll(async () => Number(await chosen.getAttribute("aria-posinset"))).toBeGreaterThan(16);
    await page.waitForTimeout(700);
    // 책장 위에서 세로로 밀면 책은 그대로이고 페이지가 내려간다
    const before = await chosen.getAttribute("aria-posinset");
    if (touch)
      await cdp.send("Input.synthesizeScrollGesture", { x, y, yDistance: -200, gestureSourceType: "touch" });
    else await page.mouse.wheel(0, 500);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(120);
    expect(await chosen.getAttribute("aria-posinset")).toBe(before);
    // 책 정보도 이미지도 밖에서 받지 않는다
    expect(asked.filter((url) => /demo-image|yes24|\/api\//.test(url))).toEqual([]);
    await expect(page.getByText("독서기록부와 서재는 나만 볼 수 있습니다")).toBeAttached();
    await button.click();
    await expect(page).toHaveURL(/\/login$/);
    await context.close();
  });
}

test("소개 화면의 책장에서도 내 책장처럼 별점을 고치고, 주지 않은 별은 흐리게 남는다", async ({ page }) => {
  await page.goto("/");
  const stars = page.getByRole("group", { name: "달을 접는 순서 별점" }).getByRole("button");
  await expect(stars).toHaveCount(5);
  /** 첫 별과 색이 다른 별의 자리 */
  const dim = () =>
    stars.evaluateAll((els) => {
      const colors = els.map((el) => getComputedStyle(el.querySelector("svg")!).color);
      return colors.flatMap((color, i) => (color === colors[0] ? [] : [i]));
    });
  expect(await dim()).toEqual([]);
  const sent: string[] = [];
  page.on("request", (request) => request.method() !== "GET" && sent.push(request.url()));
  await stars.nth(2).click();
  await expect(stars.nth(2)).toHaveAttribute("aria-pressed", "true");
  expect(await dim()).toEqual([3, 4]);
  // 옆의 책을 보고 와도 그대로고, 서버에는 보내지 않는다
  await page.getByRole("button", { name: "다음 책" }).click();
  await expect(page.getByRole("group", { name: "서랍 속의 등대 별점" }).getByRole("button")).toHaveCount(5);
  await expect(stars).toHaveCount(0);
  await page.getByRole("button", { name: "이전 책" }).click();
  await expect(stars.nth(2)).toHaveAttribute("aria-pressed", "true");
  expect(sent).toEqual([]);
});

test("소개 화면의 표지는 다 보이면 한 번 펼쳐지고, 자판으로 여닫으면 초점이 따라간다", async ({ page }) => {
  await page.goto("/");
  const cover = page.getByRole("button", { name: /메모 열기$/ });
  const close = page.getByRole("button", { name: "메모 닫기" });
  const memo = page.getByText("새벽 네 시 장을 읽다가");
  await cover.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await expect(memo).toHaveCSS("opacity", "1");
  await close.focus();
  await page.keyboard.press("Enter");
  await expect(cover).toBeFocused();
  await expect(memo).toHaveCSS("opacity", "0");
  await page.keyboard.press("Enter");
  await expect(close).toBeFocused();
  await expect(memo).toHaveCSS("opacity", "1");
});

test("소개 화면은 동작을 줄이면 저절로 펼치지 않고, 스크립트가 늦어도 책장과 글이 보인다", async ({
  browser,
}) => {
  const still = await browser.newPage({ reducedMotion: "reduce" });
  await still.goto("/");
  await expect(still.locator("[role=option][aria-selected=true]")).toHaveAttribute("aria-posinset", "16");
  const cover = still.getByRole("button", { name: /메모 열기$/ });
  await cover.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await still.waitForTimeout(1200);
  await expect(cover).not.toHaveAttribute("inert");
  await cover.click();
  await expect(still.getByText("새벽 네 시 장을 읽다가")).toHaveCSS("opacity", "1");
  await still.close();

  // 서버가 보낸 화면만 있고 스크립트는 아직 오지 않았다
  const bare = await browser.newPage();
  await bare.route(/\/_next\/.+\.js/, () => {});
  await bare.goto("/", { waitUntil: "commit" });
  await expect(bare.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(bare.getByRole("heading", { level: 2 })).toHaveCount(4);
  await expect(bare.locator("main").getByText("말줄임표 백과").first()).toBeInViewport();
  await expect(bare.getByRole("link", { name: start }).first()).toBeInViewport();
  await bare.close();
});

test("동작을 줄인 소개 화면에서 메모를 닫으면 표지가 다시 보이고, 도중에 되돌리거나 설정이 바뀌어도 그렇다", async ({
  browser,
}) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await page.goto("/");
  const cover = page.getByRole("button", { name: /메모 열기$/ });
  const close = page.getByRole("button", { name: "메모 닫기" });
  const memo = page.getByText("새벽 네 시 장을 읽다가");
  /** 감싼 상자까지 셈한 진하기. 감췄으면 0 */
  const seen = (target: typeof cover) =>
    target.evaluate((element) => {
      if (getComputedStyle(element).visibility === "hidden") return 0;
      let opacity = 1;
      for (let el: Element | null = element; el; el = el.parentElement)
        opacity *= Number(getComputedStyle(el).opacity);
      return opacity;
    });
  const closed = async () => {
    await expect.poll(() => seen(memo)).toBe(0);
    await expect.poll(() => seen(cover.locator("span").first())).toBe(1);
  };
  const opened = () => expect.poll(() => seen(memo)).toBe(1);

  for (let i = 0; i < 2; i++) {
    await cover.click();
    await opened();
    await close.click();
    await closed();
  }
  // 나타나는 도중에 닫고, 사라지는 도중에 다시 연다
  const turn = (name: string) =>
    page.evaluate((label) => {
      const button = [...document.querySelectorAll("button")].find((el) => el.ariaLabel?.endsWith(label));
      button!.click();
      return new Promise((resolve) => setTimeout(resolve, 50));
    }, name);
  for (const name of ["메모 열기", "메모 닫기", "메모 열기"]) await turn(name);
  await opened();
  for (const name of ["메모 닫기", "메모 열기", "메모 닫기"]) await turn(name);
  await closed();

  // 닫힌 채로, 또 열린 채로 설정이 바뀐다
  for (const [opening, closing] of [
    ["no-preference", "reduce"],
    ["reduce", "no-preference"],
  ] as const) {
    await page.emulateMedia({ reducedMotion: opening });
    await cover.click();
    await opened();
    await page.emulateMedia({ reducedMotion: closing });
    await close.click();
    await closed();
  }
  await page.close();
});

test("소개 화면의 언어 버튼은 로그인 화면과 같은 자리에 있고, 제목과 설명이 고른 언어로 온다", async ({
  page,
  request,
}) => {
  const place = () => page.getByRole("button", { name: "언어 고르기" }).boundingBox();
  await page.goto("/login");
  const login = await place();
  await page.goto("/");
  expect(await place()).toEqual(login);
  const titles = new Set<string>();
  for (const lang of ["ko", "en", "ja", "zh-Hans", "zh-Hant"]) {
    const html = await (await request.get("/", { headers: { Cookie: `lang=${lang}` } })).text();
    const head = html.slice(0, html.indexOf("</head>"));
    titles.add(
      /<title>(.+?)<\/title>/.exec(head)![1]! + /name="description" content="(.+?)"/.exec(head)![1]!,
    );
  }
  expect(titles.size).toBe(5);
});

test("로그인한 사람은 소개 화면을 보지 않고 내 책장으로 간다", async ({ page, request }) => {
  const headline = /<h1[^>]*>(<[^>]+>)*당신의 인생\u00a0책은 몇\u00a0권인가요/;
  expect(await (await request.get("/")).text()).toMatch(headline);
  const html = await (await request.get("/", { headers: { Cookie: "mbs-demo-user=demo-reader-17" } })).text();
  expect(html).not.toMatch(headline);
  await page
    .context()
    .addCookies([{ name: "mbs-demo-user", value: "demo-reader-17", url: "http://127.0.0.1:3113" }]);
  const raw = await page.request.get("/", { maxRedirects: 0 });
  expect(await raw.text()).not.toContain(start + "</a>");
  await page.addInitScript((words) => {
    new MutationObserver(() => {
      if (document.body?.innerText.includes(words)) sessionStorage.setItem("glimpsed", "1");
    }).observe(document, { childList: true, subtree: true });
  }, start);
  await page.goto("/");
  await expect(page.getByRole("option").first()).toBeVisible();
  await expect(page).toHaveURL(/\/s\//);
  expect(await page.evaluate(() => sessionStorage.getItem("glimpsed"))).toBeNull();
});

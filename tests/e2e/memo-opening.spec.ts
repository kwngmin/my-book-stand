import { expect, test, type Page } from "@playwright/test";

// 펼친 책의 표지가 뒤집혀 메모 창이 되는 움직임. 저장하지 않으므로 책장 기록은 바뀌지 않는다.
const cover = (page: Page) => page.locator("[role=option][aria-selected=true] [data-face=cover]");
const memo = (page: Page) => page.getByRole("dialog", { name: "메모" });
const field = (page: Page) => memo(page).getByRole("textbox");
const leaf = "[data-leaf]";
/** 입력칸은 누른 순간 초점을 받는다. 다 뒤집혀 누를 수 있을 때까지 기다린다 */
const opened = async (page: Page) => {
  await expect(field(page)).toBeFocused();
  await expect(memo(page).locator("[data-turned]")).toHaveCount(1);
};

async function signIn(page: Page, query = "") {
  await page.goto("/login");
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  if (query) await page.goto(new URL(page.url()).pathname + query);
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.waitForTimeout(1200);
}

/** 프레임마다 뒤집히는 표지의 자리를 적는다 */
const watch = (page: Page) =>
  page.evaluate((selector) => {
    const seen: { t: number; x: number; y: number; width: number; height: number; view: number }[] = [];
    Object.assign(window, { seen });
    const look = (t: number) => {
      const box = document.querySelector(selector)?.getBoundingClientRect();
      if (box) seen.push({ t, x: box.x, y: box.y, width: box.width, height: box.height, view: innerHeight });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, leaf);
const watched = (page: Page) =>
  page.evaluate(
    () =>
      (
        window as unknown as {
          seen: { t: number; x: number; y: number; width: number; height: number; view: number }[];
        }
      ).seen,
  );

for (const [width, height] of [
  [390, 844],
  [1440, 900],
  [844, 390],
] as const) {
  test(`${width}×${height} 에서 표지는 놓인 자리에서 뒤집혀 창이 되고, 닫기 · Esc · 뒤로 가기로 제자리에 돌아온다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await signIn(page);
    // 휴대폰은 전체 화면, 넓은 화면은 모서리가 둥근 가운데 창
    const frame = width === 1440 ? { x: 464, y: 90, width: 512, height: 720 } : { x: 0, y: 0, width, height };
    const url = page.url();
    const place = (await cover(page).boundingBox())!;
    const requested: string[] = [];
    page.on("request", (r) => r.resourceType() === "image" && requested.push(r.url()));
    for (const close of [
      () => memo(page).getByRole("button", { name: "닫기" }).click(),
      () => page.keyboard.press("Escape"),
      () => page.goBack(),
    ]) {
      await watch(page);
      await cover(page).click({ position: { x: 20, y: 20 } });
      await opened(page);
      expect(await memo(page).boundingBox()).toEqual(frame);
      // 떼어 낸 표지는 책장에 남아 있지 않다
      await expect(cover(page)).toBeHidden();
      await close();
      await expect(memo(page)).toHaveCount(0);
      await expect(page.getByRole("listbox")).toBeFocused();
      const seen = await watched(page);
      for (const edge of [seen[0]!, seen.at(-1)!])
        for (const side of ["x", "y", "width", "height"] as const)
          expect(Math.abs(edge[side] - place[side]), side).toBeLessThan(6);
      expect(page.url()).toBe(url);
    }
    expect(await cover(page).boundingBox()).toEqual(place);
    // 표지를 새로 내려받지 않는다
    expect(requested.filter((src) => src.includes("/cover/"))).toEqual([]);
  });
}

test("여닫기를 연타해도 지금 자리에서 되돌아가고, 도는 동안 책장은 움직이지 않는다", async ({ page }) => {
  await signIn(page);
  await page.getByRole("listbox").focus();
  await watch(page);
  await page.keyboard.press("Enter");
  for (const [wait, key] of [
    [260, "Escape"],
    [160, "Enter"],
    [240, "Escape"],
    [40, "ArrowRight"],
    [60, "Enter"],
    [90, "Escape"],
    [120, "Enter"],
  ] as const) {
    await page.waitForTimeout(wait);
    await page.keyboard.press(key);
  }
  await opened(page);
  const seen = await watched(page);
  seen.forEach((now, i) => {
    const before = seen[i - 1];
    // 한 프레임에 화면 폭의 1/4 넘게 뛰지 않는다(늦은 프레임은 그만큼 봐준다)
    if (before)
      expect(Math.abs(now.width - before.width)).toBeLessThan(320 * Math.max(1, (now.t - before.t) / 17));
  });
  await page.keyboard.press("Escape");
  await expect(memo(page)).toHaveCount(0);
  await expect(page.locator("[role=option][aria-selected=true]")).toHaveAttribute("aria-posinset", "1");
  // 얹어 둔 기록이 남지 않아, 뒤로 가면 곧장 앞 화면이다
  await page.waitForTimeout(200);
  await page.goBack();
  await expect(page).toHaveURL(/\/login/);
});

test("닫히는 중에 책을 다시 누르면 도로 열리고, 닫기를 두 번 눌러도 다시 열리지 않는다", async ({ page }) => {
  await signIn(page);
  const box = (await cover(page).boundingBox())!;
  const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.mouse.click(...at);
  await opened(page);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  await page.mouse.click(...at);
  await opened(page);
  await memo(page).getByRole("button", { name: "닫기" }).dblclick();
  await expect(memo(page)).toHaveCount(0);
});

test("쓰던 글이 있으면 뒤로 가기도 한 번 묻고, 글과 화면이 그대로 남는다", async ({ page }) => {
  await signIn(page, "?year=2025");
  const url = page.url();
  await cover(page).click();
  await field(page).fill("쓰던 글");
  const asking = page.getByRole("alertdialog");
  await page.goBack();
  await expect(asking).toBeVisible();
  await asking.getByRole("button", { name: "계속 쓰기" }).click();
  await expect(field(page)).toHaveValue("쓰던 글");
  await page.goBack();
  await expect(asking).toBeVisible();
  await asking.getByRole("button", { name: "저장하지 않고 닫기" }).click();
  await expect(memo(page)).toHaveCount(0);
  await expect(page).toHaveURL(url);
  await page.getByRole("listbox").focus();
  await page.keyboard.press("Enter");
  await expect(field(page)).toHaveValue("");
});

test("도는 중에 창 크기가 바뀌어도 창이 제자리에 서고, 새 자리로 돌아온다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await cover(page).click();
  await page.waitForTimeout(150);
  await page.setViewportSize({ width: 844, height: 390 });
  await opened(page);
  expect(await memo(page).boundingBox()).toEqual({ x: 0, y: 0, width: 844, height: 390 });
  await page.waitForTimeout(500);
  await watch(page);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(100);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(memo(page)).toHaveCount(0);
  await page.waitForTimeout(500);
  const [last, place] = [(await watched(page)).at(-1)!, (await cover(page).boundingBox())!];
  expect(Math.abs(last.x - place.x)).toBeLessThan(6);
  expect(Math.abs(last.width - place.width)).toBeLessThan(6);
});

test("표지가 없는 책도 열리고, 동작 줄이기에서는 넘기지 않고 짧게 바뀐다", async ({ page }) => {
  await page.route(/\/cover\//, (route) => route.abort());
  await signIn(page);
  const title = await cover(page).textContent();
  expect(title).not.toBe("");
  await cover(page).click();
  await expect(memo(page).locator("[data-leaf]")).toContainText(title!);
  await opened(page);
  await page.keyboard.press("Escape");
  await expect(memo(page)).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await watch(page);
  await cover(page).click();
  await opened(page);
  await page.keyboard.press("Escape");
  await expect(memo(page)).toHaveCount(0);
  expect((await watched(page)).every((box) => box.width === 0)).toBe(true);
  await expect(cover(page)).toBeVisible();
});

test("넓은 화면에서 창 바깥을 누르면 닫히고, 쓰던 글이 있으면 묻는다", async ({ page }) => {
  await signIn(page);
  await cover(page).click();
  await opened(page);
  await page.mouse.click(20, 400);
  await expect(memo(page)).toHaveCount(0);
  await cover(page).click();
  await opened(page);
  await field(page).fill("쓰던 글");
  await page.mouse.click(20, 400);
  await page.getByRole("alertdialog").getByRole("button", { name: "계속 쓰기" }).click();
  await expect(field(page)).toHaveValue("쓰던 글");
});

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

test("누른 그 순간 입력칸이 초점을 받고, 뒤집히는 동안에도 글을 칠 수 있다. 내용은 차례로 나타난다", async ({
  browser,
}) => {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  await signIn(page);
  // 누른 일을 처리하는 동안(다음 할 일이 시작되기 전)이어야 iOS 가 자판을 올린다
  await page.evaluate(() => {
    const log: string[] = [];
    Object.assign(window, { log });
    window.addEventListener(
      "click",
      () => {
        const next = new MessageChannel();
        next.port1.onmessage = () => log.push(document.activeElement?.tagName ?? "");
        next.port2.postMessage(null);
      },
      { capture: true, once: true },
    );
    const seen: number[][] = [];
    Object.assign(window, { steps: seen });
    const look = () => {
      const steps = [1, 2, 3].map((n) => document.querySelector(`[data-step="${n}"]`));
      if (steps.every((el) => el !== null))
        seen.push(steps.map((el) => Number(getComputedStyle(el!).opacity)));
      requestAnimationFrame(look);
    };
    look();
  });
  const box = (await cover(page).boundingBox())!;
  const at = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.touchscreen.tap(...at);
  await page.waitForTimeout(60);
  await page.keyboard.type("뒤집히는 중");
  await page.touchscreen.tap(...at); // 또 눌러도 자판을 잃지 않는다
  await expect(field(page)).toBeFocused();
  await expect(memo(page).locator("[data-turned]")).toHaveCount(0);
  await opened(page);
  await expect(field(page)).toHaveValue("뒤집히는 중");
  await page.waitForTimeout(500);
  const { log, steps } = await page.evaluate(() => {
    const { log, steps } = window as unknown as { log: string[]; steps: number[][] };
    return { log, steps };
  });
  expect(log).toEqual(["TEXTAREA"]);
  // 앞의 것이 늘 먼저, 서로 겹치며 나타난다
  expect(steps.every(([a, b, c]) => a! >= b! && b! >= c!)).toBe(true);
  expect(steps.some(([a, b]) => a! - b! > 0.2)).toBe(true);
  expect(steps.some(([, b, c]) => b! - c! > 0.2)).toBe(true);
  expect(steps.at(-1)).toEqual([1, 1, 1]);
  // 외곽선이 없다
  expect(await field(page).evaluate((el) => getComputedStyle(el).borderWidth)).toBe("0px");
  expect(await field(page).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("none");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await context.close();
});

test("Enter 를 누르고 있어도 줄바꿈이 들어가지 않는다", async ({ page }) => {
  await signIn(page);
  await page.getByRole("listbox").focus();
  await page.keyboard.down("Enter");
  await expect(field(page)).toBeFocused();
  for (let i = 0; i < 5; i++) await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(field(page)).toHaveValue("");
  await page.keyboard.press("Enter");
  await expect(field(page)).toHaveValue("\n");
});

test("뒤집히는 중에 자판이 올라와 화면이 낮아져도 튀거나 느려지지 않고, 페이지가 밀리지 않는다", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  for (const wait of [60, 160, 260]) {
    await watch(page);
    await cover(page).click();
    await page.waitForTimeout(wait);
    await page.setViewportSize({ width: 390, height: 500 });
    await opened(page);
    expect(await memo(page).boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 500 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    // 닫는 도중 자판이 내려가 화면이 도로 높아진다
    await page.keyboard.press("Escape");
    await page.waitForTimeout(wait);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(memo(page)).toHaveCount(0);
    const seen = await watched(page);
    seen.forEach((now, i) => {
      const before = seen[i - 1];
      if (!before) return;
      const frames = Math.max(1, (now.t - before.t) / 17);
      for (const side of ["x", "y", "width", "height"] as const)
        expect(Math.abs(now[side] - before[side]), side).toBeLessThan(110 * frames);
    });
    await page.waitForTimeout(700);
    // 느린 컴퓨터에서는 다 닫힌 뒤에야 화면이 바뀐다. 그때는 돌아갈 자리를 견줄 수 없다
    if (seen.at(-1)!.view !== 844) continue;
    const [last, place] = [seen.at(-1)!, (await cover(page).boundingBox())!];
    for (const side of ["x", "y", "width", "height"] as const)
      expect(Math.abs(last[side] - place[side]), side).toBeLessThan(8);
  }
});

test("Safari 처럼 베낀 그림을 다시 받아야 해도, 뒤집히는 표지에는 처음부터 그림이 있다", async ({ page }) => {
  await page.route(/\/XL$/, (route) => route.abort());
  await signIn(page);
  await page.evaluate(() => {
    // 화면에 붙어 있지 않은 그림은 아직 오지 않은 것으로 친다
    const complete = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "complete")!.get!;
    Object.defineProperty(HTMLImageElement.prototype, "complete", {
      get(this: HTMLImageElement) {
        return this.isConnected && (complete.call(this) as boolean);
      },
    });
  });
  await cover(page).click();
  const drawn = await memo(page)
    .locator(`${leaf} canvas`)
    .evaluate((canvas: HTMLCanvasElement) => {
      const { width, height } = canvas;
      const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height);
      return { height, filled: data.every((value, i) => i % 4 !== 3 || value === 255) };
    });
  expect(drawn).toEqual({ height: 400, filled: true });
  await expect(memo(page).locator(`${leaf} img`)).toHaveCount(0);
});

test("메모가 여닫히는 동안에는 늦게 온 큰 그림을 책장에 끼우지 않고, 다 닫힌 뒤에 끼운다", async ({
  browser,
}) => {
  const context = await browser.newContext({ ...PHONE, deviceScaleFactor: 3 });
  const page = await context.newPage();
  // 큰 그림은 표지가 뒤집히기 시작한 뒤에 온다
  let release = () => {};
  const turning = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/XL$/, async (route) => {
    await turning;
    await route.continue();
  });
  await signIn(page);
  await page.evaluate(() => {
    const added = { during: 0, after: 0 };
    Object.assign(window, { added });
    new MutationObserver((records) => {
      const open = document.querySelector("[data-leaf]") !== null;
      for (const { target, addedNodes } of records)
        for (const node of addedNodes)
          if (node instanceof HTMLImageElement && (target as Element).closest("[role=option]"))
            added[open ? "during" : "after"]++;
    }).observe(document, { childList: true, subtree: true });
  });
  const added = () =>
    page.evaluate(() => (window as unknown as { added: { during: number; after: number } }).added);
  await cover(page).tap();
  release();
  await opened(page);
  await page.waitForTimeout(600);
  await memo(page).getByRole("button", { name: "닫기" }).tap();
  await expect(memo(page)).toHaveCount(0);
  expect((await added()).during).toBe(0);
  await expect.poll(async () => (await added()).after).toBeGreaterThan(1);
  expect((await added()).during).toBe(0);
  await context.close();
});

test("휴대폰에서 메모는 짧아도 끌기를 받아 페이지가 밀리지 않고, 뒤집히는 동안에도 그렇다", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await signIn(page);
  /** 메모는 1px 은 구르고, 뒤집히는 동안 눌리는 창은 세로로 끄는 것을 브라우저에 맡기지 않는다 */
  const holds = () =>
    memo(page).evaluate((el) => {
      const sheet = el.querySelector("textarea")!.parentElement!;
      return [
        sheet.scrollHeight - sheet.clientHeight,
        getComputedStyle(sheet).overscrollBehaviorY,
        getComputedStyle(el).touchAction,
      ];
    });
  await cover(page).tap();
  await expect(field(page)).toBeFocused();
  expect(await holds()).toEqual([1, "none", "pan-x pinch-zoom"]);
  await opened(page);
  expect(await holds()).toEqual([1, "none", "pan-x pinch-zoom"]);
  await context.close();
});

/** 눈에 보이는 메모 창. 자판을 피해 옮기는 것은 dialog 가 아니라 그 안의 바탕과 메모다 */
const windowOf = (page: Page) => memo(page).locator("[data-turned]");
/** 태블릿의 자판. 화면은 그대로이고 보이는 높이만 준다. 0 이면 내려간다 */
const keyboard = (page: Page, height: number) =>
  page.evaluate((height) => {
    const view = window.visualViewport!;
    Object.defineProperty(view, "height", { value: innerHeight - height, configurable: true });
    view.dispatchEvent(new Event("resize"));
  }, height);

for (const [width, height, tall, usual, size, lifted, fits] of [
  [1024, 768, 400, 32, 704, 0, false],
  [1180, 820, 400, 50, 720, 0, false],
  [768, 1024, 320, 152, 720, 0, true],
  [820, 1180, 320, 230, 720, 140, true],
] as const)
  test(`${width}×${height} 의 메모는 자판(${tall}px)이 떠 있는 동안만 크기 그대로 한 번에 올라가고, 언제 올라오고 닫아도 이어진다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await signIn(page);
    const place = (await cover(page).boundingBox())!;
    const [x, wide] = [(width - 512) / 2, 512];
    const at = async () => (await windowOf(page).boundingBox())!;
    const seatAt = (y: number) => ({ x, y, width: wide, height: size });
    // 자판이 없으면 정가운데다
    await cover(page).click();
    await opened(page);
    expect(await at()).toEqual(seatAt(usual));
    // 여러 번에 나눠 올라와도 한 번만, 크기는 그대로 위로만 간다
    await windowOf(page).evaluate((el) => {
      const seen: number[][] = [];
      Object.assign(window, { places: seen });
      const look = () => {
        const { y, height } = el.getBoundingClientRect();
        seen.push([y, height, el.getAnimations().length]);
        if (el.isConnected) requestAnimationFrame(look);
      };
      look();
    });
    for (const part of [0.3, 0.6, 1]) {
      await keyboard(page, Math.round(tall * part));
      await page.waitForTimeout(30);
    }
    await expect.poll(at).toEqual(seatAt(lifted));
    const places = await page.evaluate(() => (window as unknown as { places: number[][] }).places);
    expect(places.every(([, height]) => Math.abs(height! - size) < 0.01)).toBe(true);
    places.forEach(([y], i) => i && expect(y).toBeLessThanOrEqual(places[i - 1]![0]! + 0.01));
    expect(places.filter(([, , moving], i) => moving && !places[i - 1]?.[2])).toHaveLength(1);
    // 글 쓰는 줄은 언제나, 저장은 창이 들어갈 만하면 자판 위에 있다. 모자라면 자판이 덮는다
    const [first, button] = [
      (await field(page).boundingBox())!,
      (await memo(page).getByRole("button", { name: "저장" }).boundingBox())!,
    ];
    expect(first.y + 40).toBeLessThan(height - tall);
    expect(button.y + button.height <= height - tall).toBe(fits);
    await keyboard(page, 0);
    await expect.poll(at).toEqual(seatAt(usual));
    await page.keyboard.press("Escape");
    await expect(memo(page)).toHaveCount(0);

    // 뒤집히는 도중에 올라오고(내용이 보이기 전과 뒤), 뜬 채로 닫는다
    for (const wait of [150, 500]) {
      await watch(page);
      await cover(page).click();
      await page.waitForTimeout(wait);
      await keyboard(page, tall);
      await opened(page);
      await expect.poll(at).toEqual(seatAt(lifted));
      await page.keyboard.press("Escape");
      await page.waitForTimeout(60);
      await keyboard(page, 0);
      await expect(memo(page)).toHaveCount(0);
      const seen = await watched(page);
      const last = seen.at(-1)!;
      for (const side of ["x", "y", "width", "height"] as const)
        expect(Math.abs(last[side] - place[side]), side).toBeLessThan(6);
      expect(await cover(page).boundingBox()).toEqual(place);
    }
  });

test("자판 위로 미끄러지는 도중에 닫고, 닫히는 도중에 다시 열어도 제자리에 선다", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await signIn(page);
  await cover(page).click();
  await opened(page);
  await keyboard(page, 400);
  await page.waitForTimeout(230);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(120);
  await page.keyboard.press("Enter");
  await opened(page);
  await expect.poll(() => windowOf(page).boundingBox()).toEqual({ x: 256, y: 0, width: 512, height: 704 });
  const leafAt = () => page.locator("[data-leaf]").evaluate((el) => getComputedStyle(el).visibility);
  expect(await leafAt()).toBe("hidden");
  await keyboard(page, 0);
  await expect.poll(() => windowOf(page).boundingBox()).toEqual({ x: 256, y: 32, width: 512, height: 704 });
});

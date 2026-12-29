import { expect, test, type Page } from "@playwright/test";

// 가운데에 펼친 책을 누르면 작아진 채 머물고, 떼면 그 크기에서 이어서 돌아오며 메모로 뒤집힌다.
const PRESSED = 0.96;
const cover = (page: Page) => page.locator("[role=option][aria-selected=true] [data-face=cover]");
const memo = (page: Page) => page.getByRole("dialog", { name: "메모" });
const boxOf = async (page: Page) => (await cover(page).boundingBox())!;
const middle = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }) =>
  [x + width / 2, y + height / 2] as const;

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.waitForTimeout(1200);
}

/** 원래 크기에 대한 지금 크기 */
const expectScale = (page: Page, width: number, scale: number) =>
  expect.poll(async () => (await boxOf(page)).width / width).toBeCloseTo(scale, 3);
/** 작아진 것이 풀리고 메모는 열리지 않았다 */
async function expectLetGo(page: Page, width: number) {
  await expectScale(page, width, 1);
  await page.waitForTimeout(300);
  await expect(memo(page)).toHaveCount(0);
}

/** 프레임마다 화면에 그려진 표지의 폭을 적는다. 떼어 낸 뒤에는 뒤집히는 표지다 */
const watch = (page: Page) =>
  page.evaluate(() => {
    const widths: { t: number; width: number; lifted: boolean }[] = [];
    Object.assign(window, { widths });
    // 그 프레임의 requestAnimationFrame 이 모두 끝나 그려진 뒤에 읽는다
    const drawn = new MessageChannel();
    let t = 0;
    drawn.port1.onmessage = () => {
      const leaf = document.querySelector<HTMLElement>("[data-leaf]");
      const lifted = leaf !== null && leaf.style.visibility !== "hidden" && leaf.style.width !== "";
      const shown = lifted
        ? leaf.firstElementChild!.firstElementChild!
        : document.querySelector("[role=option][aria-selected=true] [data-face=cover]")!;
      widths.push({ t, width: shown.getBoundingClientRect().width, lifted });
    };
    const look = (now: number) => {
      t = now;
      drawn.port2.postMessage(null);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
const watched = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { widths: { t: number; width: number; lifted: boolean }[] }).widths,
  );

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
/** 손가락. 좌표를 여럿 주면 여러 손가락이다 */
async function fingers(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  return (type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", ...points: (readonly number[])[]) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map(([x, y], id) => ({ x: x!, y: y!, id })),
    });
}

for (const [width, height] of [
  [390, 844],
  [1440, 900],
] as const) {
  test(`${width}×${height} 에서 누르고 있으면 가운데로 작아진 채 머물고, 떼면 그 크기에서 이어져 메모가 열린다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await signIn(page);
    const box = await boxOf(page);
    const at = middle(box);
    await page.mouse.move(...at);
    await page.mouse.down();
    await expectScale(page, box.width, PRESSED);
    await page.waitForTimeout(700);
    const small = await boxOf(page);
    expect(small.width / box.width).toBeCloseTo(PRESSED, 3);
    expect(small.height / box.height).toBeCloseTo(PRESSED, 3);
    middle(small).forEach((value, i) => expect(Math.abs(value - at[i]!)).toBeLessThan(0.6));
    await expect(memo(page)).toHaveCount(0);

    await watch(page);
    await page.mouse.up();
    await expect(memo(page).locator("[data-turned]")).toHaveCount(1);
    const seen = await watched(page);
    const first = seen.findIndex(({ lifted }) => lifted);
    // 떼어 낸 첫 프레임이 작아진 크기 그대로다
    expect(Math.abs(seen[first]!.width - small.width)).toBeLessThan(box.width * 0.012);
    // 원래 크기로 다 돌아온 뒤에 뒤집히는 것이 아니다. 늦은 프레임은 그만큼 봐준다
    seen.slice(1, first + 6).forEach((now, i) => {
      const frames = Math.max(1, (now.t - seen[i]!.t) / 17);
      expect(Math.abs(now.width - seen[i]!.width)).toBeLessThan(box.width * 0.02 * frames);
    });
    await page.keyboard.press("Escape");
    await expect(memo(page)).toHaveCount(0);
    expect(await boxOf(page)).toEqual(box);
  });
}

test("다 작아지기 전에 톡 떼도 튀지 않고 열린다. 작아진 책의 가장자리를 눌러도 열린다", async ({ page }) => {
  await signIn(page);
  const box = await boxOf(page);
  await page.mouse.move(...middle(box));
  await watch(page);
  await page.mouse.down();
  await page.waitForTimeout(40);
  await page.mouse.up();
  await expect(memo(page).locator("[data-turned]")).toHaveCount(1);
  const seen = await watched(page);
  const first = seen.findIndex(({ lifted }) => lifted);
  seen.slice(1, first + 6).forEach((now, i) => {
    const frames = Math.max(1, (now.t - seen[i]!.t) / 17);
    expect(Math.abs(now.width - seen[i]!.width)).toBeLessThan(box.width * 0.02 * frames);
  });
  await page.keyboard.press("Escape");
  await expect(memo(page)).toHaveCount(0);

  await page.mouse.move(box.x + 1.5, box.y + 1.5);
  await page.mouse.down();
  await expectScale(page, box.width, PRESSED);
  await page.mouse.up();
  await expect(memo(page)).toBeVisible();
});

test("누른 채 옆으로 밀면 작아진 것이 풀리며 책장이 넘어가고, 메모는 열리지 않는다", async ({ page }) => {
  await signIn(page);
  const { width, ...place } = await boxOf(page);
  const [x, y] = middle({ width, ...place });
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expectScale(page, width, PRESSED);
  await page.mouse.move(x - 120, y, { steps: 8 });
  await expect
    .poll(() => page.locator("[data-body]").evaluateAll((all) => all.map((el) => getComputedStyle(el).scale)))
    .not.toContainEqual(expect.stringMatching(/^0/));
  await page.mouse.up();
  await expect(page.locator("[role=option][aria-selected=true]")).not.toHaveAttribute("aria-posinset", "1");
  await page.waitForTimeout(500);
  await expect(memo(page)).toHaveCount(0);
});

test("책 밖으로 나가거나, 창이 초점을 잃거나, 휠로 떠나거나, 다른 버튼을 누르면 풀리고 열리지 않는다", async ({
  page,
}) => {
  await signIn(page);
  const box = await boxOf(page);
  const [x, y] = middle(box);
  const hold = async () => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await expectScale(page, box.width, PRESSED);
  };
  await hold();
  await page.mouse.move(x, box.y - 12, { steps: 4 });
  await expectScale(page, box.width, 1);
  await page.mouse.up();
  await expectLetGo(page, box.width);

  await hold();
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expectScale(page, box.width, 1);
  await page.mouse.up();
  await expectLetGo(page, box.width);

  await hold();
  await page.mouse.down({ button: "right" });
  await expectScale(page, box.width, 1);
  await page.mouse.up({ button: "right" });
  await page.mouse.up();
  await expectLetGo(page, box.width);

  await page.mouse.down({ button: "right" });
  await page.waitForTimeout(200);
  expect((await boxOf(page)).width).toBe(box.width);
  await page.mouse.up({ button: "right" });

  await hold();
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(700);
  await page.mouse.up();
  await page.waitForTimeout(300);
  await expect(memo(page)).toHaveCount(0);
  expect(
    await page
      .locator("[data-body]")
      .evaluateAll((all) => all.every((el) => getComputedStyle(el).scale === "none")),
  ).toBe(true);
});

test("손가락으로 길게 눌러도 그림 메뉴나 글자 선택 없이 작은 채로 있다가, 떼는 순간 열려 입력칸이 초점을 받는다", async ({
  browser,
}) => {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  await signIn(page);
  await page.evaluate(() => {
    const menus: boolean[] = [];
    Object.assign(window, { menus });
    window.addEventListener("contextmenu", (e) => menus.push(e.defaultPrevented));
  });
  const box = await boxOf(page);
  const touch = await fingers(page);
  await touch("touchStart", middle(box));
  await page.waitForTimeout(1500);
  expect((await boxOf(page)).width / box.width).toBeCloseTo(PRESSED, 3);
  const state = await page.evaluate(() => ({
    menus: (window as unknown as { menus: boolean[] }).menus,
    selected: String(getSelection()),
  }));
  expect(state.menus.every(Boolean)).toBe(true);
  expect(state.selected).toBe("");
  await touch("touchEnd");
  await expect(memo(page).getByRole("textbox")).toBeFocused();
  await expect(memo(page).locator("[data-turned]")).toHaveCount(1);
  await expect(memo(page).getByRole("textbox")).toBeFocused();
  await memo(page).getByRole("button", { name: "닫기" }).tap();
  await expect(memo(page)).toHaveCount(0);
  expect(await boxOf(page)).toEqual(box);
  await context.close();
});

test("pointercancel · 두 번째 손가락 · 위아래로 끌기에도 작은 채로 남지 않고 열리지 않는다", async ({
  browser,
}) => {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  await signIn(page);
  const box = await boxOf(page);
  const [x, y] = middle(box);
  const touch = await fingers(page);

  await touch("touchStart", [x, y]);
  await expectScale(page, box.width, PRESSED);
  await touch("touchCancel");
  await expectLetGo(page, box.width);

  await touch("touchStart", [x, y]);
  await expectScale(page, box.width, PRESSED);
  await touch("touchStart", [x, y], [x + 40, y + 60]);
  await expectScale(page, box.width, 1);
  await touch("touchEnd");
  await expectLetGo(page, box.width);

  await touch("touchStart", [x, y]);
  await expectScale(page, box.width, PRESSED);
  for (let i = 1; i <= 6; i++) await touch("touchMove", [x, y + i * 6]);
  await expectScale(page, box.width, 1);
  await touch("touchEnd");
  await expectLetGo(page, box.width);

  // 그 뒤로도 그대로 열린다
  await page.touchscreen.tap(x, y);
  await expect(memo(page)).toBeVisible();
  await context.close();
});

test("가운데가 아닌 책은 작아지지 않고 가운데로 오고, 동작 줄이기에서는 크기가 바뀌지 않는다", async ({
  page,
}) => {
  await signIn(page);
  const other = page.locator("[role=option][aria-posinset='3']");
  const spine = (await other.boundingBox())!;
  await page.mouse.move(...middle(spine));
  await page.mouse.down();
  await page.waitForTimeout(250);
  expect(await other.locator("[data-body]").evaluate((el) => getComputedStyle(el).scale)).toBe("none");
  await page.mouse.up();
  await expect(other).toHaveAttribute("aria-selected", "true");
  await page.waitForTimeout(900);
  await expect(memo(page)).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  const box = await boxOf(page);
  await page.mouse.move(...middle(box));
  await page.mouse.down();
  await page.waitForTimeout(250);
  expect((await boxOf(page)).width).toBe(box.width);
  await page.mouse.up();
  await expect(memo(page)).toBeVisible();
});

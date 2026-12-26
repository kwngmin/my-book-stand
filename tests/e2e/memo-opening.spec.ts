import { expect, test, type Page } from "@playwright/test";

// 펼친 책의 표지가 뒤집혀 메모 창이 되는 움직임. 저장하지 않으므로 책장 기록은 바뀌지 않는다.
const cover = (page: Page) => page.locator("[role=option][aria-selected=true] [data-face=cover]");
const memo = (page: Page) => page.getByRole("dialog", { name: "메모" });
const field = (page: Page) => memo(page).getByRole("textbox");
const leaf = "[data-leaf]";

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
    const seen: { t: number; x: number; y: number; width: number; height: number }[] = [];
    Object.assign(window, { seen });
    const look = (t: number) => {
      const box = document.querySelector(selector)?.getBoundingClientRect();
      if (box) seen.push({ t, x: box.x, y: box.y, width: box.width, height: box.height });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, leaf);
const watched = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { seen: { t: number; x: number; y: number; width: number; height: number }[] })
        .seen,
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
      await expect(field(page)).toBeFocused();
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
  await expect(field(page)).toBeFocused();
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
  await expect(field(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  await page.mouse.click(...at);
  await expect(field(page)).toBeFocused();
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
  await expect(field(page)).toBeFocused();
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
  await expect(field(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(memo(page)).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await watch(page);
  await cover(page).click();
  await expect(field(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(memo(page)).toHaveCount(0);
  expect((await watched(page)).every((box) => box.width === 0)).toBe(true);
  await expect(cover(page)).toBeVisible();
});

test("넓은 화면에서 창 바깥을 누르면 닫히고, 쓰던 글이 있으면 묻는다", async ({ page }) => {
  await signIn(page);
  await cover(page).click();
  await expect(field(page)).toBeFocused();
  await page.mouse.click(20, 400);
  await expect(memo(page)).toHaveCount(0);
  await cover(page).click();
  await field(page).fill("쓰던 글");
  await page.mouse.click(20, 400);
  await page.getByRole("alertdialog").getByRole("button", { name: "계속 쓰기" }).click();
  await expect(field(page)).toHaveValue("쓰던 글");
});

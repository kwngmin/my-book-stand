import { expect, test, type Page } from "@playwright/test";

const DARK = "rgb(23, 20, 17)";
const LIGHT = "rgb(245, 244, 242)";
const HOME = "http://127.0.0.1:3113";
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

/** 앞으로 여는 화면마다 첫 프레임부터 바탕색을 적는다. 한 번이라도 다른 색이 있었으면 드러난다 */
const recordFrames = (page: Page) =>
  page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { __seen: seen });
    const note = () => {
      if (document.body) {
        const color = getComputedStyle(document.body).backgroundColor;
        if (seen.at(-1) !== color) seen.push(color);
      }
      requestAnimationFrame(note);
    };
    note();
  });
const seenColors = async (page: Page) => {
  const seen = () => page.evaluate(() => (window as unknown as { __seen: string[] }).__seen);
  // 첫 프레임이 그려지기 전에 읽으면 비어 있다
  await expect.poll(seen).not.toEqual([]);
  return seen();
};
const background = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
/** 지금 기기에서 쓰이는 막대 색과 color-scheme */
const chrome = (page: Page) =>
  page.evaluate(() => [
    [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].find(
      (meta) => matchMedia(meta.media).matches,
    )?.content,
    getComputedStyle(document.documentElement).colorScheme,
  ]);
const remember = (page: Page, mode: string) =>
  page.context().addCookies([{ name: "theme", value: mode, url: HOME }]);

const openMode = async (page: Page) => {
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await page.getByRole("dialog", { name: "프로필 메뉴" }).getByRole("button", { name: "화면모드" }).click();
  await expect(page.getByRole("radiogroup", { name: "화면모드" })).toBeVisible();
};

for (const [where, options] of Object.entries({ 데스크톱: {}, 휴대폰: phone }))
  test.describe(where, () => {
    test.use(options);

    test("고르기만 하면 그대로이고, 저장하면 바뀌어 새로고침해도 남는다", async ({ page }) => {
      const problems: string[] = [];
      page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
      page.on("pageerror", (error) => problems.push(error.message));
      await recordFrames(page);
      await page.goto("/rank");
      await openMode(page);
      const radios = page.getByRole("radio");
      await expect(radios).toHaveCount(3);
      await expect(page.getByRole("radio", { name: "다크" })).toBeChecked();
      await page.getByText("라이트", { exact: true }).click();
      await expect(page.getByRole("radio", { name: "라이트" })).toBeChecked();
      expect(await background(page)).toBe(DARK);

      // 저장하지 않고 닫으면 고른 것을 버린다
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      expect(await background(page)).toBe(DARK);
      expect((await page.context().cookies()).some(({ name }) => name === "theme")).toBe(false);
      await openMode(page);
      await expect(page.getByRole("radio", { name: "다크" })).toBeChecked();

      await page.getByText("라이트", { exact: true }).click();
      const answered = page.waitForResponse("**/api/theme");
      await page.getByRole("button", { name: "저장", exact: true }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect.poll(() => background(page)).toBe(LIGHT);
      expect(await chrome(page)).toEqual(["#f5f4f2", "light"]);
      expect(await seenColors(page)).toEqual([DARK, LIGHT]);
      expect((await answered).status()).toBe(204);
      const kept = (await page.context().cookies()).find(({ name }) => name === "theme");
      expect(kept?.value).toBe("light");
      expect(kept!.expires).toBeGreaterThan(Date.now() / 1000 + 86400 * 360);

      await page.reload();
      await page.getByRole("link", { name: "내 서재" }).waitFor();
      expect(await seenColors(page)).toEqual([LIGHT]);
      await openMode(page);
      await expect(page.getByRole("radio", { name: "라이트" })).toBeChecked();
      expect(problems).toEqual([]);
    });
  });

test("고르지 않으면 기기가 라이트여도 다크이고, 시스템을 골라 저장하면 기기를 따른다", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await recordFrames(page);
  await page.goto("/rank");
  expect(await seenColors(page)).toEqual([DARK]);
  expect(await chrome(page)).toEqual(["#171411", "dark"]);
  await openMode(page);
  await page.getByText("시스템", { exact: true }).click();
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect.poll(() => background(page)).toBe(LIGHT);
  await page.reload();
  await page.getByRole("link", { name: "내 서재" }).waitFor();
  expect(await seenColors(page)).toEqual([LIGHT]);
  expect((await page.context().cookies()).find(({ name }) => name === "theme")?.value).toBe("system");
  await openMode(page);
  await expect(page.getByRole("radio", { name: "시스템" })).toBeChecked();
});

test("시스템이면 기기를 바로 따라가고, 고른 것이 있으면 따라가지 않는다", async ({ page }) => {
  await remember(page, "system");
  await page.goto("/rank");
  expect(await background(page)).toBe(DARK);
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => background(page)).toBe(LIGHT);
  expect(await chrome(page)).toEqual(["#f5f4f2", "light"]);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => background(page)).toBe(DARK);
  expect(await chrome(page)).toEqual(["#171411", "dark"]);

  await remember(page, "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await page.reload();
  expect(await background(page)).toBe(DARK);
  expect(await chrome(page)).toEqual(["#171411", "dark"]);
});

test("첫 그림과 화면 이동, 뒤로 가기에 다른 테마가 비치지 않는다", async ({ page }) => {
  await recordFrames(page);
  // 고른 것과 기기의 설정이 반대일 때가 가장 드러나기 쉽다
  for (const [mode, device, color] of [
    ["light", "dark", LIGHT],
    ["dark", "light", DARK],
    ["system", "light", LIGHT],
    [null, "light", DARK],
  ] as const) {
    await page.emulateMedia({ colorScheme: device });
    await page.context().clearCookies({ name: "theme" });
    if (mode) await remember(page, mode);
    for (const path of ["/", "/login", "/rank", "/privacy", "/nowhere"]) {
      await page.goto(path);
      await expect(page.locator("main").first()).toBeVisible();
      expect(await seenColors(page), `${mode} ${path}`).toEqual([color]);
    }
    await page.goto("/rank");
    await page.getByRole("button", { name: "프로필 메뉴" }).click();
    await page
      .getByRole("dialog", { name: /프로필 메뉴$/ })
      .getByRole("link", { name: "고객센터" })
      .click();
    await page.waitForURL("**/support");
    await page.goBack();
    await page.waitForURL("**/rank");
    await page.goto("/login");
    await page.goBack();
    await expect(page.locator("main").first()).toBeVisible();
    expect(await seenColors(page), `${mode} 뒤로`).toEqual([color]);
  }
});

test("바뀌는 순간 요소마다 따로 물들지 않는다", async ({ page }) => {
  await remember(page, "system");
  await page.goto("/rank");
  const button = page.getByRole("button", { name: "프로필 메뉴" });
  await expect(button).toBeVisible();
  // 색을 천천히 바꾸는 버튼(transition-all)의 색을 프레임마다 적는다. 가운데 색이 없어야 한다
  const colors = button.evaluate(async (el) => {
    const seen: string[] = [];
    for (const end = performance.now() + 900; performance.now() < end;) {
      const color = getComputedStyle(el).color;
      if (seen.at(-1) !== color) seen.push(color);
      await new Promise(requestAnimationFrame);
    }
    return seen;
  });
  await page.waitForTimeout(150);
  await page.emulateMedia({ colorScheme: "light" });
  expect(await colors).toEqual(["rgb(241, 236, 228)", "rgb(31, 28, 24)"]);
});

test("이상한 값은 받지 않고, 이상한 쿠키는 다크로 본다", async ({ request }) => {
  expect((await request.post("/api/theme", { data: "purple" })).status()).toBe(400);
  const html = await (await request.get("/login", { headers: { Cookie: "theme=purple" } })).text();
  expect(html).toContain('data-theme="dark"');
});

import { expect, test, type Locator } from "@playwright/test";

/** 세로로 끈 것을 페이지 대신 창이 받는지. 창은 1px 은 구르고, 막은 세로로 끄는 것을 맡지 않는다 */
const holdsDrag = (dialog: Locator) =>
  dialog.evaluate((el) => ({
    room: el.scrollHeight - el.clientHeight,
    edge: getComputedStyle(el).overscrollBehaviorY,
    overlay: getComputedStyle(el.parentElement!.querySelector("[data-slot=dialog-overlay]")!).touchAction,
  }));
const HOLDS = { room: 1, edge: "none", overlay: "pan-x pinch-zoom" };

// 예시 계정을 지우므로 다른 시험과 섞이지 않게 따로 띄운 서버가 필요하다. 탈퇴는 확인 창까지만 본다.
test("가입 화면에 나만 본다는 안내가 있고, 로그아웃하면 볼 수 없다", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("내 독서기록부와 서재는 나만 볼 수 있습니다")).toBeVisible();
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  const shelf = page.url();
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await expect(page.getByRole("menuitem")).toHaveText([
    "내 정보",
    "내려받기",
    "화면 모드",
    "고객센터",
    "문의하기",
    "로그아웃",
  ]);
  await page.getByRole("menuitem", { name: "로그아웃" }).click();
  await page.waitForURL(/\/login/);
  await page.waitForLoadState("networkidle"); // 앞사람의 책장을 버리려고 문서를 새로 받는다
  await page.goto(shelf);
  await expect(page).toHaveURL(/\/login$/);
});

test("키보드만으로 메뉴를 열어 닉네임을 바꾸고, 탈퇴는 한 번 더 묻는다", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  const open = async () => {
    await page.getByRole("button", { name: "프로필 메뉴" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem", { name: "내 정보" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem", { name: "내려받기" })).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(page.getByRole("menuitem", { name: "내 정보" })).toBeFocused();
    await page.keyboard.press("Enter");
  };
  await open();
  const dialog = page.getByRole("dialog", { name: "내 정보" });
  await expect(dialog.getByText(/^\d{4}년 \d+월 \d+일$/)).toBeVisible();
  // 선 위에는 닉네임 · 간편 로그인 · 가입일, 아래에는 탈퇴하기만 있다
  await expect(dialog.locator("dl > div")).toHaveText([/^간편 로그인카카오$/, /^가입일\d{4}년/]);
  await expect(dialog.locator(".border-t")).toHaveText("탈퇴하기");
  await expect(dialog.getByRole("button", { name: "닉네임 변경하기" })).toHaveText("변경하기");
  const input = dialog.getByLabel("닉네임", { exact: true });
  for (const [bad, reason] of [
    ["   ", "입력해 주세요"],
    ["가".repeat(21), "20자까지"],
  ] as const) {
    await input.fill(bad);
    await page.keyboard.press("Enter");
    await expect(dialog.getByText(reason)).toBeVisible();
  }
  await input.fill("  책 읽는   사람 ");
  await page.keyboard.press("Enter");
  await expect(dialog.getByText("닉네임을 바꿨습니다")).toBeVisible();
  await expect(input).toHaveValue("책 읽는 사람");
  // 앱바에도 바로 나온다
  await expect(page.locator("header")).toContainText("책 읽는 사람님");

  await dialog.getByRole("button", { name: "탈퇴하기" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("되돌릴 수 없습니다");
  await page.getByRole("button", { name: "그대로 두기" }).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  // 다시 로그인해도 바꾼 닉네임이 남는다
  await page.goto("/login");
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  await open();
  await expect(input).toHaveValue("책 읽는 사람");
});

for (const [width, height, keyboard] of [
  [390, 844, 400],
  [844, 390, 190], // 가로로 든 휴대폰
] as const) {
  test(`${width}×${height} 휴대폰에서 내 정보는 위쪽에 뜨고, 자판이 올라와도 그 자리에서 저장할 수 있다`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto("/login");
    await page.getByRole("button", { name: /시작하기/ }).click();
    await page.waitForURL(/\/s\//);
    await page.getByRole("button", { name: "프로필 메뉴" }).tap();
    await page.getByRole("dialog").getByRole("button", { name: "내 정보" }).tap();
    const dialog = page.getByRole("dialog", { name: "내 정보" });
    const input = dialog.getByLabel("닉네임", { exact: true });
    await input.tap();
    const top = async () => (await dialog.boundingBox())!.y;
    await expect.poll(top).toBe(16);
    expect(await holdsDrag(dialog)).toMatchObject(HOLDS);
    await page.evaluate((value) => {
      const view = window.visualViewport!;
      Object.defineProperty(view, "height", { value, configurable: true });
      view.dispatchEvent(new Event("resize"));
    }, keyboard);
    // 창은 100ms 동안 줄어든다
    await expect
      .poll(async () => {
        const box = (await dialog.boundingBox())!;
        return box.y + box.height;
      })
      .toBeLessThanOrEqual(keyboard);
    expect(await top()).toBe(16);
    for (const part of [input, dialog.getByRole("button", { name: "닉네임 변경하기" })]) {
      const { y, height: tall } = (await part.boundingBox())!;
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y + tall).toBeLessThanOrEqual(keyboard);
    }
    // 버튼만 있는 확인 창은 가운데 그대로다
    await dialog.getByRole("button", { name: "탈퇴하기" }).tap();
    const asking = page.getByRole("alertdialog");
    await expect
      .poll(async () => {
        const { y, height: tall } = (await asking.boundingBox())!;
        return Math.abs(y + tall / 2 - height / 2);
      })
      .toBeLessThan(1);
    await context.close();
  });
}

test("내 정보는 기다릴 때도, 받은 뒤에도, 받지 못했을 때도 창의 크기가 같다", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  await page.waitForLoadState("networkidle");
  const dialog = page.getByRole("dialog", { name: "내 정보" });
  const height = () => dialog.evaluate((el) => (el as HTMLElement).offsetHeight);
  const open = async () => {
    await page.getByRole("button", { name: "프로필 메뉴" }).click();
    await page.getByRole("menuitem", { name: "내 정보" }).click();
    await expect(dialog).toBeVisible();
  };
  let fail = false;
  await page.route("**/*", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await new Promise((resolve) => setTimeout(resolve, 900));
    return fail ? route.abort() : route.fallback();
  });
  await open();
  await expect(dialog.locator("[data-skeleton]").first()).toHaveCSS("opacity", "1");
  const waiting = await height();
  await expect(dialog.getByText("카카오", { exact: true })).toBeVisible();
  expect(await height()).toBe(waiting);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  fail = true;
  await open();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog.getByLabel("닉네임", { exact: true })).toBeHidden();
  expect(await height()).toBe(waiting);
});

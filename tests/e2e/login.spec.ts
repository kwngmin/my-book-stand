import { expect, test, type Page } from "@playwright/test";

const SOON = ["네이버 로그인", "Google 로그인", "Apple 로그인"];

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  await expect(page.getByRole("option").first()).toBeVisible();
}

test("로그인 화면의 뒤로 가기는 곧장 들어왔어도 소개 화면으로 간다", async ({ page }) => {
  await page.goto("/login");
  const back = page.getByRole("link", { name: "뒤로 가기" });
  expect(await back.boundingBox()).toMatchObject({ x: 4, width: 48, height: 48 });
  await back.click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.getByRole("option").first()).toBeVisible();
});

test("준비 중인 로그인은 눌러도, Enter 로도 로그인을 보내지 않는다", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") posts.push(request.url());
  });
  await page.goto("/login");
  for (const name of SOON) {
    const button = page.getByRole("button", { name: `${name} 준비 중`, exact: true });
    await expect(button).toBeDisabled();
    await button.click({ force: true });
    await button.focus();
    await page.keyboard.press("Enter");
  }
  await page.waitForTimeout(300);
  expect(posts).toEqual([]);
  await expect(page).toHaveURL(/\/login$/);
  // 카카오 자리의 버튼은 그대로 로그인한다
  await page.getByRole("button", { name: /시작하기/ }).press("Enter");
  await page.waitForURL(/\/s\//);
});

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [1280, 800],
] as const)
  test(`${width}×${height} 의 로그인 버튼 넷은 크기가 같고, 옆으로 밀리지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/login?error=1");
    await expect(page.locator("main").getByRole("alert")).toBeVisible();
    const buttons = await page
      .locator("main button")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
    expect(buttons).toHaveLength(4);
    for (const { x, width: wide, height: tall } of buttons)
      expect([x, wide, tall]).toEqual([buttons[0]!.x, buttons[0]!.width, 48]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    // 이름 위에 그림이 없고, 카카오 버튼은 스크롤하지 않아도 보인다
    await expect(page.locator("main img")).toHaveCount(0);
    expect(buttons[0]!.y + buttons[0]!.height).toBeLessThanOrEqual(height);
  });

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [1280, 800],
] as const)
  test(`${width}×${height} 에서 검색창은 창의 끝에서 12px, 찾은 책은 16px 에 있고 확인 창의 버튼은 48px 이다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await signIn(page);
    await page.getByRole("button", { name: "책 추가", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("searchbox").fill("변신");
    await page.keyboard.press("Enter");
    const cover = dialog.getByRole("listitem").first().locator("button > :first-child");
    await expect(cover).toBeVisible();
    await page.waitForTimeout(300); // 나타나는 움직임이 끝나기를 기다린다
    const { x: edge, width: wide } = (await dialog.boundingBox())!;
    const search = (await dialog.getByRole("search").boundingBox())!;
    expect(search).toMatchObject({ x: edge + 12, width: wide - 24, height: 48 });
    // 연도의 글자는 제목과 같은 16px 에서 시작하고(테두리 1, 여백 14), 구분은 검색창과 오른쪽 끝이 같다
    const origin = (await dialog.getByRole("group").boundingBox())!;
    const year = (await dialog.getByRole("button", { name: /연도 고르기$/ }).boundingBox())!;
    expect(year.x + 15).toBeCloseTo(edge + 16, 0);
    expect(origin.x + origin.width).toBeCloseTo(search.x + search.width, 0);
    expect((await cover.boundingBox())!.x).toBe(edge + 16);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    await page.getByRole("button", { name: "목록 열기" }).click();
    await page
      .getByRole("button", { name: /독서기록부에서 빼기$/ })
      .first()
      .click();
    const asking = page.getByRole("alertdialog");
    await expect(asking).toBeVisible();
    await page.waitForTimeout(300);
    const box = (await asking.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(16);
    for (const button of await asking.getByRole("button").all())
      expect((await button.boundingBox())!.height).toBe(48);
    await asking.getByRole("button", { name: "그대로 두기" }).click();
  });

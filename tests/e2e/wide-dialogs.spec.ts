import { expect, test, type Locator, type Page } from "@playwright/test";

// 휴대폰이 아닌 화면에서 글을 쓰는 창은 위쪽 가운데, 고르는 창은 정가운데에 뜬다
const box = async (target: Locator) => (await target.boundingBox())!;
async function start(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page
    .context()
    .addCookies([{ name: "mbs-demo-user", value: "demo-reader-1", url: "http://127.0.0.1:3113" }]);
  await page.goto("/rank");
}
const NAMES = ["내 정보", "문의하기", "책 추가"] as const;
async function openDialog(page: Page, name: (typeof NAMES)[number]) {
  if (name === "책 추가") await page.getByRole("button", { name, exact: true }).click();
  else {
    await page.getByRole("button", { name: /프로필 메뉴$/ }).click();
    await page
      .getByRole("dialog", { name: /프로필 메뉴$/ })
      .getByRole("button", { name })
      .click();
  }
  const dialog = page.getByRole("dialog", { name, exact: true });
  await expect(dialog).toBeVisible();
  await settled(dialog);
  return dialog;
}
const settled = (dialog: Locator) =>
  expect.poll(() => dialog.evaluate((el) => el.getAnimations().length)).toBe(0);
/** 자판이 올라온 것처럼 보이는 높이만 줄인다 */
const raiseKeyboard = (page: Page, height: number) =>
  page.evaluate((height) => {
    const view = window.visualViewport!;
    Object.defineProperty(view, "height", { value: innerHeight - height, configurable: true });
    view.dispatchEvent(new Event("resize"));
  }, height);
const search = async (dialog: Locator) => {
  await dialog.getByRole("searchbox").fill("1984");
  await dialog.getByRole("searchbox").press("Enter");
  const first = dialog.getByRole("list", { name: "검색 결과" }).getByRole("button").first();
  await expect(first).toBeVisible();
  return first;
};

for (const [width, height, top] of [
  [1440, 900, 56],
  [768, 1024, 56],
  [1024, 768, 56],
  [1024, 600, 44],
] as const)
  test(`${width}×${height} 에서 글을 쓰는 세 창은 앱바 바로 아래의 가운데에 뜨고, 내용이 늘어도 위쪽이 그대로다`, async ({
    page,
  }) => {
    for (const name of NAMES) {
      await start(page, width, height);
      const dialog = await openDialog(page, name);
      const before = await box(dialog);
      expect(before.y, name).toBe(top);
      expect(before.x + before.width / 2, name).toBe(width / 2);
      if (name === "내 정보") {
        await dialog.getByRole("textbox").fill("가".repeat(40));
        await dialog.getByRole("button", { name: /닉네임/ }).click();
        await expect(dialog.getByRole("status").first()).not.toBeEmpty();
      } else if (name === "문의하기") {
        await dialog.getByRole("textbox", { name: "내용" }).fill("줄\n".repeat(30));
        await dialog.getByRole("textbox", { name: /이메일/ }).fill("x");
        await dialog.getByRole("button", { name: "보내기" }).click();
        await expect(dialog.getByRole("alert")).not.toBeEmpty();
      } else await search(dialog);
      await expect.poll(async () => (await box(dialog)).height, name).toBeGreaterThan(before.height);
      const after = await box(dialog);
      expect([after.x, after.y], name).toEqual([before.x, before.y]);
      expect(after.y + after.height, name).toBeLessThanOrEqual(height - 16);
    }
  });

// 아이패드의 자판은 바로 가기 줄까지 가로 398, 세로 313 이다(애플 개발자 포럼 686143). 조금 넉넉히 잡는다
for (const [width, height, keyboard] of [
  [1024, 768, 400],
  [1180, 820, 400],
  [768, 1024, 320],
  [820, 1180, 320],
] as const)
  test(`${width}×${height} 에서 자판(${keyboard}px)이 올라와도 입력칸과 버튼, 검색 결과가 가려지지 않는다`, async ({
    page,
  }) => {
    /** 자판 위에 다 보이고, 다른 것에 덮이지 않았다 */
    const clear = (part: Locator) =>
      expect
        .poll(() =>
          part.evaluate((el, end) => {
            const { x, y, width, bottom, height } = el.getBoundingClientRect();
            const hit = document.elementFromPoint(x + width / 2, y + height / 2);
            return y >= 0 && bottom <= end && el.contains(hit);
          }, height - keyboard),
        )
        .toBe(true);
    for (const name of NAMES) {
      await start(page, width, height);
      const dialog = await openDialog(page, name);
      const { y } = await box(dialog);
      await raiseKeyboard(page, keyboard);
      if (name === "내 정보") {
        await dialog.getByRole("textbox").fill("새 이름");
        await clear(dialog.getByRole("textbox"));
        await clear(dialog.getByRole("button", { name: /닉네임/ }));
      } else if (name === "문의하기") {
        const [content, email] = [/내용/, /이메일/].map((name) => dialog.getByRole("textbox", { name }));
        const send = dialog.getByRole("button", { name: "보내기" });
        await content!.fill("줄\n".repeat(30));
        await clear(content!);
        await clear(send);
        await email!.fill("x");
        await clear(email!);
        await send.click();
        await expect(dialog.getByRole("alert")).not.toBeEmpty();
        await clear(dialog.getByRole("alert"));
        await clear(send);
      } else {
        const first = await search(dialog);
        await clear(dialog.getByRole("searchbox"));
        await clear(first);
      }
      // 100ms 에 걸쳐 줄어든다
      await expect
        .poll(async () => {
          const now = await box(dialog);
          return now.y + now.height;
        }, name)
        .toBeLessThanOrEqual(height - keyboard);
      expect((await box(dialog)).y, name).toBe(y);
    }
  });

test("고르는 창(화면모드 · 어워드의 책)은 정가운데 그대로다", async ({ page }) => {
  await start(page, 1024, 768);
  const centered = async (dialog: Locator) => {
    await expect(dialog).toBeVisible();
    await settled(dialog);
    const { x, y, width, height } = await box(dialog);
    expect(Math.abs(x + width / 2 - 512)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(y + height / 2 - 384)).toBeLessThanOrEqual(0.5);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  };
  await page.getByRole("button", { name: "화면모드", exact: true }).click();
  await centered(page.getByRole("dialog"));
  await page.locator("[data-rank-book]").first().click();
  await centered(page.getByRole("dialog"));
});

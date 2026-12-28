import { expect, test, type Page } from "@playwright/test";

// 다른 앱이나 탭에 있다가 돌아온 기록부. 메모 창을 보이지 않게 한 번 열어 보는 것(MemoRehearsal)이 아무것도 건드리지 않는지 본다.
const cover = (page: Page) => page.locator("[role=option][aria-selected=true] [data-face=cover]");
const memo = (page: Page) => page.getByRole("dialog", { name: "메모" });

async function signIn(page: Page) {
  await page.addInitScript(() => {
    // 연습한 횟수와, 그때마다 보이지 않았는지
    const seen = { rehearsals: 0, visible: 0 };
    const counted = new Set<Element>();
    Object.assign(window, { seen });
    new MutationObserver((records) => {
      for (const { addedNodes } of records)
        for (const node of addedNodes) {
          const popup =
            node instanceof Element &&
            (node.matches("[data-rehearsal]") ? node : node.querySelector("[data-rehearsal]"));
          if (!popup || counted.has(popup)) continue;
          counted.add(popup);
          seen.rehearsals++;
          requestAnimationFrame(() => {
            if (popup.isConnected && getComputedStyle(popup).opacity !== "0") seen.visible++;
          });
        }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/login");
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  await expect(page.getByRole("listbox")).toBeVisible();
}
const seen = (page: Page) =>
  page.evaluate(() => (window as unknown as { seen: { rehearsals: number; visible: number } }).seen);
const rehearsed = (page: Page, times: number) =>
  expect.poll(async () => (await seen(page)).rehearsals).toBe(times);

/** 다른 앱으로 가거나 돌아온 것처럼 알린다 */
const turn = (page: Page, state: "hidden" | "visible") =>
  page.evaluate((state) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);

test("처음 연 뒤와 돌아온 뒤에 메모를 보이지 않게 연습하고, 화면 · 주소 · 초점은 그대로다", async ({
  page,
}) => {
  await signIn(page);
  await rehearsed(page, 1);
  const before = await page.evaluate(() => [history.length, location.href]);
  await page.getByRole("listbox").focus();
  await turn(page, "hidden");
  await turn(page, "visible");
  await rehearsed(page, 2);
  await expect(page.locator("[data-rehearsal]")).toHaveCount(0);
  await expect(page.getByRole("listbox")).toBeFocused();
  await expect(cover(page)).toBeVisible();
  expect(await page.evaluate(() => [history.length, location.href])).toEqual(before);
  expect((await seen(page)).visible).toBe(0);
  // 연습한 뒤에도 메모는 그대로 열리고 닫힌다
  await cover(page).click();
  await expect(memo(page).getByRole("textbox")).toBeFocused();
  await expect(memo(page).locator("[data-turned]")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(memo(page)).toHaveCount(0);
  await expect(page.getByRole("listbox")).toBeFocused();
});

test("메모를 쓰다가 떠났다 돌아오면 글과 초점이 그대로 남고, 닫은 뒤에야 연습한다", async ({ page }) => {
  await signIn(page);
  await rehearsed(page, 1);
  await cover(page).click();
  const field = memo(page).getByRole("textbox");
  await field.fill("쓰던 글");
  await turn(page, "hidden");
  await turn(page, "visible");
  await page.waitForTimeout(700);
  await expect(field).toHaveValue("쓰던 글");
  await expect(field).toBeFocused();
  expect((await seen(page)).rehearsals).toBe(1);
  await field.fill("");
  await page.keyboard.press("Escape");
  await expect(memo(page)).toHaveCount(0);
  await rehearsed(page, 2);
});

test("돌아오자마자 책을 눌러도 메모가 열린다", async ({ page }) => {
  await signIn(page);
  await rehearsed(page, 1);
  await turn(page, "hidden");
  await turn(page, "visible");
  await cover(page).click();
  await expect(memo(page).getByRole("textbox")).toBeFocused();
  await expect(memo(page).locator("[data-turned]")).toHaveCount(1);
});

import { expect, test, type Locator, type Page } from "@playwright/test";

// 휴대폰이 아닌 화면에서 글을 쓰는 창은 위쪽 가운데, 고르는 창은 정가운데에 뜬다
const box = async (target: Locator) => (await target.boundingBox())!;
async function start(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page
    .context()
    .addCookies([{ name: "mbs-demo-user", value: "demo-reader-1", url: "http://127.0.0.1:3113" }]);
  await page.goto("/awards");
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
  test(`${width}×${height} 에서 자판(${keyboard}px)이 오르내려도 세 창의 자리와 높이가 그대로고, 내리면 끝까지 닿는다`, async ({
    page,
  }) => {
    for (const name of NAMES) {
      await start(page, width, height);
      const dialog = await openDialog(page, name);
      if (name === "책 추가") await search(dialog);
      const before = await box(dialog);
      await dialog.evaluate((el) => {
        const seen = new Set<string>();
        Object.assign(window, { seen });
        const look = () => {
          const { x, y, width, height } = el.getBoundingClientRect();
          seen.add([x, y, width, height].join());
          requestAnimationFrame(look);
        };
        look();
      });
      for (const part of [0.5, 1, 0.5, 0]) {
        await raiseKeyboard(page, keyboard * part);
        await page.waitForTimeout(150);
      }
      const seen = await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]);
      expect(seen, name).toEqual([[before.x, before.y, before.width, before.height].join()]);
      const last =
        name === "내 정보"
          ? dialog.getByRole("button", { name: "탈퇴" })
          : name === "문의하기"
            ? dialog.getByRole("button", { name: "보내기" })
            : dialog.getByRole("list", { name: "검색 결과" }).getByRole("button").last();
      await last.scrollIntoViewIfNeeded();
      await expect(last, name).toBeInViewport({ ratio: 1 });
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

// 아이패드의 사파리는 자판이 떠 있으면 overflow: hidden 인 페이지도 밀 수 있게 풀고, 입력칸이 초점을 받으면 스스로 민다.
// 크롬은 그러지 않으므로, 끌기는 페이지를 일부러 길게 만들어 보고 초점은 밀지 말라는 옵션으로 들어가는지 본다
test.describe("손가락으로 쓰는 태블릿", () => {
  test.use({ viewport: { width: 1133, height: 656 }, hasTouch: true, isMobile: true });
  const FIELD = { "내 정보": /닉네임/, 문의하기: /내용/, "책 추가": /제목/, 메모: /메모/ };

  for (const name of [...NAMES, "메모"] as const)
    test(`${name} 창을 끌거나 입력칸에 초점이 가도 화면이 밀리지 않고, 창 안은 구른다`, async ({ page }) => {
      await page.addInitScript(() => {
        const landed: boolean[] = [];
        Object.assign(window, { landed });
        let still = false;
        // 사파리처럼 초점의 소식을 다 알린 뒤에 옵션을 적는다
        const focus = HTMLElement.prototype.focus;
        HTMLElement.prototype.focus = function (options) {
          focus.call(this, options);
          if (this.matches("input, textarea")) still = options?.preventScroll === true;
        };
        document.addEventListener(
          "focus",
          ({ target }) => {
            if (!(target instanceof Element && target.matches("input, textarea"))) return;
            still = false;
            requestAnimationFrame(() => landed.push(still));
          },
          true,
        );
      });
      await start(page, 1133, 656);
      let dialog: Locator;
      if (name === "메모") {
        await page.goto("/login");
        await page.getByRole("button", { name: /시작하기/ }).click();
        await page.waitForURL(/\/s\//);
        await page.waitForTimeout(1200);
        await page.locator("[role=option][aria-selected=true] [data-face=cover]").tap();
        dialog = page.getByRole("dialog", { name });
        await expect(dialog.locator("[data-turned]")).toHaveCount(1);
        await page.waitForTimeout(800);
      } else dialog = await openDialog(page, name);
      await expect(dialog).not.toHaveAttribute("data-arriving"); // 문의하기의 내용이 다 나타났다
      const field = dialog.getByRole(name === "책 추가" ? "searchbox" : "textbox", { name: FIELD[name] });

      // 칸을 누르고, 다른 데로 갔다가 자판의 ⌃⌄ 처럼 브라우저가 옮겨 온 초점도 밀지 않는다
      await dialog.evaluate((el) => {
        (document.activeElement as HTMLElement).blur();
        el.focus();
      });
      await field.tap();
      await expect(field).toBeFocused();
      if (name !== "메모") {
        await page.keyboard.press("Shift+Tab");
        await expect(field).not.toBeFocused();
        await page.keyboard.press("Tab");
        await expect(field).toBeFocused();
      }
      await page.waitForTimeout(50);
      const landed = await page.evaluate(() => (window as unknown as { landed: boolean[] }).landed);
      // 창이 열리며, 눌러서, 옮겨 와서
      expect(landed).toEqual(Array(name === "메모" ? 2 : 3).fill(true));
      await field.pressSequentially("가나");
      await expect(field).toHaveValue(/가나/);

      if (name === "책 추가") await search(dialog);
      await page.addStyleTag({
        content: "html, body { overflow: visible !important; height: auto !important; min-height: 1400px }",
      });
      const session = await page.context().newCDPSession(page);
      const drag = async (x: number, y: number, by: number) => {
        const at = (y: number) => [{ x, y }];
        await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(y) });
        for (let i = 1; i <= 8; i++) {
          await session.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: at(y + (by * i) / 8),
          });
          await page.waitForTimeout(16);
        }
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await page.waitForTimeout(150);
      };
      const scrolled = () => page.evaluate(() => window.scrollY);
      const seen = (await (name === "메모" ? dialog.locator("[data-turned]") : dialog).boundingBox())!;
      const input = (await field.boundingBox())!;
      const places = {
        막: [40, 400],
        "창의 제목": [seen.x + 30, seen.y + 24],
        입력칸: [input.x + 60, input.y + 20],
        "창의 아래": [seen.x + 60, seen.y + seen.height - 12],
      };
      for (const [place, [x, y]] of Object.entries(places) as [string, [number, number]][])
        for (const by of [-200, 200]) {
          await drag(x, y, by);
          expect(await scrolled(), `${place} ${by}`).toBe(0);
        }

      // 긴 것은 창 안에서 구르고, 끝에 닿은 뒤 더 끌어도 화면으로 번지지 않는다
      let inner = field;
      if (name === "책 추가") {
        await page.addStyleTag({ content: "[role=dialog] li { padding-block: 60px }" });
        inner = dialog.getByRole("list", { name: "검색 결과" }).locator("..");
      } else if (name === "내 정보") {
        await page.addStyleTag({ content: "[role=dialog] dl { padding-bottom: 600px }" });
        inner = dialog;
      } else await field.fill("줄\n".repeat(80));
      await inner.evaluate((el) => (el.scrollTop = 0));
      const area = (await inner.boundingBox())!;
      const top = () => inner.evaluate((el) => [el.scrollTop, el.scrollHeight - el.clientHeight]);
      await drag(area.x + 40, area.y + 170, -150);
      expect((await top())[0]).toBeGreaterThan(50);
      await inner.evaluate((el) => (el.scrollTop = el.scrollHeight));
      await drag(area.x + 40, area.y + 170, -150);
      const [now, end] = await top();
      expect(Math.abs(now! - end!)).toBeLessThanOrEqual(1);
      expect(await scrolled()).toBe(0);
    });
});

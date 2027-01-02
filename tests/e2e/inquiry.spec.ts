import { expect, test, type Locator, type Page } from "@playwright/test";

/** 세로로 끈 것을 페이지 대신 창이 받는지. 창은 1px 은 구르고, 막은 세로로 끄는 것을 맡지 않는다 */
const holdsDrag = (dialog: Locator) =>
  dialog.evaluate((el) => ({
    room: el.scrollHeight - el.clientHeight,
    edge: getComputedStyle(el).overscrollBehaviorY,
    overlay: getComputedStyle(el.parentElement!.querySelector("[data-slot=dialog-overlay]")!).touchAction,
  }));
const HOLDS = { room: 1, edge: "none", overlay: "pan-x pinch-zoom" };

// 문의 창. 서버의 메모리에만 남는다.
const inquiry = (page: Page) => page.getByRole("dialog", { name: "문의하기" });
const content = (page: Page) => inquiry(page).getByRole("textbox", { name: "내용" });
const email = (page: Page) => inquiry(page).getByRole("textbox", { name: /이메일/ });
const submit = (page: Page) => inquiry(page).getByRole("button", { name: "보내기" });
const sent = (page: Page) => page.getByText("문의를 보냈습니다");

async function open(page: Page) {
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await page.getByRole("dialog", { name: "프로필 메뉴" }).getByRole("button", { name: "문의하기" }).click();
  await expect(content(page)).toBeFocused();
}

const signInAs = async (page: Page, user: string) => {
  await page.goto("/login");
  const url = new URL("/", page.url()).toString();
  await page.context().addCookies([{ name: "mbs-demo-user", value: user, url }]);
};

test("보내기에 실패하면 글이 남아 다시 보내며, 두 번 눌러도 한 번만 간다", async ({ page }) => {
  await signInAs(page, "demo-reader-8");
  await page.goto("/awards");
  await open(page);
  await expect(submit(page)).toBeDisabled();
  await expect(email(page)).toHaveValue("");
  for (const input of [content(page), email(page)])
    expect(await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(
      16,
    );
  await content(page).fill("가".repeat(1001));
  await expect(inquiry(page).getByText("1자 넘었습니다")).toBeVisible();
  await expect(submit(page)).toBeDisabled();
  await content(page).fill("줄이 바뀌는\n문의 📚");
  await expect(inquiry(page).getByText("989자 남음")).toBeVisible();

  await email(page).fill("주소가 아님");
  await submit(page).click();
  await expect(inquiry(page).getByRole("alert")).toHaveText("이메일 주소를 확인해 주세요");
  await expect(email(page)).toHaveAttribute("aria-invalid", "true");
  // 두 칸은 메모 입력칸처럼 선 없이 네 모서리가 둥글고, 초점이 있는 칸의 배경이 다르다
  const looks = [content(page), email(page)].map((input) =>
    input.evaluate((el) => {
      const style = getComputedStyle(el);
      return [style.borderBottomWidth, style.boxShadow, style.borderRadius];
    }),
  );
  expect(await Promise.all(looks)).toEqual(Array(2).fill(["0px", "none", "10px"]));
  const background = () => email(page).evaluate((el) => getComputedStyle(el).backgroundColor);
  await content(page).focus();
  const resting = await background();
  await email(page).focus();
  expect(await background()).not.toBe(resting);
  await email(page).fill("reader@example.com");

  await page.route("**/awards*", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await submit(page).click();
  await expect(inquiry(page).getByRole("alert")).toContainText("다시 보내 주세요");
  await expect(content(page)).toHaveValue("줄이 바뀌는\n문의 📚");
  await expect(email(page)).toHaveValue("reader@example.com");
  await page.unroute("**/awards*");

  const posts: string[] = [];
  page.on("request", (r) => r.method() === "POST" && posts.push(r.url()));
  await submit(page).evaluate((el: HTMLElement) => {
    el.click();
    el.click();
  });
  await expect(sent(page)).toBeVisible();
  await expect(inquiry(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "프로필 메뉴" })).toBeFocused();
  expect(posts).toHaveLength(1);
  // 보낸 글은 다시 열 때 남아 있지 않다
  await open(page);
  await expect(content(page)).toHaveValue("");
});

test("로그인하지 않으면 어느 화면의 메뉴에도 문의하기가 없다", async ({ page }) => {
  for (const at of ["/awards", "/support", "/privacy"]) {
    await page.goto(at);
    // 이름이 없어도 빈 버튼이 아니다
    await expect(page.getByRole("button", { name: "프로필 메뉴" })).toHaveText("메뉴");
    await page.getByRole("button", { name: "프로필 메뉴" }).click();
    await expect(page.getByRole("dialog").getByRole("link", { name: "로그인" })).toBeVisible();
    await expect(page.getByRole("button", { name: "문의하기" })).toHaveCount(0);
  }
});

test("쓰는 사이에 로그인이 풀려도 글이 남고, 다시 로그인하면 그대로 보낸다", async ({ page }) => {
  await signInAs(page, "demo-reader-12");
  await page.goto("/awards");
  await open(page);
  await content(page).fill("잃으면 안 되는 글");
  await page.context().clearCookies({ name: "mbs-demo-user" });
  await submit(page).click();
  await expect(inquiry(page).getByRole("alert")).toContainText("복사해 두고 다시 로그인");
  // 다른 앱에 다녀와 로그인이 풀린 것을 알아채도 문서를 버리지 않는다
  const asked = page.waitForResponse("**/api/viewer");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await asked;
  await page.waitForTimeout(500);
  await expect(content(page)).toHaveValue("잃으면 안 되는 글");
  const url = new URL("/", page.url()).toString();
  await page.context().addCookies([{ name: "mbs-demo-user", value: "demo-reader-12", url }]);
  await submit(page).click();
  await expect(sent(page)).toBeVisible();
  await expect(page).toHaveURL(/\/awards/);
});

test("로그인이 풀린 채 문의를 버리고 닫으면 앞사람의 문서도 버린다", async ({ page }) => {
  await signInAs(page, "demo-reader-13");
  await page.goto("/awards");
  await open(page);
  await content(page).fill("버릴 글");
  await page.context().clearCookies({ name: "mbs-demo-user" });
  const asked = page.waitForResponse("**/api/viewer");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await asked;
  await page.waitForTimeout(300);
  await inquiry(page).getByRole("button", { name: "닫기" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "보내지 않고 닫기" }).click();
  await expect(page.getByRole("button", { name: "프로필 메뉴" })).toHaveText("메뉴");
});

test("쓰던 글이 있으면 닫기 · 바깥 · 뒤로 가기에 한 번 묻고, 없으면 그냥 닫힌다", async ({ page }) => {
  await signInAs(page, "demo-reader-9");
  await page.goto("/awards");
  const url = page.url();
  await open(page);
  await page.keyboard.press("Escape");
  await expect(inquiry(page)).toHaveCount(0);
  await open(page);
  await page.goBack();
  await expect(inquiry(page)).toHaveCount(0);
  await expect(page).toHaveURL(url);

  await open(page);
  await content(page).fill("쓰던 글");
  const asking = page.getByRole("alertdialog");
  for (const close of [
    () => inquiry(page).getByRole("button", { name: "닫기" }).click(),
    () => page.mouse.click(20, 400),
    () => page.goBack(),
  ]) {
    await close();
    await asking.getByRole("button", { name: "계속 쓰기" }).click();
    await expect(asking).toHaveCount(0);
    await expect(content(page)).toHaveValue("쓰던 글");
  }
  await page.keyboard.press("Escape");
  await asking.getByRole("button", { name: "보내지 않고 닫기" }).click();
  await expect(inquiry(page)).toHaveCount(0);
  await expect(page).toHaveURL(url);
});

test("사람에게 보이지 않는 칸이 채워져 오면 받지 않고, 한 사람이 한 시간에 다섯 번까지 보낸다", async ({
  page,
}) => {
  test.setTimeout(40_000);
  await signInAs(page, "demo-reader-5");
  await page.goto("/awards");
  await open(page);
  await content(page).fill("자동으로 채운 문의");
  const trap = page.locator('input[name="inquiry-extra"]');
  await trap.evaluate((el: HTMLInputElement) => (el.value = "https://example.com"));
  await submit(page).click();
  await expect(inquiry(page).getByRole("alert")).toContainText("보내지 못했습니다");
  await trap.evaluate((el: HTMLInputElement) => (el.value = ""));
  for (let i = 0; i < 5; i++) {
    if (i) await open(page);
    await content(page).fill(`문의 ${i}`);
    await submit(page).click();
    await expect(inquiry(page)).toHaveCount(0);
  }
  await open(page);
  await content(page).fill("여섯 번째");
  await submit(page).click();
  await expect(inquiry(page).getByRole("alert")).toContainText("잠시 뒤 다시 보내 주세요");
  await expect(content(page)).toHaveValue("여섯 번째");
});

test("휴대폰에서는 화면을 다 쓰고, 자판이 올라와도 보내기까지 보인다", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await signInAs(page, "demo-reader-6");
  await page.goto("/awards");
  await open(page);
  await expect.poll(() => inquiry(page).boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  // 로그인한 사람의 이메일을 채워 두지 않는다
  await expect(email(page)).toHaveValue("");
  await page.evaluate(() => {
    const view = window.visualViewport!;
    Object.defineProperty(view, "height", { value: 400, configurable: true });
    view.dispatchEvent(new Event("resize"));
  });
  for (const part of [
    content(page),
    email(page),
    submit(page),
    inquiry(page).getByRole("button", { name: "닫기" }),
  ])
    await expect
      .poll(async () => {
        const { y, height } = (await part.boundingBox())!;
        return y >= 0 && y + height <= 400;
      })
      .toBe(true);
  expect(await holdsDrag(inquiry(page))).toEqual(HOLDS);
  // 자판 뒤까지 창과 같은 색이 화면을 덮고, 그 자리를 눌러도 닫히지 않는다
  await expect.poll(async () => (await inquiry(page).boundingBox())!.height).toBe(400);
  const [surface, color] = await page
    .locator("[data-slot=dialog-overlay]")
    .evaluate((el) => [el.getBoundingClientRect().toJSON(), getComputedStyle(el).backgroundColor] as const);
  expect(surface).toMatchObject({ x: 0, y: 0, width: 390, height: 844 });
  expect(color).toBe(await inquiry(page).evaluate((el) => getComputedStyle(el).backgroundColor));
  await page.touchscreen.tap(195, 700);
  await page.waitForTimeout(300);
  await expect(inquiry(page)).toBeVisible();
  await context.close();
});

for (const [width, height] of [
  [390, 844],
  [820, 1180], // 메뉴가 뜨는 태블릿에도 자판이 있다
] as const) {
  test(`${width}×${height} 에서 문의하기를 누른 그 순간 내용 칸이 초점을 받아 지키고, 닫으면 프로필 버튼으로 돌아간다`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await signInAs(page, "demo-reader-10");
    await page.goto("/awards");
    const profile = page.getByRole("button", { name: "프로필 메뉴" });
    await profile.tap();
    const item = page.getByRole("dialog", { name: "프로필 메뉴" }).getByRole("button", { name: "문의하기" });
    await expect(item).toBeVisible();
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      const log: string[] = [];
      Object.assign(window, { log });
      let clicked = false; // 그 전에 누른 항목이 받는 초점은 적지 않는다
      let clicking = false;
      document.addEventListener(
        "click",
        () => {
          clicked = clicking = true;
          setTimeout(() => (clicking = false));
        },
        true,
      );
      // iOS 는 누른 것을 처리하는 동안 받은 초점에만 자판을 올린다
      document.addEventListener("focusin", ({ target }) => {
        if (!clicked) return;
        const el = target as HTMLElement;
        log.push(`${el.ariaLabel ?? el.tagName}${clicking ? " 누르는 중" : ""}`);
      });
    });
    const log = () => page.evaluate(() => (window as unknown as { log: string[] }).log);
    await item.tap();
    await expect(content(page)).toBeFocused();
    await page.keyboard.type("바로 쓰기");
    // 메뉴가 다 닫힌 뒤에도 초점은 한 번도 옮겨 가지 않았다
    await page.waitForTimeout(700);
    await expect(page.getByRole("dialog", { name: "프로필 메뉴" })).toHaveCount(0);
    expect(await log()).toEqual(["내용 누르는 중"]);
    await expect(content(page)).toHaveValue("바로 쓰기");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    await content(page).fill("");
    await inquiry(page).getByRole("button", { name: "닫기" }).tap();
    await expect(inquiry(page)).toHaveCount(0);
    await expect(profile).toBeFocused();
    // 메뉴를 그냥 닫을 때도 돌아온다
    await profile.tap();
    await expect(item).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(item).toHaveCount(0);
    await expect(profile).toBeFocused();
    await context.close();
  });
}

/** 프레임마다 세 단계의 진하기와 입력칸의 높이를 적는다 */
const watchSteps = (page: Page) =>
  page.evaluate(() => {
    const seen: { t: number; steps: number[]; height: number }[] = [];
    Object.assign(window, { seen });
    const look = (t: number) => {
      const steps = [1, 2, 3].map((n) => document.querySelector(`[role=dialog] [data-step="${n}"]`));
      if (steps.every((el) => el !== null))
        seen.push({
          t,
          steps: steps.map((el) => Number(getComputedStyle(el).opacity)),
          height: (steps[1] as HTMLElement).offsetHeight,
        });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
const watchedSteps = (page: Page) =>
  page.evaluate(() => (window as unknown as { seen: { t: number; steps: number[]; height: number }[] }).seen);

test.describe("휴대폰에서 차례로 나타난다", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  for (const keyboard of [true, false])
    test(
      keyboard ? "자판이 다 올라온 뒤에 입력칸이 나타난다" : "자판이 없어도 오래 비어 있지 않다",
      async ({ page }) => {
        await signInAs(page, "demo-reader-11");
        await page.goto("/awards");
        await page.getByRole("button", { name: "프로필 메뉴" }).tap();
        await page.waitForTimeout(400);
        await watchSteps(page);
        await page.evaluate((keyboard) => {
          if (!keyboard) return;
          // 누른 뒤 100ms 부터 250ms 동안 자판이 올라온다
          document.addEventListener(
            "click",
            () =>
              [812, 700, 610, 540, 508].forEach((height, i) =>
                setTimeout(
                  () => {
                    const view = window.visualViewport!;
                    Object.defineProperty(view, "height", { value: height, configurable: true });
                    view.dispatchEvent(new Event("resize"));
                  },
                  100 + i * 62,
                ),
              ),
            { once: true, capture: true },
          );
        }, keyboard);
        await page.getByRole("dialog").getByRole("button", { name: "문의하기" }).tap();
        await page.keyboard.type("기다리는 동안");
        await page.mouse.click(195, 700); // 아직 보이지 않는 곳을 눌러도 초점을 잃지 않는다
        await expect(content(page)).toBeFocused();
        await expect
          .poll(async () => (await watchedSteps(page)).at(-1)?.steps, { timeout: 5000 })
          .toEqual([1, 1, 1]);
        await expect(content(page)).toHaveValue("기다리는 동안");
        const seen = await watchedSteps(page);
        expect(seen.every(({ steps: [a, b, c] }) => a! >= b! && b! >= c!)).toBe(true);
        const shown = seen.filter(({ steps }) => steps[1]! > 0);
        expect(new Set(shown.map(({ height }) => height)).size).toBe(1);
        if (keyboard) expect(shown[0]!.height).toBeLessThan(seen[0]!.height);
        else expect(shown[0]!.t - seen[0]!.t).toBeLessThan(900);
      },
    );

  test("동작 줄이기에서는 한 번에 나타난다", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signInAs(page, "demo-reader-11");
    await page.goto("/awards");
    await page.getByRole("button", { name: "프로필 메뉴" }).tap();
    await watchSteps(page);
    await page.getByRole("dialog").getByRole("button", { name: "문의하기" }).tap();
    await expect(content(page)).toBeFocused();
    await page.waitForTimeout(100);
    expect((await watchedSteps(page)).every(({ steps }) => steps.every((step) => step === 1))).toBe(true);
  });
});

test("메모와 같은 박자로 나타나고, 여닫기를 연타해도 끝에는 다 보인다", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /시작하기/ }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.waitForTimeout(1200);
  /** 단계마다의 [앞 단계보다 늦은 시간, 길이, 곡선] */
  const beat = () =>
    page.evaluate(() => {
      const steps = [1, 2, 3].map((n) => {
        const el = document.querySelector(`[role=dialog] [data-step="${n}"]`)!;
        const { delay, duration, easing } = el.getAnimations()[0]!.effect!.getTiming();
        // 스타일로 쓴 곡선은 cubic-bezier 로 읽히기도 한다
        return {
          delay: delay!,
          duration,
          easing: easing!.replace("cubic-bezier(0, 0, 0.58, 1)", "ease-out"),
        };
      });
      return steps.map((step) => ({ ...step, delay: Math.round(step.delay - steps[0]!.delay) }));
    });
  await page.getByRole("listbox").focus();
  await page.keyboard.press("Enter");
  const memo = await beat();
  await page.waitForTimeout(1200);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await open(page);
  const inquiryBeat = await beat();
  inquiryBeat.forEach((step, i) => {
    expect(step.duration).toBe(memo[i]!.duration);
    expect(step.easing).toBe(memo[i]!.easing);
    expect(Math.abs(step.delay - memo[i]!.delay)).toBeLessThanOrEqual(20);
  });
  for (const wait of [40, 200, 350]) {
    await page.waitForTimeout(wait);
    await page.keyboard.press("Escape");
    await expect(inquiry(page)).toHaveCount(0);
    await open(page);
  }
  for (const part of await inquiry(page).locator("[data-step]").all())
    await expect(part).toHaveCSS("opacity", "1");
});

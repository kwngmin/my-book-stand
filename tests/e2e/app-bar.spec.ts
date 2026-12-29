import { expect, test, type Page } from "@playwright/test";

const actAs = (page: Page, user: string) =>
  page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "화면" }).getByRole("link", { name });
const profile = (page: Page) =>
  page.getByRole("button", { name: /프로필 메뉴$|^프로필$/ }).filter({ visible: true });

test("서버가 느려도 화면을 오가는 내내 프로필 버튼이 같은 자리에 그대로 있다", async ({ page }) => {
  await actAs(page, "demo-reader-2");
  await page.goto("/support");
  await expect(profile(page)).toBeVisible();

  await page.route("**/*", async (route) => {
    if (route.request().headers()["rsc"]) await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue().catch(() => {});
  });
  // 처음의 버튼이 프레임마다 화면에 있는지, 움직이지 않았는지 본다. 새로 그린 버튼은 처음의 것이 아니다
  await page.evaluate(() => {
    const button = document.querySelector<HTMLElement>('header button[aria-label$="프로필 메뉴"]')!;
    const place = (el: HTMLElement) => {
      const { x, y, width } = el.getBoundingClientRect();
      return [el.isConnected && el.checkVisibility({ opacityProperty: true }), x, y, width].join();
    };
    const first = place(button);
    const seen = { frames: 0, broken: [] as string[] };
    const watch = () => {
      seen.frames++;
      const now = place(button);
      if (now !== first) seen.broken.push(`${window.location.pathname} ${now}`);
      requestAnimationFrame(watch);
    };
    watch();
    Object.assign(window, { seen });
  });

  const arrived = (path: RegExp) => expect(page).toHaveURL(path);
  await tab(page, "어워드").click();
  await arrived(/\/rank/);
  await expect(page.locator("[data-ranking]:visible")).toBeVisible();
  await tab(page, "기록부").click();
  await arrived(/\/s\//);
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("기록부");
  await tab(page, "내 서재").click();
  await arrived(/view=library/);
  await tab(page, "어워드").click();
  await arrived(/\/rank/);
  await expect(page.locator("[data-ranking]:visible")).toBeVisible();
  // 화면은 기다리지 않고 뜬다. 뒤늦게 오는 답까지 지켜본다
  await page.waitForTimeout(1000);

  const seen = await page.evaluate(
    () => (window as unknown as { seen: { frames: number; broken: string[] } }).seen,
  );
  expect(seen.frames).toBeGreaterThan(60);
  expect(seen.broken).toEqual([]);
});

test("다른 탭에서 로그아웃하거나 계정을 바꾸면 다음 화면의 앱바에 바로 나온다", async ({ page }) => {
  await actAs(page, "demo-reader-3");
  await page.goto("/rank");
  await expect(profile(page)).toHaveAccessibleName(/님의 프로필 메뉴$|익명.*프로필 메뉴$/);
  const before = await profile(page).textContent();
  await page.context().clearCookies();
  await tab(page, "더 보기").click();
  await expect(page).toHaveURL(/\/support/);
  await tab(page, "어워드").click();
  await expect(profile(page)).not.toHaveText(before!);
  await expect(page.getByRole("button", { name: "책 추가", exact: true })).toHaveCount(0);
  // 옮길 때마다 보는 사람을 묻는다. 그 답을 받은 뒤에 계정을 바꾼다
  await page.waitForLoadState("networkidle");

  await actAs(page, "demo-reader-1"); // 닉네임이 "책 읽는 고양이"
  await tab(page, "더 보기").click();
  await expect(page).toHaveURL(/\/support/);
  await tab(page, "어워드").click();
  await expect(profile(page)).toContainText("책 읽는 고양이");
});

test("프로필 메뉴를 연 채로 뒤로 가면 메뉴가 닫힌다", async ({ page }) => {
  await actAs(page, "demo-reader-4");
  await page.goto("/rank");
  await tab(page, "기록부").click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await profile(page).click();
  const menu = page.getByRole("dialog", { name: /프로필 메뉴$/ });
  await expect(menu).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/rank/);
  await expect(menu).toHaveCount(0);
});

for (const [name, start, button] of [
  ["연도", "어워드", /연도 고르기$/],
  ["정렬", "내 서재", /^정렬하기$/],
] as const)
  test(`${name} 메뉴를 연 채로 뒤로 갔다가 다시 와도 메뉴가 나타나지 않고 초점도 가져가지 않는다`, async ({
    page,
  }) => {
    await actAs(page, "demo-reader-4");
    await page.goto("/");
    await expect(page.getByRole("listbox")).toBeVisible();
    await tab(page, start).click();
    await expect(page.getByRole("heading", { level: 1, name: start })).toBeVisible();
    const opener = page.getByRole("button", { name: button });
    await opener.click();
    await expect(page.getByRole("menuitemradio").first()).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("listbox")).toBeVisible();
    // 한순간 나타나는 것도 놓치지 않게 프레임마다 본다
    await page.evaluate(() => {
      const seen: string[] = [];
      Object.assign(window, { seen });
      const look = () => {
        if (document.querySelector("[role=menu]")?.checkVisibility()) seen.push("메뉴");
        if (document.activeElement?.closest("[role=menu]")) seen.push("초점");
        requestAnimationFrame(look);
      };
      look();
    });
    await page.goForward();
    await expect(opener).toBeVisible();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([]);
    await expect(opener).toHaveCount(1);
    await opener.click();
    await expect(page.getByRole("menuitemradio").first()).toBeVisible();
  });

test("로고의 베타 뱃지는 다섯 언어 모두 언어 · 프로필 버튼, 출처 문구와 겹치지 않는다", async ({ page }) => {
  test.setTimeout(40_000);
  // 예시 데이터의 문구는 짧다. 실제 서비스의 것으로 바꿔 놓고 잰다
  const NOTE = {
    ko: "도서 정보 제공: 예스24",
    en: "Book info by YES24",
    "zh-Hans": "图书信息提供：YES24",
    "zh-Hant": "書籍資訊提供：YES24",
    ja: "書籍情報提供: YES24",
  };
  const BETA = {
    ko: ["베타", "마이북스탠다드 베타 처음으로"],
    en: ["Beta", "MyBookStandard Beta home"],
    "zh-Hans": ["测试版", "MyBookStandard 测试版 首页"],
    "zh-Hant": ["測試版", "MyBookStandard 測試版 首頁"],
    ja: ["ベータ", "MyBookStandard ベータ ホーム"],
  };
  await actAs(page, "demo-reader-1");
  for (const [lang, [word, name]] of Object.entries(BETA)) {
    await page.context().addCookies([{ name: "lang", value: lang, url: "http://127.0.0.1:3113" }]);
    await page.goto("/support");
    await expect(page.getByRole("link", { name, exact: true })).toContainText(word!);
    await expect(page.locator("header button")).toHaveCount(3);
    for (const [width, height] of [
      [280, 653],
      [320, 568],
      [359, 740],
      [360, 740],
      [390, 844],
      [540, 400],
      [568, 320],
      [640, 800],
      [768, 1024],
      [844, 390],
      [1024, 768],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      const seen = await page.evaluate(
        (text) => {
          document.querySelector("footer p")!.textContent = text;
          document.querySelector("header button .truncate")!.textContent = "가나다라마바사아자차카타";
          const box = (el: Element) => el.getBoundingClientRect();
          const buttons = [...document.querySelectorAll("header button")].filter((el) =>
            el.checkVisibility(),
          );
          const profile = box(buttons.at(-1)!);
          const first = box(buttons[0]!);
          const beta = box(document.querySelector("[data-beta]")!);
          const bar = box(document.querySelector("header")!);
          const note = box(document.querySelector("footer p")!);
          return {
            clear: beta.right <= first.left && profile.right <= innerWidth,
            inside: beta.top >= bar.top && beta.bottom <= bar.bottom,
            note: note.top >= innerHeight - 90 && note.left >= 0 && note.right <= innerWidth,
            name: document.querySelector("header button .truncate")!.clientWidth,
          };
        },
        NOTE[lang as keyof typeof NOTE],
      );
      const where = `${lang} ${width}`;
      expect(seen, where).toMatchObject({ clear: true, inside: true, note: true });
      if (width >= 320) expect(seen.name, where).toBeGreaterThanOrEqual(40);
    }
  }
});

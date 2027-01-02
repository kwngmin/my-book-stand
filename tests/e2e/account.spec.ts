import { expect, test, type Locator, type Page } from "@playwright/test";
import { NICKNAME_EXAMPLES } from "../../src/i18n/messages/nickname-examples";

const actAs = (page: Page, id: string) =>
  page.context().addCookies([{ name: "mbs-demo-user", value: id, url: "http://127.0.0.1:3113" }]);
const openMenu = (page: Page) => page.getByRole("button", { name: /프로필 메뉴$/ }).click();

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
  await expect(page.getByRole("dialog").getByRole("listitem")).toHaveText([
    "내 정보",
    "문의하기",
    "로그아웃",
  ]);
  await page
    .getByRole("dialog", { name: /프로필 메뉴$/ })
    .getByRole("button", { name: "로그아웃" })
    .click();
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
    const menu = page.getByRole("dialog", { name: "프로필 메뉴" });
    const [download, inquiry, info, out] = ["엑셀 파일 내려받기", "문의하기", "내 정보", "로그아웃"].map(
      (name) => menu.getByRole("button", { name, exact: true }),
    );
    // 열면 첫 버튼에 서고, 화살표와 Tab 어느 쪽으로도 옮겨 다닌다
    await expect(download!).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(out!).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(inquiry!).toBeFocused();
    await page.keyboard.press("Home");
    await expect(download!).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(info!).toBeFocused();
    await page.keyboard.press("Enter");
  };
  await open();
  const dialog = page.getByRole("dialog", { name: "내 정보" });
  await expect(dialog.getByText(/^\d{4}년 \d+월 \d+일$/)).toBeVisible();
  // 선 위에는 닉네임 · 로그인 · 가입일, 아래에는 탈퇴하기만 있다
  await expect(dialog.locator("dl > div")).toHaveText([/^로그인카카오$/, /^가입일\d{4}년/]);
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
  await expect(page.getByRole("alertdialog")).toContainText("마이게임스탠드");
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

test("내 정보는 서버를 기다리지 않고, 연결이 끊겨도 첫 프레임부터 값이 다 있다", async ({ page }) => {
  await actAs(page, "demo-reader-1"); // 닉네임이 "책 읽는 고양이"
  await page.goto("/support");
  await page.waitForLoadState("networkidle");
  await page.route("**/*", (route) => route.abort());
  let asked = 0;
  page.on("request", () => asked++);
  await openMenu(page);
  asked = 0;
  // 창이 문서에 들어온 그 순간의 모습을 적는다
  await page.evaluate(() => {
    new MutationObserver((_, observer) => {
      const input = document.querySelector<HTMLInputElement>("#nickname");
      if (!input) return;
      observer.disconnect();
      const dialog = input.closest("[role=dialog]")!;
      const bones = dialog.querySelectorAll("[data-skeleton], [aria-busy=true]").length;
      Object.assign(window, { first: [input.value, dialog.querySelector("dl")!.textContent, bones] });
    }).observe(document.body, { childList: true, subtree: true });
  });
  await page
    .getByRole("dialog", { name: /프로필 메뉴$/ })
    .getByRole("button", { name: "내 정보" })
    .click();
  await expect(page.getByRole("dialog", { name: "내 정보" })).toBeVisible();
  const first = await page.evaluate(() => (window as unknown as { first: unknown[] }).first);
  expect(first).toEqual([
    "책 읽는 고양이",
    expect.stringMatching(/^로그인카카오가입일\d{4}년 \d+월 \d+일$/),
    0,
  ]);
  expect(asked).toBe(0);
});

test("닉네임이 비어 있으면 예시가 보인다. 열려 있는 동안은 그대로이고 열 때마다 새로 고른다", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  await actAs(page, "demo-reader-9");
  await page.goto("/support");
  await page.waitForLoadState("networkidle");
  const dialog = page.getByRole("dialog", { name: "내 정보" });
  const input = dialog.getByLabel("닉네임", { exact: true });
  const shown = new Set<string>();
  for (let i = 0; i < 8; i++) {
    await openMenu(page);
    await page
      .getByRole("dialog", { name: /프로필 메뉴$/ })
      .getByRole("button", { name: "내 정보" })
      .click();
    const example = (await input.getAttribute("placeholder"))!;
    expect(NICKNAME_EXAMPLES.ko).toContain(example);
    shown.add(example);
    // 적었다 지우고, 틀린 것을 보내도 그대로다. 예시는 저장하지 않는다
    await input.fill("   ");
    await page.keyboard.press("Enter");
    await expect(dialog.getByText("입력해 주세요")).toBeVisible();
    await input.fill("");
    await expect(input).toHaveAttribute("placeholder", example);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  }
  expect(shown.size).toBeGreaterThan(1);
  await expect(page.locator("header")).toContainText("익명의 사용자");
  expect(errors).toEqual([]);
});

test("한 탭에서 바꾼 닉네임은 같은 사람의 다른 탭에도 바로 나온다", async ({ page, context }) => {
  await actAs(page, "demo-reader-10");
  const other = await context.newPage();
  for (const tab of [page, other]) {
    await tab.goto("/support");
    await tab.waitForLoadState("networkidle");
  }
  for (const [from, to, name] of [
    [page, other, "첫 이름"],
    [other, page, "둘째 이름"],
  ] as const) {
    await openMenu(from);
    await from
      .getByRole("dialog", { name: /프로필 메뉴$/ })
      .getByRole("button", { name: "내 정보" })
      .click();
    await from.getByLabel("닉네임", { exact: true }).fill(name);
    await from.keyboard.press("Enter");
    await expect(from.locator("header")).toContainText(name);
    await expect(to.locator("header")).toContainText(name);
    await from.keyboard.press("Escape");
    await openMenu(to);
    await to
      .getByRole("dialog", { name: /프로필 메뉴$/ })
      .getByRole("button", { name: "내 정보" })
      .click();
    await expect(to.getByLabel("닉네임", { exact: true })).toHaveValue(name);
    await to.keyboard.press("Escape");
    await expect(to.getByRole("dialog")).toHaveCount(0);
  }
});

test("로그아웃하고 다른 계정으로 들어오면 앞사람의 닉네임이 한 프레임도 보이지 않는다", async ({ page }) => {
  await actAs(page, "demo-reader-1");
  // 문서가 바뀌어도 프레임마다 본 앱바와 내 정보를 모은다
  const seen: string[] = [];
  await page.exposeFunction("note", (text: string) => void seen.push(text));
  await page.addInitScript(() => {
    let last = "";
    const look = () => {
      const button = document.querySelector("header button[aria-label$='프로필 메뉴']")?.textContent ?? "";
      const text = `${button}|${document.querySelector<HTMLInputElement>("#nickname")?.value ?? ""}`;
      if (text !== last) (window as unknown as { note: (text: string) => void }).note((last = text));
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto("/support");
  await page.waitForLoadState("networkidle");
  await openMenu(page);
  await page
    .getByRole("dialog", { name: /프로필 메뉴$/ })
    .getByRole("button", { name: "로그아웃" })
    .click();
  await page.waitForURL(/\/login/);
  await page.waitForLoadState("networkidle");
  expect(seen.join()).toContain("책 읽는 고양이");
  seen.length = 0;
  await page.getByRole("button", { name: /시작하기/ }).click(); // demo-me
  await page.waitForURL(/\/s\//);
  await openMenu(page);
  await page
    .getByRole("dialog", { name: /프로필 메뉴$/ })
    .getByRole("button", { name: "내 정보" })
    .click();
  await expect(page.getByRole("dialog", { name: "내 정보" })).toBeVisible();
  await page.waitForTimeout(300);
  expect(seen.length).toBeGreaterThan(0);
  expect(seen.join()).not.toContain("책 읽는 고양이");
});

test("내 정보의 두 값은 같은 세로선에서 시작하고, 다섯 언어와 좁은 화면, 큰 글자에서도 겹치거나 잘리지 않는다", async ({
  page,
}) => {
  await actAs(page, "demo-reader-1");
  for (const lang of ["ko", "en", "zh-Hans", "zh-Hant", "ja"]) {
    await page.context().addCookies([{ name: "lang", value: lang, url: "http://127.0.0.1:3113" }]);
    await page.setViewportSize({ width: 280, height: 653 });
    await page.goto("/support");
    await page.waitForLoadState("networkidle");
    await page.locator("header button").last().click();
    await page.locator("[role=dialog] li button").first().click();
    await expect(page.locator("#nickname")).toBeVisible();
    await page.waitForTimeout(300); // 창이 커지는 움직임이 끝난 뒤에 잰다
    for (const [width, size] of [
      [280, "100%"],
      [280, "200%"],
      [390, "100%"],
    ] as const) {
      await page.setViewportSize({ width, height: 653 });
      const rows = await page.locator("dl").evaluate((dl, size) => {
        document.documentElement.style.fontSize = size;
        const area = dl.getBoundingClientRect();
        return [...dl.children].map((row) => {
          const [dt, dd] = [...row.children].map((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            return range.getBoundingClientRect();
          });
          const line = parseFloat(getComputedStyle(row.children[1]!).lineHeight);
          const icon = row.querySelector("[aria-hidden]")?.getBoundingClientRect();
          return {
            label: dt!.right,
            value: dd!.left,
            end: dd!.right,
            max: area.right,
            icon,
            line,
            row: row.children[1]!.clientHeight,
          };
        });
      }, size);
      const where = `${lang} ${width} ${size}`;
      expect(rows, where).toHaveLength(2);
      const [login, joined] = rows as [(typeof rows)[0], (typeof rows)[0]];
      expect(login.value, where).toBeCloseTo(joined.value, 0);
      expect(login.icon!.left, where).toBeCloseTo(login.value, 0);
      expect(login.row, where).toBeCloseTo(login.line, 0);
      for (const { label, value, end, max } of rows) {
        expect(value - label, where).toBeGreaterThanOrEqual(15);
        expect(end, where).toBeLessThanOrEqual(max + 0.5);
      }
    }
  }
});

for (const motion of ["no-preference", "reduce"] as const)
  test(`닉네임의 결과 글은 자리를 열며 나타나고, 두 줄이어도 겹치거나 잘리지 않는다 (동작 줄이기 ${motion})`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: motion });
    for (const lang of ["ko", "en", "zh-Hans", "zh-Hant", "ja"]) {
      for (const [width, size] of [
        [280, "100%"],
        [280, "200%"],
        [1440, "100%"],
      ] as const) {
        const where = `${lang} ${width} ${size}`;
        await actAs(page, "demo-reader-1");
        await page.context().addCookies([{ name: "lang", value: lang, url: "http://127.0.0.1:3113" }]);
        await page.setViewportSize({ width, height: 800 });
        await page.goto("/support");
        await page.waitForLoadState("networkidle");
        await page.evaluate((size) => (document.documentElement.style.fontSize = size), size);
        await page.locator("header button").last().click();
        await page.locator("[role=dialog] li button").first().click();
        const input = page.locator("#nickname");
        await expect(input).toBeVisible();
        await page.waitForTimeout(300);
        const look = () =>
          page.evaluate(() => {
            const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
            const note = document.querySelector("#nickname-result")!;
            // 버튼이 아랫줄로 내려가면 버튼 아래부터 잰다
            const bottom = Math.max(box("#nickname").bottom, box("form button[type=submit]").bottom);
            const clip = note.parentElement!.getBoundingClientRect();
            return {
              gap: box("dl").top - bottom,
              clip: clip.height,
              text: note.getBoundingClientRect().height,
              wide: note.scrollWidth > note.clientWidth,
            };
          });
        const closed = await look();
        expect(closed.gap, where).toBeCloseTo(size === "100%" ? 24 : 48, 0);

        // 로그인이 풀렸다는 가장 긴 글을 받는다
        await input.fill("새 이름");
        await page.context().clearCookies({ name: "mbs-demo-user" });
        await page.evaluate(() => {
          // 큰 글자에서는 창이 화면을 다 써 안에서 구르므로, 창이 아니라 열리는 자리의 높이를 적는다
          const heights: number[] = [];
          Object.assign(window, { heights });
          const slot = document.querySelector("#nickname-result")!.parentElement!;
          const frame = () => {
            const { height } = slot.getBoundingClientRect();
            if (heights.at(-1) !== height) heights.push(height);
            requestAnimationFrame(frame);
          };
          frame();
        });
        await page.keyboard.press("Enter");
        await expect(page.locator("#nickname-result")).toBeVisible();
        await page.waitForTimeout(350);
        const opened = await look();
        expect(opened.clip, where).toBeCloseTo(opened.text, 0);
        expect(opened.wide, where).toBe(false);
        expect(opened.gap, where).toBeCloseTo(closed.gap + opened.text, 0);
        const heights = await page.evaluate(() => (window as unknown as { heights: number[] }).heights);
        expect(heights, where).toEqual(heights.toSorted((a, b) => a - b));
        if (motion === "reduce") expect(heights.length, where).toBe(2);
        else expect(heights.length, where).toBeGreaterThan(4);

        await input.fill("다른 이름");
        await expect(page.locator("#nickname-result")).toBeHidden();
        await expect.poll(async () => (await look()).gap, where).toBeCloseTo(closed.gap, 0);
      }
    }
  });

for (const lang of ["ko", "en", "zh-Hans", "zh-Hant", "ja"])
  test(`${lang} 프로필 메뉴는 내려받기, 내 정보 · 문의하기, (휴대폰에서만) 언어 · 화면모드, 로그아웃이 구분선으로 나뉘고 잘리지 않는다`, async ({
    page,
  }) => {
    await actAs(page, "demo-reader-1");
    await page.context().addCookies([{ name: "lang", value: lang, url: "http://127.0.0.1:3113" }]);
    await page.goto("/support");
    await page.waitForLoadState("networkidle");
    for (const [width, size] of [
      [280, "100%"],
      [280, "200%"],
      [1440, "100%"],
      [1440, "200%"],
    ] as const) {
      const where = `${lang} ${width} ${size}`;
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), size);
      await page.locator("header button").last().click();
      const body = page.locator("[data-menu-body]");
      await page.waitForTimeout(400);
      const seen = await body.evaluate((el) => ({
        order: [...el.querySelectorAll("section button, section p, hr, li")]
          .map((part) => part.tagName)
          .join(" "),
        wide: el.scrollWidth > el.clientWidth,
        cut: [...el.querySelectorAll("li > *, button, section p")].filter(
          (part) => part.scrollWidth > part.clientWidth,
        ).length,
        named: Boolean(el.querySelector("section")!.getAttribute("aria-label")),
        // 버튼과 설명의 자리, 구분선, 아이콘의 왼쪽 끝
        lefts: [
          ...new Set(
            [...el.querySelectorAll("section p, section button, hr, li svg")].map((part) =>
              Math.round(part.getBoundingClientRect().left),
            ),
          ),
        ],
        low: Math.min(
          ...[...el.querySelectorAll("li > *")].map((part) => part.getBoundingClientRect().height),
        ),
      }));
      expect(seen.order, where).toBe(
        width === 280 ? "BUTTON P HR LI LI HR LI LI HR LI" : "BUTTON P HR LI LI HR LI",
      );
      expect([seen.wide, seen.cut], where).toEqual([false, 0]);
      expect(seen.named, where).toBe(true);
      expect(seen.lefts, where).toHaveLength(1);
      expect(seen.low, where).toBeGreaterThanOrEqual(width === 280 ? 48 : 44);
      await page.keyboard.press("Escape");
      await expect(body).toHaveCount(0);
    }
  });

test("로그인하지 않은 메뉴에는 문의하기 없이 로그인만 있고, 휴대폰에서는 언어 · 화면모드가 더 있다", async ({
  page,
}) => {
  await page.goto("/awards");
  await openMenu(page);
  const parts = page.locator("[data-menu-body]").locator("h3, hr, li");
  await expect(parts).toHaveText(["로그인"]);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await openMenu(page);
  await expect(parts).toHaveText(["로그인", "", "언어", "화면모드"]);
});

const openLeaving = async (page: Page, user: string) => {
  await page.goto("/login");
  await actAs(page, user);
  await page.goto("/support");
  await openMenu(page);
  await page.getByRole("dialog").getByRole("button", { name: "내 정보" }).click();
  await page.getByRole("dialog", { name: "내 정보" }).getByRole("button", { name: "탈퇴하기" }).click();
  const asking = page.getByRole("alertdialog");
  await expect(asking).toBeVisible();
  return { asking, leave: asking.getByRole("button", { name: "탈퇴하기" }) };
};

test("이유를 고르기 전에는 탈퇴할 수 없고, 키보드로 골라 탈퇴한다. 다시 열면 고른 것이 없다", async ({
  page,
}) => {
  const { asking, leave } = await openLeaving(page, "demo-reader-20");
  const reasons = asking.getByRole("radiogroup", { name: "탈퇴하는 이유를 골라 주세요" }).getByRole("radio");
  await expect(reasons).toHaveCount(6);
  await expect(asking.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(leave).toBeDisabled();
  await expect(asking.getByRole("button", { name: "그대로 두기" })).toBeEnabled();
  await asking.getByText("찾는 책이 없어요").click();
  await expect(leave).toBeEnabled();
  await asking.getByRole("button", { name: "그대로 두기" }).click();
  await expect(asking).toHaveCount(0);

  await page.getByRole("dialog", { name: "내 정보" }).getByRole("button", { name: "탈퇴하기" }).click();
  await expect(asking.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(leave).toBeDisabled();
  await reasons.first().focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await expect(asking.getByRole("radio", { name: "쓰기 불편해요" })).toBeChecked();
  await leave.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/login\?bye=1$/);
});

for (const [width, height, zoom] of [
  [390, 844, 1],
  [320, 568, 1],
  [390, 600, 1],
  [844, 390, 1],
  [390, 844, 2],
  [390, 600, 2],
] as const)
  test(`${width}×${height} 글자 ${zoom * 100}% 에서 탈퇴 창의 이유와 버튼에 모두 닿고, 누르는 높이는 48px 이상이다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript((zoom) => {
      addEventListener("DOMContentLoaded", () => {
        document.documentElement.style.fontSize = `${zoom * 100}%`;
      });
    }, zoom);
    const { asking, leave } = await openLeaving(page, "demo-reader-21");
    const box = (await asking.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    for (const row of await asking.locator("label").all()) {
      await row.click();
      await expect(row.getByRole("radio")).toBeChecked();
      expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    }
    for (const button of [leave, asking.getByRole("button", { name: "그대로 두기" })]) {
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: 1 });
      await button.click({ trial: true });
    }
    expect(await asking.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  });

for (const scheme of ["dark", "light"] as const)
  test(`닉네임 칸은 선 없이 배경으로 보이고 초점은 배경으로, 강제 색상에서는 선으로 안다 (${scheme})`, async ({
    page,
  }) => {
    await actAs(page, "demo-reader-1");
    await page.context().addCookies([{ name: "theme", value: scheme, url: "http://127.0.0.1:3113" }]);
    await page.goto("/support");
    await openMenu(page);
    await page.getByRole("dialog").getByRole("button", { name: "내 정보" }).click();
    const input = page.locator("#nickname");
    const dialog = page.getByRole("dialog", { name: "내 정보" });
    const look = () =>
      input.evaluate((el) => {
        const { backgroundColor, borderTopColor, outlineColor, boxShadow } = getComputedStyle(el);
        return { backgroundColor, borderTopColor, outlineColor, boxShadow };
      });
    await expect(input).toBeFocused();
    await input.blur();
    const rest = await look();
    await dialog.getByRole("button", { name: "닫기" }).focus();
    await page.keyboard.press("Shift+Tab");
    await input.focus();
    const focused = await look();
    const clear = "rgba(0, 0, 0, 0)";
    for (const { borderTopColor, outlineColor, boxShadow } of [rest, focused])
      expect([borderTopColor, outlineColor, boxShadow]).toEqual([clear, clear, "none"]);
    const base = await dialog.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(new Set([base, rest.backgroundColor, focused.backgroundColor]).size).toBe(3);

    // 탈퇴하기의 글자는 위의 선과 버튼의 오른쪽 끝에 맞고, 누르는 자리는 48px 이다
    await page.waitForTimeout(200);
    const at = await dialog.evaluate((el) => {
      const leave = el.querySelector("button.text-destructive")!;
      const range = document.createRange();
      range.selectNodeContents(leave);
      const right = (part: Element | Range) => part.getBoundingClientRect().right;
      return {
        text: right(range),
        line: right(leave.parentElement!),
        change: right(el.querySelector("[type=submit]")!),
        touch: parseFloat(getComputedStyle(leave, "::after").height),
      };
    });
    expect(at.text).toBeCloseTo(at.line, 0);
    expect(at.text).toBeCloseTo(at.change, 0);
    expect(at.touch).toBeGreaterThanOrEqual(48);

    await page.emulateMedia({ forcedColors: "active" });
    expect((await look()).borderTopColor).not.toBe(clear);
  });

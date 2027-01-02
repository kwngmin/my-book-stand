import { expect, test, type Page } from "@playwright/test";
import { SAMPLE_BOOKS } from "../../src/features/intro/sample-books";
import { currentYear } from "./years";

const LANGUAGES = ["한국어", "English", "简体中文", "繁體中文", "日本語"];
/** 언어마다 화면에서 찾을 이름. 책장 · 내 서재 · 어워드 · 메뉴의 언어 */
const WORDS = {
  en: {
    stand: "Book Log",
    library: "My Library",
    awards: "Awards",
    pick: "Language",
    year: `${currentYear - 1}`,
  },
  "zh-Hans": {
    stand: "读书记录",
    library: "我的书房",
    awards: "榜单",
    pick: "语言",
    year: `${currentYear - 1}年`,
  },
  "zh-Hant": {
    stand: "讀書紀錄",
    library: "我的書房",
    awards: "排行榜",
    pick: "語言",
    year: `${currentYear - 1}年`,
  },
  ja: {
    stand: "読書記録",
    library: "マイ書斎",
    awards: "アワード",
    pick: "言語",
    year: `${currentYear - 1}年`,
  },
} as const;
type Lang = keyof typeof WORDS;

const speak = (page: Page, lang: string) =>
  page.context().addCookies([{ name: "lang", value: lang, url: "http://127.0.0.1:3113" }]);

/** 화면의 글과 상관없이 로그인한다 */
async function signIn(page: Page, query = "") {
  await page.goto("/login");
  await page.locator("main form button").click();
  await page.waitForURL(/\/s\//);
  if (query) await page.goto(new URL(page.url()).pathname + query);
  await expect(page.getByRole("option").first()).toBeVisible();
}
const profileButton = (page: Page) => page.locator("header button").filter({ visible: true }).last();
/** 휴대폰이 아닐 때 앱바에 있는 언어 버튼 */
const languageButton = (page: Page) => page.locator("header button").filter({ visible: true }).first();
/** 언어 고르기를 연다. 휴대폰에서는 프로필 메뉴의 "언어"(name 은 지금 언어로 적은 것)이고 창이, 그 밖에서는 앱바의 버튼이고 메뉴가 뜬다 */
async function openLanguages(page: Page, name = "언어") {
  if (page.viewportSize()!.width >= 640) {
    await languageButton(page).click();
    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitemradio")).toHaveText(LANGUAGES);
    return menu;
  }
  await profileButton(page).click();
  await page.locator("[data-menu-body]").getByRole("button", { name, exact: true }).click();
  const dialog = page.getByRole("dialog", { name, exact: true });
  await expect(dialog.locator("li button")).toHaveText(LANGUAGES);
  return dialog;
}
const selected = (page: Page) => page.locator("[role=option][aria-selected=true]");
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

test("고르지 않으면 브라우저의 언어와 상관없이 한국어다. 이상한 쿠키도 한국어로 본다", async ({
  browser,
}) => {
  const context = await browser.newContext({ locale: "ja-JP" });
  const page = await context.newPage();
  for (const lang of ["", "xx"]) {
    if (lang) await speak(page, lang);
    await page.goto("/awards");
    await expect(page.locator("html")).toHaveAttribute("lang", "ko");
    await expect(page).toHaveTitle("어워드 · 마이북스탠드");
  }
  await context.close();
});

test("첫 HTML 부터 고른 언어로 그리고, 그 언어의 문구만 보내며, 남의 캐시에 남지 않는다", async ({
  request,
}) => {
  const titles = {
    ko: "어워드 · 마이북스탠드",
    en: "Awards · MyBookStand",
    ja: "アワード · MyBookStand",
  };
  // 섞어서 잇달아 물어도 저마다의 언어로 온다
  for (const lang of ["ko", "en", "ja", "ko", "ja", "en"] as const) {
    const response = await request.get("/awards", { headers: { Cookie: `lang=${lang}` } });
    const html = await response.text();
    expect(html).toContain(`<html lang="${lang}"`);
    // 링크를 미리 보여 주는 앱은 head 의 제목만 읽는다
    expect(html.slice(0, html.indexOf("</head>"))).toContain(`<title>${titles[lang]}</title>`);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(html.includes("많이 읽은 책")).toBe(lang === "ko");
    expect(html.includes("よく読まれた本")).toBe(lang === "ja");
    expect(html).not.toContain("最多人");
  }
  // 브라우저가 받는 스크립트에는 어느 언어의 문구도 없다
  const html = await (
    await request.get("/s/dem2she2f2", { headers: { Cookie: "mbs-demo-user=demo-me" } })
  ).text();
  const scripts = [...new Set(html.match(/\/_next\/static\/chunks\/[\w.-]+\.js/g))];
  expect(scripts.length).toBeGreaterThan(3);
  for (const script of scripts)
    expect(await (await request.get(script)).text()).not.toMatch(
      /책 추가|添加图书|加入書籍|本を追加|Add books/,
    );
});

test("휴대폰에서 언어는 바텀시트로 뜨고, 다 닫힌 뒤에 바뀐다. 보던 연도와 책이 그대로고 새로고침해도 남는다", async ({
  browser,
}) => {
  const context = await browser.newContext(phone);
  const page = await context.newPage();
  await signIn(page, `?year=${currentYear - 1}`);
  await page.getByRole("listbox").focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await expect(selected(page)).toHaveAttribute("aria-posinset", "4");
  const book = await selected(page).elementHandle();
  const url = page.url();

  const sheet = await openLanguages(page);
  // 메뉴 시트가 다 내려간 뒤에 올라온다
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect
    .poll(async () => {
      const { x, y, width, height } = (await sheet.boundingBox())!;
      return [x, width, Math.round(y + height)];
    })
    .toEqual([0, 390, 844]);
  await expect(sheet.locator("[aria-current]")).toHaveText("한국어");
  for (const row of await sheet.locator("li button").all())
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(48);

  // 시트가 남아 있는 동안에는 글자가 바뀌지 않는다. 바뀌는 동안 책장이 비지 않는다
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    const look = () => {
      const { lang } = document.documentElement;
      if (
        lang !== "ko" &&
        document.querySelector("[role=dialog] [data-sheet-handle]")?.getClientRects().length
      )
        seen.push("시트가 닫히기 전에 바뀌었다");
      if (!document.querySelector("[role=option]")?.checkVisibility()) seen.push("책장이 비었다");
      if (lang === "ko" || seen.length < 1) requestAnimationFrame(look);
    };
    look();
  });
  await sheet.getByRole("button", { name: "English" }).tap();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(sheet).toHaveCount(0);
  await expect(page).toHaveTitle("Book log · MyBookStand");
  await expect(page.getByRole("button", { name: `${currentYear - 1}, choose year` })).toHaveText(
    `${currentYear - 1}`,
  );
  expect(page.url()).toBe(url);
  // 새로 그린 것이 아니라 같은 책이 그대로 펼쳐져 있다
  expect(await book!.evaluate((el) => el.isConnected && el.ariaSelected)).toBe("true");
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([]);
  await expect(profileButton(page)).toBeFocused();

  const cookie = (await context.cookies()).find(({ name }) => name === "lang")!;
  expect(cookie).toMatchObject({ value: "en", httpOnly: true, sameSite: "Lax", path: "/" });
  expect(cookie.expires).toBeGreaterThan(Date.now() / 1000 + 300 * 86_400);
  const html = await (await context.request.get(url)).text();
  expect(html).toContain('<html lang="en"');
  await page.reload();
  await expect(page.getByRole("button", { name: `${currentYear - 1}, choose year` })).toBeVisible();
  await context.close();
});

test("넓은 화면에서 언어는 메뉴로 뜨고, 내 서재의 정렬과 스크롤, 가려 둔 화면까지 이어진다", async ({
  page,
}) => {
  await signIn(page, `?year=${currentYear - 1}`);
  // 어워드와 책장을 모두 열어 둔다
  await page.getByRole("link", { name: "어워드" }).click();
  await page.waitForURL(/\/awards/);
  await page.getByRole("link", { name: "내 서재" }).click();
  await expect(page.locator("[data-library-book]").first()).toBeVisible();
  await page.getByRole("button", { name: "정렬하기" }).click();
  await page.getByRole("menuitemradio", { name: "제목순" }).click();
  await expect(page.locator("[data-library-book]").first()).toContainText("1984");
  const library = page.locator("[data-library]");
  await library.evaluate((el) => el.scrollTo({ top: 700 }));
  const rows = await page.locator("[data-library-book] .min-w-0 > [lang=ko]").allTextContents();

  const languages = await openLanguages(page);
  await expect(languages.locator("[aria-checked=true]")).toHaveText("한국어");
  // 고르지 않고 닫아도 초점은 누른 버튼으로 돌아온다
  await page.keyboard.press("Escape");
  await expect(languages).toHaveCount(0);
  await expect(languageButton(page)).toBeFocused();
  await (await openLanguages(page)).getByRole("menuitemradio", { name: "日本語" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { name: "マイ書斎" })).toBeVisible();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(languageButton(page)).toBeFocused();
  expect(await library.evaluate((el) => el.scrollTop)).toBe(700);
  // 아래의 줄은 나눠 그려, 그사이 더 있을 수 있다
  const after = await page.locator("[data-library-book] .min-w-0 > [lang=ko]").allTextContents();
  expect(after.slice(0, rows.length)).toEqual(rows);
  await page.getByRole("button", { name: "並べ替え" }).click();
  await expect(page.getByRole("menuitemradio", { name: "タイトル順" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);

  // 가려져 있던 화면도 함께 바뀌어 있다
  await page.getByRole("link", { name: "読書記録" }).click();
  await expect(page.locator("main button.bar-title").filter({ visible: true })).toHaveText(
    `${currentYear - 1}年`,
  );
  await page.getByRole("link", { name: "アワード" }).click();
  await expect(page.getByText(`${currentYear}年によく読まれた本`)).toBeVisible();
  await expect(page).toHaveTitle("アワード · MyBookStand");
  await expect(page.getByText("많이 읽은")).toHaveCount(0);

  // 되돌린다
  await (await openLanguages(page, "言語")).getByRole("menuitemradio", { name: "한국어" }).click();
  await expect(page.getByText(`${currentYear}년에 많이 읽은 책`)).toBeVisible();
});

test("바꾸지 못하면 알리고 쓰던 언어로 남는다. 서버의 오류 글도 고른 언어로 온다", async ({ page }) => {
  await signIn(page);
  await page.route("**/s/**", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await (await openLanguages(page)).getByRole("menuitemradio", { name: "English" }).click();
  await expect(page.getByText("연결이 끊겼습니다. 다시 시도해 주세요")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
  const again = await openLanguages(page);
  await expect(again.locator("[aria-checked=true]")).toHaveText("한국어");
  await page.unroute("**/s/**");
  await again.getByRole("menuitemradio", { name: "English" }).click();
  await page.getByRole("button", { name: "Add books" }).click();
  await page.getByRole("searchbox").fill("변신 4");
  await page.keyboard.press("Enter");
  await page.getByRole("list", { name: "Search results" }).getByRole("button").first().click();
  await page
    .getByRole("group", { name: `Add 1 book to ${currentYear}` })
    .getByRole("button")
    .last()
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(
    `You can't add more books to ${currentYear} (up to 100 books)`,
  );
});

for (const [name, options] of [
  ["휴대폰", phone],
  ["데스크톱", { viewport: { width: 1440, height: 900 } }],
] as const)
  test(`${name}의 로그인 화면에서 언어를 고르면 주소와 안내가 남고, 버튼은 앱바의 프로필 버튼과 같은 높이의 오른쪽 끝에 있다`, async ({
    browser,
  }) => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    const place = async (button: ReturnType<Page["locator"]>) => {
      const { x, y, width, height } = (await button.boundingBox())!;
      return { right: x + width, y, height };
    };
    await page.goto("/awards");
    const profile = page.locator("header button").filter({ visible: true }).last();
    await expect(profile).toBeVisible();
    const corner = await place(profile);

    const pick = async (button: string, language: string) => {
      await page.getByRole("button", { name: button }).click();
      const items = page.getByRole("menuitemradio").or(page.getByRole("dialog").locator("li button"));
      await expect(items).toHaveText(LANGUAGES);
      await items.filter({ hasText: language }).click();
      await expect(items).toHaveCount(0);
    };
    await page.goto("/login?error=1");
    await expect(page.getByRole("button", { name: "언어 고르기" })).toHaveAttribute(
      "aria-haspopup",
      name === "휴대폰" ? "dialog" : "menu",
    );
    // 넓은 화면의 앱바는 프로필 버튼의 끝을 본문의 끝(16px)에 맞춘다. 로그인 화면의 아이콘 버튼은 8px 다
    expect(await place(page.getByRole("button", { name: "언어 고르기" }))).toEqual({
      ...corner,
      right: corner.right + (name === "휴대폰" ? 0 : 8),
    });
    await pick("언어 고르기", "English");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("main").getByRole("alert")).toHaveText("Couldn't log in. Please try again");
    await expect(page).toHaveURL(/\/login\?error=1$/);
    await expect(page).toHaveTitle("Log in · MyBookStand");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("MyBookStand");

    await page.goto("/login?bye=1");
    await pick("Choose language", "日本語");
    await expect(page.locator("main").getByRole("status")).toHaveText(
      "退会しました。記録はすべて削除されました",
    );
    await expect(page).toHaveURL(/\/login\?bye=1$/);
    // 로그인한 뒤에도 고른 언어다
    await page.locator("main form button").click();
    await page.waitForURL(/\/s\//);
    await expect(page.getByRole("link", { name: "マイ書斎" })).toBeVisible();
    await context.close();
  });

/** 책 정보(lang="ko")와 사용자가 쓴 글을 빼고 남은 한국어, 그리고 화면이나 버튼 밖으로 넘친 글자 */
const flaws = (page: Page, ours: string[]) =>
  page.evaluate((ours) => {
    const korean = /[ㄱ-ㆎ가-힣]/;
    const strip = (text: string) => ours.reduce((left, each) => left.replaceAll(each, ""), text);
    const out: string[] = [];
    if (korean.test(document.title)) out.push(`제목: ${document.title}`);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node instanceof Element ? node : node.parentElement!;
      if (el.closest("script, style, [lang=ko]")) continue;
      if (node instanceof Element) {
        for (const name of ["aria-label", "title", "placeholder", "alt"])
          if (korean.test(strip(el.getAttribute(name) ?? ""))) out.push(`${name}: ${el.getAttribute(name)}`);
        continue;
      }
      const text = node.textContent!.trim();
      if (!text) continue;
      if (korean.test(strip(text))) out.push(`글: ${text}`);
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const inner = range.getBoundingClientRect();
      if (el.closest(".sr-only") || !inner.width || el.closest("option")) continue;
      const box = el.closest("button, a, [role^=menuitem], [role=dialog], [role=alertdialog]");
      const outer = box?.getBoundingClientRect() ?? { left: 0, right: innerWidth, top: -1e9, bottom: 1e9 };
      const inButton = box?.matches("button, a");
      if (
        inner.left < Math.max(0, outer.left) - 1 ||
        inner.right > Math.min(innerWidth, outer.right) + 1 ||
        (inButton && (inner.top < outer.top - 1 || inner.bottom > outer.bottom + 1))
      )
        out.push(`넘침: ${text}`);
    }
    if (document.documentElement.scrollWidth > innerWidth) out.push("화면이 옆으로 밀린다");
    return [...new Set(out)];
  }, ours);

for (const lang of Object.keys(WORDS) as Lang[])
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1440, 900],
  ] as const) {
    test(`${lang} ${width}×${height} 의 주요 화면에 한국어 문구가 남지 않고 글자가 넘치지 않는다`, async ({
      page,
      request,
    }) => {
      test.setTimeout(60_000);
      const words = WORDS[lang];
      await page.setViewportSize({ width, height });
      const { books } = (await (
        await request.get("/api/library/dem2she2f2", { headers: { Cookie: "mbs-demo-user=demo-me" } })
      ).json()) as {
        books: { title: string; author: string }[];
      };
      const ours = [...new Set(books.flatMap(({ title, author }) => [title, author]))]
        .concat("책마다 메모를 남길 수 있습니다", "마이북스탠드를 엽니다") // 공지는 적은 그대로 보인다
        .concat("예시", "책 읽는 사람") // 예시 닉네임. 뒤의 것은 다른 테스트가 바꾼 이름이다
        .concat("책 읽는 고양이", ...SAMPLE_BOOKS.map(({ title }) => title)) // 다른 예시 계정의 닉네임과 소개 화면의 예시 책
        .sort((a, b) => b.length - a.length);
      const check = async (where: string) => {
        await page.waitForTimeout(350); // 나타나는 움직임이 끝나기를 기다린다
        expect(await flaws(page, ours), where).toEqual([]);
      };
      const navigation = () =>
        page
          .locator("nav:has(> a[aria-current])")
          .evaluate((nav) => [nav.clientWidth, nav.clientHeight, nav.querySelectorAll("a").length].join("×"));
      await page.goto("/awards");
      const korean = await navigation();
      await speak(page, lang);

      await page.goto("/nope");
      await check("없는 주소");
      await page.goto("/login?error=1");
      await check("로그인 실패");
      await page.goto("/login?bye=1");
      await check("탈퇴한 뒤");
      await page.goto("/");
      await expect(page.getByRole("option").first()).toBeVisible();
      await check("소개");
      expect(await page.locator('meta[name="description"]').getAttribute("content")).not.toMatch(/[가-힣]/);
      await signIn(page, `?year=${currentYear - 1}`);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await check("독서기록부");
      expect(await navigation()).toBe(korean);
      // 로고와 버튼들은 한 줄에 겹치지 않고 선다
      const parts = await page
        .locator("header > a, header button")
        .filter({ visible: true })
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
      expect(parts).toHaveLength(width < 640 || height <= 480 ? 2 : 4);
      for (const [i, part] of parts.slice(1).entries())
        expect(part.x).toBeGreaterThanOrEqual(parts[i]!.x + parts[i]!.width);
      expect(new Set(parts.map((part) => Math.round(part.y + part.height / 2))).size).toBe(1);

      const popup = page.locator("[role=menu], [role=dialog], [role=alertdialog]").filter({ visible: true });
      const shut = async () => {
        await page.keyboard.press("Escape");
        await expect(popup).toHaveCount(0);
      };
      const profile = profileButton(page);
      const entry = (i: number) => popup.locator("li > *").nth(i);

      await openLanguages(page, words.pick);
      await check("언어");
      await shut();
      await page.locator("main button[aria-haspopup]").first().click();
      await expect(popup.or(page.getByRole("menu")).getByText(words.year).first()).toBeVisible();
      await check("연도");
      await shut();
      await page.locator("main button[aria-haspopup=dialog]").last().click();
      await check("목록");
      await page.locator("[data-remove]").first().click();
      await check("책 빼기 확인");
      await page.keyboard.press("Escape");
      await expect(popup).toHaveCount(1);
      await shut();
      await profile.click();
      await check("프로필");
      const status = popup.locator("section p[role=status]");
      const about = await status.innerText();
      await popup.locator("section button").first().click();
      await expect(status).not.toHaveText(about);
      await check("내려받기");
      await entry(0).click();
      await expect(page.locator("#nickname")).toBeVisible();
      await check("내 정보");
      await popup.locator("button.text-destructive").click();
      await check("탈퇴 확인");
      await page.keyboard.press("Escape");
      await expect(popup).toHaveCount(1);
      await shut();
      await profile.click();
      await entry(1).click();
      await page.locator("textarea").filter({ visible: true }).fill("x".repeat(1003));
      await check("문의하기");
      await page.keyboard.press("Escape");
      await check("문의 버리기 확인");
      await popup.last().getByRole("button").last().click();
      await expect(popup).toHaveCount(0);

      await page.getByRole("listbox").focus();
      await page.keyboard.press("Enter");
      await page.waitForTimeout(900);
      await check("메모");
      await page.keyboard.type("x");
      await page.keyboard.press("Escape");
      await check("메모 버리기 확인");
      await popup.last().getByRole("button").last().click();
      await expect(popup).toHaveCount(0);

      const add = page.locator("[data-fab]");
      await add.click();
      // 검색은 한 사람이 1분에 스무 번까지다. 한 크기에서만 찾아본다
      if (width === 390) {
        await page.getByRole("searchbox").fill("zzzz");
        await page.keyboard.press("Enter");
        await expect(popup.locator("p.text-center")).toBeVisible();
        await check("찾은 책이 없음");
        await page.getByRole("searchbox").fill("변신");
        await page.keyboard.press("Enter");
        await popup.locator("ul button").first().click();
      }
      await check("책 추가");
      await shut();

      await page.getByRole("link", { name: words.library }).click();
      await expect(page.locator("[data-library-book]").first()).toBeVisible();
      await check("내 서재");
      await page.locator("main button[aria-haspopup]").filter({ visible: true }).last().click();
      await check("정렬");
      await shut();
      await page.getByRole("link", { name: words.awards }).click();
      await expect(page.locator("[data-ranking] li").first()).toBeVisible();
      await check("어워드");
      await page.locator("[data-ranking] li button").first().click();
      await check("어워드에서 추가");
      await shut();
      await page.goto("/s/dem2reader");
      await expect(page.locator("main a").filter({ visible: true })).toBeVisible();
      await check("남의 주소");
      await page.goto("/support/nope");
      await expect(page.locator("main a").filter({ visible: true }).last()).toBeVisible();
      await check("없는 공지");
    });
  }

test("내비게이션의 이름은 다섯 언어 모두 어느 폭에서나 한 줄이고 버튼을 넘지 않는다", async ({ page }) => {
  const NAMES = {
    ko: ["독서기록부", "내 서재", "어워드", "더 보기"],
    en: ["Book Log", "My Library", "Awards", "More"],
    "zh-Hans": ["读书记录", "我的书房", "榜单", "更多"],
    "zh-Hant": ["讀書紀錄", "我的書房", "排行榜", "更多"],
    ja: ["読書記録", "マイ書斎", "アワード", "その他"],
  };
  await signIn(page);
  const mine = new URL(page.url()).pathname;
  const places: Record<string, unknown> = {};
  const visits = [mine, "/awards", "/s/dem2reader"];
  for (const [lang, names] of Object.entries(NAMES))
    for (const path of visits) {
      await speak(page, lang);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);
      const tabs = page.locator("nav a");
      await expect(tabs).toHaveText(names);
      for (const [width, height] of [
        [280, 653],
        [320, 568],
        [360, 740],
        [390, 844],
        [844, 390],
        [1440, 900],
      ] as const) {
        await page.setViewportSize({ width, height });
        // 이름이 달라져도 버튼은 움직이지 않는다
        const boxes = await tabs.evaluateAll((els) =>
          els.map((el) => JSON.stringify(el.getBoundingClientRect())),
        );
        expect(boxes, `${lang} ${path} ${width}`).toEqual((places[width] ??= boxes));
        const labels = await tabs.evaluateAll((els) =>
          els.map((el) => {
            const label = el.querySelector("[data-part=label]")!;
            const range = document.createRange();
            range.selectNodeContents(label);
            const [box, text] = [el.getBoundingClientRect(), range.getBoundingClientRect()];
            return {
              name: label.textContent,
              spare: Math.min(text.left - box.left, box.right - text.right),
              lines: Math.round(text.height / parseFloat(getComputedStyle(label).lineHeight)),
              inside: box.left >= 0 && box.right <= innerWidth,
            };
          }),
        );
        for (const { name, spare, lines, inside } of labels) {
          expect(spare, `${name} ${width}`).toBeGreaterThanOrEqual(0);
          expect([lines, inside], `${name} ${width}`).toEqual([1, true]);
        }
      }
    }
});

test("화면 글자는 그 언어의 기기 글꼴로, 책 제목은 한국어 글꼴로 쓴다", async ({ page }) => {
  const fontOf = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el) => getComputedStyle(el).fontFamily);
  await page.goto("/awards");
  const korean = await fontOf("body");
  const title = await fontOf("[data-ranking] h2");
  for (const [lang, font] of [
    ["en", "Apple SD Gothic Neo"],
    ["zh-Hans", "PingFang SC"],
    ["zh-Hant", "PingFang TC"],
    ["ja", "Hiragino Sans"],
  ] as const) {
    await speak(page, lang);
    await page.goto("/awards");
    expect(await fontOf("body")).toContain(font);
    expect(await fontOf("[data-ranking] h2")).toBe(title);
    expect(await fontOf("[data-ranking] p[lang=ko]")).toBe(korean);
  }
});

test("제목 줄은 다섯 언어 모두 좁은 화면에서도, 글자를 두 배로 키워도 한 줄에 다 들어간다", async ({
  page,
}) => {
  await signIn(page);
  const shelf = new URL(page.url()).pathname;
  for (const lang of ["ko", "en", "zh-Hans", "zh-Hant", "ja"]) {
    await speak(page, lang);
    for (const [path, width] of [shelf, `${shelf}?view=library`, "/awards"].flatMap((path) =>
      [280, 320, 390, 640, 1440].map((width) => [path, width] as const),
    )) {
      await page.setViewportSize({ width, height: 800 });
      if (width === 280) await page.goto(path);
      await expect(page.locator("main[aria-busy=true]").filter({ visible: true })).toHaveCount(0);
      for (const size of ["100%", "200%"]) {
        await page.evaluate((size) => (document.documentElement.style.fontSize = size), size);
        const where = `${lang} ${path} ${width} ${size}`;
        const h1 = page.getByRole("heading", { level: 1 }).filter({ visible: true });
        await expect(h1, where).toHaveCount(1);
        const parts = await page.evaluate(() => {
          const shown = (el: Element) => el.checkVisibility({ visibilityProperty: true });
          const title = [...document.querySelectorAll("main h1")].find(shown)!;
          const text = [...title.querySelectorAll("span"), title].filter((el) => shown(el) && el.textContent);
          const range = document.createRange();
          range.selectNodeContents(text[0]!);
          let row: Element = title;
          while (row.parentElement!.tagName !== "MAIN") row = row.parentElement!;
          const buttons = [...row.querySelectorAll("button")].filter(shown);
          // 휴대폰에서 연도만 보이는 화면의 이름은 낭독기에만 들린다. 연도는 버튼과 함께 잰다
          const names = title.getBoundingClientRect().width <= 1 ? [] : [range];
          return [...names, ...buttons].map((each) => {
            const { left, right, height } = each.getBoundingClientRect();
            return { left, right, height };
          });
        });
        for (const [i, part] of parts.entries()) {
          expect(part.left, where).toBeGreaterThanOrEqual(i ? parts[i - 1]!.right - 0.5 : 0);
          expect(part.right, where).toBeLessThanOrEqual(width);
        }
        expect(parts[0]!.height, where).toBeLessThan(60);
      }
    }
  }
});

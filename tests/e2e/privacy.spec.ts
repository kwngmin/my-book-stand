import { expect, test, type Page } from "@playwright/test";
import { PRIVACY_EFFECTIVE_DATE } from "../../src/features/privacy/PrivacyPolicy";

const TITLES = {
  ko: "개인정보처리방침",
  en: "Privacy Policy",
  "zh-Hans": "隐私政策",
  "zh-Hant": "隱私權政策",
  ja: "プライバシーポリシー",
};
const speak = (page: Page, lang: string, baseURL: string) =>
  page.context().addCookies([{ name: "lang", value: lang, url: baseURL }]);
/** 화면 밖으로 넘친 글자 */
const spilled = (page: Page) =>
  page.locator("main").evaluate((main) => {
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    const out: string[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.parentElement!.closest(".sr-only, thead")) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const { left, right } = range.getBoundingClientRect();
      if (left < 0 || right > innerWidth) out.push(node.textContent!);
    }
    if (document.documentElement.scrollWidth > innerWidth) out.push("화면이 옆으로 밀린다");
    return out;
  });

test("로그인하지 않아도 더 보기와 로그인, 소개 화면에서 방침으로 간다", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  for (const from of ["/support", "/login", "/"]) {
    await page.goto(from);
    await page.getByRole("link", { name: TITLES.ko }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toHaveText(TITLES.ko);
    await expect(page).toHaveTitle(`${TITLES.ko} · 마이북스탠다드`);
  }
  await expect(page.locator("article time").filter({ visible: true })).toHaveAttribute(
    "datetime",
    PRIVACY_EFFECTIVE_DATE,
  );
  await page.locator("main").getByRole("link", { name: "더 보기" }).click();
  await expect(page).toHaveURL(/\/support$/);
});

test("다른 언어에서는 제목과 링크를 옮기고, 본문이 한국어뿐임을 알린다", async ({ page, baseURL }) => {
  for (const [lang, title] of Object.entries(TITLES)) {
    await speak(page, lang, baseURL!);
    for (const from of ["/login", "/support", "/"]) {
      await page.goto(from);
      await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible();
    }
    await page.goto("/privacy");
    const article = page.locator("article").filter({ visible: true });
    await expect(article.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(article.locator("> [lang=ko] h2")).toHaveCount(11);
    const note = article.locator("> p");
    await expect(note).toHaveCount(lang === "ko" ? 0 : 1);
    if (lang !== "ko") expect(await note.textContent()).not.toMatch(/[가-힣]/);
  }
});

for (const width of [320, 390, 640, 768, 1440])
  test(`폭 ${width} 에서 방침의 표가 옆으로 넘치지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/privacy");
    await expect(page.getByRole("table")).toHaveCount(3);
    await expect(page.getByRole("table").first().getByRole("columnheader")).toHaveCount(4);
    expect(await spilled(page)).toEqual([]);
  });

test("문의 창은 언제 지우는지 알리고, 방침은 쓰던 글을 두고 새 창으로 연다", async ({ page, context }) => {
  await page.goto("/login");
  const url = new URL("/", page.url()).toString();
  await page.context().addCookies([{ name: "mbs-demo-user", value: "demo-reader-7", url }]);
  await page.goto("/support");
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await page.getByRole("dialog", { name: "프로필 메뉴" }).getByRole("button", { name: "문의하기" }).click();
  const dialog = page.getByRole("dialog", { name: "문의하기" });
  await expect(dialog).toContainText("1년 뒤(탈퇴하면 바로) 지웁니다");
  await dialog.getByRole("textbox", { name: "내용" }).fill("쓰던 글");
  const opened = context.waitForEvent("page");
  await dialog.getByRole("link", { name: TITLES.ko }).click();
  await expect(await opened).toHaveURL(/\/privacy$/);
  await expect(dialog.getByRole("textbox", { name: "내용" })).toHaveValue("쓰던 글");
});

test("오래된 문의를 지우는 주소는 누가 불러도 빈 답만 한다", async ({ request }) => {
  const response = await request.get("/api/cron/inquiries");
  expect(response.status()).toBe(204);
  expect(await response.text()).toBe("");
});

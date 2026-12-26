import { expect, test, type Page } from "@playwright/test";

// 문의 창. 서버의 메모리에만 남는다.
const inquiry = (page: Page) => page.getByRole("dialog", { name: "문의하기" });
const content = (page: Page) => inquiry(page).getByRole("textbox", { name: "내용" });
const email = (page: Page) => inquiry(page).getByRole("textbox", { name: /이메일/ });
const submit = (page: Page) => inquiry(page).getByRole("button", { name: "보내기" });
const sent = (page: Page) => page.getByText("문의를 보냈습니다");

async function open(page: Page) {
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await page
    .getByRole("menuitem", { name: "문의하기" })
    .or(page.getByRole("dialog").getByRole("button", { name: "문의하기" }))
    .click();
  await expect(content(page)).toBeFocused();
}

const signInAs = async (page: Page, user: string) => {
  await page.goto("/login");
  const url = new URL("/", page.url()).toString();
  await page.context().addCookies([{ name: "mbs-demo-user", value: user, url }]);
};

test("로그인하지 않아도 보내고, 실패하면 글이 남아 다시 보내며, 두 번 눌러도 한 번만 간다", async ({
  page,
}) => {
  await page.goto("/rank");
  // 이름이 없어도 빈 버튼이 아니다
  await expect(page.getByRole("button", { name: "프로필 메뉴" })).toHaveText("메뉴");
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
  await email(page).fill("reader@example.com");

  await page.route("**/rank*", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await submit(page).click();
  await expect(inquiry(page).getByRole("alert")).toContainText("다시 보내 주세요");
  await expect(content(page)).toHaveValue("줄이 바뀌는\n문의 📚");
  await expect(email(page)).toHaveValue("reader@example.com");
  await page.unroute("**/rank*");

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

test("쓰던 글이 있으면 닫기 · 바깥 · 뒤로 가기에 한 번 묻고, 없으면 그냥 닫힌다", async ({ page }) => {
  await page.goto("/rank");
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
  await page.goto("/rank");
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
  await page.goto("/rank");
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
  await context.close();
});

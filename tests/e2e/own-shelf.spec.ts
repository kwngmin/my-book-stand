import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// 기록부와 서재는 로그인한 본인만 본다. 예시 계정: demo-reader-1 = dem2nanum2, 닉네임 "책 읽는 고양이"
const THEIRS = "dem2nanum2";
const NOBODY = "zzzzzzzzzz";
const COOKIE = "mbs-demo-user";
const actAs = (page: Page, user: string) =>
  page.context().addCookies([{ name: COOKIE, value: user, url: "http://127.0.0.1:3113" }]);
const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "화면" }).getByRole("link", { name });
const shelfBox = (page: Page) => page.getByRole("listbox");

const pathsOf = (id: string) => [
  `/s/${id}`,
  `/s/${id}?year=2025`,
  `/s/${id}?view=list`,
  `/s/${id}?view=library`,
  `/api/shelf/${id}/2026`,
  `/api/shelf/${id}/1800`,
  `/api/library/${id}`,
  `/api/export/${id}`,
];
const KINDS: Record<string, Record<string, string>> = {
  문서: {},
  RSC: { rsc: "1" },
  "미리 받기": { rsc: "1", "next-router-prefetch": "1" },
  "조각 미리 받기": { rsc: "1", "next-router-prefetch": "1", "next-router-segment-prefetch": "/_tree" },
};
/** 주소와 요청마다 바뀌는 값만 지운 응답 */
async function answer(request: APIRequestContext, path: string, id: string, headers: Record<string, string>) {
  let response = await request.get(path, { headers, maxRedirects: 0 });
  // RSC 요청에는 Next 가 먼저 같은 주소에 _rsc 를 붙여 돌려보낸다
  const again = response.headers().location;
  if (again?.startsWith(path.split("?")[0]!) && again.includes("_rsc"))
    response = await request.get(again, { headers, maxRedirects: 0 });
  const { "cache-control": cache, location, vary } = response.headers();
  const body = (await response.text())
    .replaceAll(id, "ID")
    .replace(/[\w-]{21}[vm](?=\\*")/g, "요청마다 다른 값");
  return { status: response.status(), cache, location, vary, body };
}
/** 스트리밍은 같은 내용을 다른 덩어리로 끊어 보낼 수 있어, 글자의 종류와 수로 견준다 */
const letters = (body: string) =>
  body
    .replace(/\d+/g, "")
    .split(/[^\p{L}]+/u)
    .toSorted()
    .join(" ");

for (const [who, cookie] of [
  ["로그인하지 않은 사람", null],
  ["다른 사람", "demo-reader-0"],
  ["없는 계정의 쿠키", "ghost"],
] as const)
  test(`${who}에게는 남의 기록이 어느 응답에도 없고, 있는 주소와 없는 주소의 답이 같다`, async ({
    request,
  }) => {
    const signedIn: Record<string, string> = cookie ? { cookie: `${COOKIE}=${cookie}` } : {};
    // 본인이 받는 책 제목. 남이 받는 답에 하나도 없어야 한다
    const own = await request.get(`/api/library/${THEIRS}`, {
      headers: { cookie: `${COOKIE}=demo-reader-1` },
    });
    expect(own.status()).toBe(200);
    expect(own.headers()["cache-control"]).toBe("private, no-store");
    const { books } = (await own.json()) as { books: { id: string; title: string }[] };
    expect(books.length).toBeGreaterThan(20);
    const secrets = ["책 읽는 고양이", "demo-reader-1", ...books.flatMap(({ id, title }) => [id, title])];

    const [theirs, nobody] = [pathsOf(THEIRS), pathsOf(NOBODY)];
    for (const [kind, extra] of Object.entries(KINDS))
      for (const [i, path] of theirs.entries()) {
        const headers = { ...signedIn, ...extra };
        const real = await answer(request, path, THEIRS, headers);
        const none = await answer(request, nobody[i]!, NOBODY, headers);
        const name = `${kind} ${path}`;
        expect({ ...real, body: letters(real.body) }, name).toEqual({ ...none, body: letters(none.body) });
        // 미리 받기의 답은 빌드할 때 만든 빈 틀이거나 빈 404 라 누구에게나 같다
        if (!("next-router-prefetch" in extra)) expect(real.cache, name).toMatch(/no-store/);
        for (const secret of secrets) expect(real.body.includes(secret), `${name} ${secret}`).toBe(false);
        if (path.startsWith("/api/")) expect(real.status, name).toBe(404);
        else if (!cookie) {
          expect(real.status, name).toBe(307);
          // 보던 주소를 넘기지 않는다
          expect(new URL(real.location!, "http://127.0.0.1:3113").pathname).toBe("/login");
          expect(real.location).not.toMatch(/dem2|next=|view|year/);
        }
      }
  });

test("본인의 화면과 응답은 어디에도 저장되지 않는다", async ({ request }) => {
  const headers = { cookie: `${COOKIE}=demo-reader-1` };
  for (const path of pathsOf(THEIRS).filter((each) => !each.endsWith("1800"))) {
    const response = await request.get(path, { headers });
    expect(response.status(), path).toBe(200);
    expect(response.headers()["cache-control"], path).toMatch(/private.*no-store/);
  }
});

test("어워드의 응답에는 책별 인원과 평균만 있고 사람을 가리키는 값이 없다", async ({ request }) => {
  for (const headers of [{}, { rsc: "1" }] as Record<string, string>[]) {
    const body = await (await request.get("/rank?year=2025", { headers })).text();
    expect(body).toContain("averageRating");
    expect(body).not.toMatch(
      /profileId|displayName|demo-reader|demo-me|dem2|책 읽는 고양이|"memo\\*"|createdAt/,
    );
  }
});

test("로그인하지 않고 기록부나 툴바를 누르면 로그인 화면으로, 로그인하면 내 기록부로 간다", async ({
  page,
}) => {
  await page.goto(`/s/${THEIRS}?year=2025`);
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/rank");
  for (const name of ["기록부", "내 서재"]) {
    await tab(page, name).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/rank$/);
  }
  await tab(page, "기록부").click();
  await page.getByRole("button", { name: /시작하기/ }).click();
  await expect(page).toHaveURL(/\/s\/dem2she2f2$/);
  await expect(shelfBox(page)).toBeVisible();
});

test("남의 주소에서는 찾을 수 없다고 나오고, 버튼과 툴바로 내 기록부에 간다. 프로필 메뉴에는 없다", async ({
  page,
}) => {
  await actAs(page, "demo-reader-0");
  const missing = page.getByRole("heading", { name: "찾을 수 없는 독서기록부입니다" });
  const ways = [
    () => page.locator("main").getByRole("link", { name: "내 기록부" }).click(),
    () => tab(page, "기록부").click(),
    () => tab(page, "내 서재").click(),
  ];
  for (const go of ways) {
    await page.goto(`/s/${THEIRS}`);
    await expect(missing).toBeVisible();
    await expect(shelfBox(page)).toHaveCount(0);
    await go();
    await expect(page).toHaveURL(/\/s\/dem2reader/);
    await expect(missing).toBeHidden();
    await expect(page.locator("[role=listbox]:visible, [data-library]:visible")).toHaveCount(1);
  }
  for (const at of [`/s/${THEIRS}`, "/support", "/support/00000000-0000-4000-8000-0000000000a1"]) {
    await page.goto(at);
    await page.getByRole("button", { name: /프로필 메뉴$/ }).click();
    await expect(page.getByRole("dialog").getByRole("listitem")).toHaveText([
      "내 정보",
      "고객센터",
      "문의하기",
      "언어",
      "화면모드",
      "로그아웃",
    ]);
  }
  await page.keyboard.press("Escape");
  await tab(page, "기록부").click();
  await expect(page).toHaveURL(/\/s\/dem2reader/);
});

/** 화면에 남은 앞사람의 책장을 매 프레임 찾는다. 문서를 새로 받아도 이어진다 */
const watchFor = (page: Page) =>
  page.addInitScript(() => {
    const look = () => {
      const seen = [...document.querySelectorAll("[role=listbox], [data-library-book]")].some((el) =>
        el.checkVisibility(),
      );
      if (seen && sessionStorage.getItem("left")) sessionStorage.setItem("leaked", window.location.href);
      requestAnimationFrame(look);
    };
    look();
  });
const leaked = (page: Page) => page.evaluate(() => sessionStorage.getItem("leaked"));

test("로그아웃한 뒤 뒤로 가도 앞사람의 책장이 한 순간도 보이지 않는다", async ({ page }) => {
  await watchFor(page);
  await actAs(page, "demo-reader-16");
  await page.goto("/rank");
  await tab(page, "기록부").click();
  await expect(shelfBox(page)).toBeVisible();
  await tab(page, "내 서재").click();
  await expect(page.locator("[data-library-book]").first()).toBeVisible();
  await tab(page, "어워드").click();
  await expect(page.locator("[data-ranking]:visible")).toBeVisible();
  await page.getByRole("button", { name: /프로필 메뉴$/ }).click();
  await page
    .getByRole("dialog", { name: /프로필 메뉴$/ })
    .getByRole("button", { name: "로그아웃" })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  await page.evaluate(() => sessionStorage.setItem("left", "1"));
  for (let i = 0; i < 4; i++) {
    await page.goBack();
    await page.waitForTimeout(500);
    expect(await leaked(page)).toBeNull();
  }
});

for (const [name, next] of [
  ["로그아웃", null],
  ["계정을 바꾸고", "demo-reader-17"],
] as const)
  test(`다른 탭에서 ${name} 화면을 옮긴 뒤 뒤로 가도 앞사람의 책장이 보이지 않는다`, async ({ page }) => {
    await actAs(page, "demo-reader-16");
    await page.goto("/");
    await expect(shelfBox(page)).toBeVisible();
    const before = new URL(page.url()).pathname;
    if (next) await actAs(page, next);
    else await page.context().clearCookies();
    await tab(page, "어워드").click();
    await expect(page.locator("[data-ranking]:visible")).toBeVisible();
    await page.waitForTimeout(1000);
    await page.goBack();
    if (next) {
      await expect(page).toHaveURL(new RegExp(before));
      await expect(page.getByRole("heading", { name: "찾을 수 없는 독서기록부입니다" })).toBeVisible();
    } else await expect(page).toHaveURL(/\/login$/);
    await expect(shelfBox(page)).toHaveCount(0);
  });

test("다른 탭에서 로그아웃하고 고객센터에 다녀오면 남아 있던 책장이 사라진다", async ({ page }) => {
  await actAs(page, "demo-reader-16");
  await page.goto("/");
  await expect(shelfBox(page)).toBeVisible();
  await page.context().clearCookies();
  await page.getByRole("button", { name: /프로필 메뉴$/ }).click();
  await page
    .getByRole("dialog", { name: /프로필 메뉴$/ })
    .getByRole("link", { name: "고객센터" })
    .click();
  await expect(page).toHaveURL(/\/support/);
  // 알아채고 문서를 새로 받는 중에 뒤로 가면 그 요청이 끊긴다. 다 받은 뒤에 간다
  await expect(page.getByRole("button", { name: /프로필 메뉴$/ })).toHaveText("메뉴");
  await page.goBack();
  await expect(page).toHaveURL(/\/login$/);
  await expect(shelfBox(page)).toHaveCount(0);
});

test("없앤 둘러보기의 주소는 처음 화면으로 간다", async ({ request }) => {
  const response = await request.get("/friends", { maxRedirects: 0 });
  expect([response.status(), response.headers().location]).toEqual([307, "/"]);
});

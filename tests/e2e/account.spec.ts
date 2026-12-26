import { expect, test } from "@playwright/test";

// 예시 계정을 지우므로 다른 시험과 섞이지 않게 따로 띄운 서버가 필요하다. 탈퇴는 확인 창까지만 본다.
test("가입 화면에 공개 안내가 있고, 로그아웃하면 고칠 수 없다", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("누구나 볼 수 있게 공개됩니다")).toBeVisible();
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  const shelf = page.url();
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await expect(page.getByRole("menuitem")).toHaveText([
    "내 정보",
    "내려받기",
    "공유하기",
    "문의하기",
    "로그아웃",
  ]);
  await page.getByRole("menuitem", { name: "로그아웃" }).click();
  await page.waitForURL(/\/login/);
  await page.goto(shelf);
  await expect(page.getByRole("option").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "책 꽂기" })).toHaveCount(0);
});

test("키보드만으로 메뉴를 열어 닉네임을 바꾸고, 탈퇴는 한 번 더 묻는다", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  const open = async () => {
    await page.getByRole("button", { name: "프로필 메뉴" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem", { name: "내 정보" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem", { name: "내려받기" })).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(page.getByRole("menuitem", { name: "내 정보" })).toBeFocused();
    await page.keyboard.press("Enter");
  };
  await open();
  const dialog = page.getByRole("dialog", { name: "내 정보" });
  await expect(dialog.getByText(/^\d{4}년 \d+월 \d+일$/)).toBeVisible();
  const input = dialog.getByLabel("닉네임");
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

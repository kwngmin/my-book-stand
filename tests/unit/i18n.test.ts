import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";
import { expect, test } from "vitest";
import { isLocale, type Locale } from "@/i18n/locales";
import { en } from "@/i18n/messages/en";
import { ja } from "@/i18n/messages/ja";
import { ko } from "@/i18n/messages/ko";
import { zhHans } from "@/i18n/messages/zh-Hans";
import { zhHant } from "@/i18n/messages/zh-Hant";
import { createTranslate, type MessageKey, type Messages } from "@/i18n/translate";

const TRANSLATIONS: Record<Exclude<Locale, "ko">, Messages> = {
  en,
  "zh-Hans": zhHans,
  "zh-Hant": zhHant,
  ja,
};
const HANGUL = /[ㄱ-ㆎ가-힣]/;
const forms = (message: Messages[MessageKey]) =>
  typeof message === "string" ? [message] : Object.values(message);
const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort();

/** 화면에 나가지 않는 한국어. 파일마다 그 글을 그대로 적는다 */
const ALLOWED: Record<string, string[]> = {
  "src/i18n/locales.ts": ["한국어"],
  "src/features/account/nickname.ts": ["독자"], // 쓰지 못하게 하는 닉네임
  "src/features/account/actions.ts": ["예시"], // 예시 계정의 닉네임
};
/** 문구 파일, 예시 데이터, 한국어로만 두는 방침, 만들어진 코드 */
const SKIPPED =
  /^src\/(i18n\/messages|features\/demo|features\/intro\/sample-books|features\/privacy\/PrivacyPolicy|app\/demo-image|generated)[/.]/;

/** 코드에 직접 적은 한국어. 주석, 던지는 오류와 서버 기록(console)에 적는 글은 뺀다 */
function koreanIn(file: string, code: string): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isNewExpression(node) && /Error$/.test(node.expression.getText())) return;
    if (ts.isCallExpression(node) && /^console\./.test(node.expression.getText())) return;
    // 환경 변수가 없을 때 서버를 멈추는 글
    if (ts.isPropertyAssignment(node) && file === "src/lib/env.ts" && node.name.getText() === "error") return;
    const text =
      ts.isStringLiteralLike(node) ||
      ts.isJsxText(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddleOrTemplateTail(node)
        ? node.text.trim()
        : "";
    if (HANGUL.test(text) && !ALLOWED[file]?.includes(text)) found.push(`${file}: ${text}`);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true));
  return found;
}

test("화면의 글은 모두 문구 파일에 있다", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((file) => `src/${file}`)
    .filter((file) => /\.tsx?$/.test(file) && !SKIPPED.test(file));
  expect(files.length).toBeGreaterThan(80);
  expect(files.flatMap((file) => koreanIn(file, readFileSync(file, "utf8")))).toEqual([]);
  // 점검이 실제로 찾아낸다
  const sample = 'const a = <p title="제목">본문 {`${1}권`}</p>; // 주석\nthrow new Error("오류");';
  expect(koreanIn("sample.tsx", sample)).toEqual(["sample.tsx: 제목", "sample.tsx: 본문", "sample.tsx: 권"]);
});

test.each(Object.entries(TRANSLATIONS))(
  "%s 의 문구는 빠짐없고, 값이 들어갈 자리가 한국어와 같다",
  (_, messages) => {
    expect(Object.keys(messages)).toEqual(Object.keys(ko));
    for (const key of Object.keys(ko) as MessageKey[]) {
      for (const text of forms(messages[key])) {
        expect(names(text), key).toEqual(names(ko[key]));
        expect(text, key).not.toMatch(HANGUL);
        if (key !== "profile.suffix") expect(text.trim(), key).not.toBe("");
        expect(text, key).toBe(
          key === "common.listJoin" || key === "library.yearJoin" || key === "add.skipped"
            ? text
            : text.trim(),
        );
      }
      if (typeof messages[key] !== "string") expect(names(ko[key]), key).toContain("count");
    }
  },
);

/** 책은 독서기록부에 추가하고 뺀다. 책장과 선반, 실제로 꽂는 듯한 말, 옛 화면 이름과 옛 서비스 이름, "평점"은 쓰지 않는다.
 * 없앤 기능(둘러보기 · 이웃 · 초대코드 · 공유하기)의 말도 남기지 않는다 */
const OLD_WORDS: Record<Locale, RegExp> = {
  ko: /공개 독서기록부|공개(됩니다|되고)|이웃|초대|둘러보|공유|꽂|책장|선반|모아보기|평점|스탠드|MyBookStand(?!ard)/,
  en: /\bpublic\b|neighbou?r|friend|invit|explore|\bshar(e|ing)|shel(f|v)|^by year$|MyBookStand(?!ard)/i,
  "zh-Hans": /公开|邻居|邀请|逛|分享|备注|摆|插|上架|书架|书柜|按年份$|MyBookStand(?!ard)/,
  "zh-Hant": /公開|鄰居|邀請|逛|分享|備註|擺|插|上架|書架|書櫃|依年份$|MyBookStand(?!ard)/,
  ja: /公開|近所|招待|見てまわ|共有|挿|差し込|並べ(?!替え)|本棚|書棚|年別|MyBookStand(?!ard)/,
};

test("옛 화면 이름과 책을 실제로 꽂는 듯한 말, 없앤 기능의 말이 화면의 글에 없다", () => {
  for (const [locale, messages] of Object.entries({ ko, ...TRANSLATIONS }) as [Locale, Messages][])
    for (const key of Object.keys(messages) as MessageKey[])
      for (const text of forms(messages[key]))
        expect(text, `${locale} ${key}`).not.toMatch(OLD_WORDS[locale]);
  // 문구 파일에 두지 않는 방침과 예시 데이터
  const elsewhere = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((file) => `src/${file}`)
    .filter((file) => /\.tsx?$/.test(file) && SKIPPED.test(file) && !/messages|generated/.test(file))
    .flatMap((file) => koreanIn(file, readFileSync(file, "utf8")));
  expect(elsewhere.length).toBeGreaterThan(100);
  expect(elsewhere.filter((text) => OLD_WORDS.ko.test(text))).toEqual([]);
});

test("수와 연도를 그 언어의 법대로 적는다", () => {
  const [korean, english] = [createTranslate(ko), createTranslate(en)];
  expect(korean("add.many", { year: 2026, count: 1 })).toBe("2026년에 1권 추가");
  expect(english("add.many", { year: 2026, count: 1 })).toBe("Add 1 book to 2026");
  expect(english("add.many", { year: 2026, count: 3 })).toBe("Add 3 books to 2026");
  expect(english("year.books", { count: 0 })).toBe("0 books");
  const years = [ko, en, zhHans, zhHant, ja].map((each) =>
    createTranslate(each)("year.value", { year: 2026 }),
  );
  expect(years).toEqual(["2026년", "2026", "2026年", "2026年", "2026年"]);
});

test("모르는 언어는 받지 않는다", () => {
  for (const value of ["zh", "KO", "", undefined, "constructor"]) expect(isLocale(value)).toBe(false);
});

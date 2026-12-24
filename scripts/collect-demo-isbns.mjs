// 예시 책장에 꽂을 실제 책 100권의 ISBN13 과 상품 번호만 받아 git 에서 제외된 파일에 쓴다(호출 1회).
// node --env-file=.env.local scripts/collect-demo-isbns.mjs
import { mkdir, writeFile } from "node:fs/promises";

const response = await fetch(
  "https://apis.yes24.com/v1/category/bestsellerSteady?categoryId=001&pageSize=100",
  {
    headers: { "X-Api-Key": process.env.YES24_API_KEY ?? "" },
  },
);
const body = await response.json();
if (!response.ok || !body.success) throw new Error(`예스24 응답 ${response.status} ${body.errorCode}`);
const books = body.data.items
  .filter((item) => /^97[89]\d{10}$/.test(item.isbn13) && item.adultYn !== "Y")
  .map(({ isbn13, itemId }) => ({ isbn13, itemId }));
await mkdir(".local", { recursive: true });
await writeFile(".local/demo-isbns.json", JSON.stringify(books));
console.log(`${books.length}권`);

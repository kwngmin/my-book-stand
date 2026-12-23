import { z } from "zod";

const text = z
  .string()
  .nullish()
  .transform((v) => v?.trim() ?? "");
const optionalNumber = z
  .number()
  .nullish()
  .transform((v) => v ?? null);

const itemSchema = z.object({
  itemId: z.int().positive(),
  title: text,
  author: text,
  publisher: text,
  isbn13: text,
  adultYn: text,
  publishDate: text,
  cover: text,
  sideCover: text,
  link: text,
  // detail=Y 에서만 온다
  pages: optionalNumber,
  width: optionalNumber,
  length: optionalNumber,
  height: optionalNumber,
});

export type Yes24Item = z.infer<typeof itemSchema>;

export const yes24ResponseSchema = z.object({
  success: z.boolean(),
  errorCode: z.string().nullish(),
  data: z.object({ items: z.array(z.unknown()).nullish() }).nullish(),
});

/** 모양이 다른 항목 하나 때문에 검색 전체가 실패하지 않게, 맞는 것만 남긴다 */
export const parseItems = (items: unknown[] | null | undefined): Yes24Item[] =>
  (items ?? []).flatMap((item) => {
    const parsed = itemSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });

export const isIsbn13 = (value: string) => {
  if (!/^97[89]\d{10}$/.test(value)) return false;
  const sum = [...value].reduce((acc, ch, i) => acc + Number(ch) * (i % 2 ? 3 : 1), 0);
  return sum % 10 === 0;
};

/** 응답의 link 를 그대로 쓰되, 예스24 주소가 아니면 상품 번호로 만든 주소를 쓴다 */
export const toYes24Link = (link: string, itemId: number) => {
  if (URL.canParse(link)) {
    const url = new URL(link);
    if (url.protocol === "https:" && /(^|\.)yes24\.com$/.test(url.hostname)) return url.href;
  }
  return `https://www.yes24.com/product/goods/${itemId}`;
};

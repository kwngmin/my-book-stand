import { crc32 } from "node:zlib";
import { expect, test } from "vitest";
import type { ExportRecords } from "@/features/export/types";
import { fileNameOf, toSheets } from "@/features/export/workbook";
import { buildXlsx } from "@/features/export/xlsx";

const LABELS = { library: "내 서재", book: "책 이름", rating: "별점", memo: "메모" };
const isbn = (i: number) => `978${String(i).padStart(10, "0")}`;

/** 만든 쪽의 코드를 쓰지 않고 ZIP 의 목차부터 다시 읽는다 */
async function unzip(blob: Blob) {
  const file = Buffer.from(await blob.arrayBuffer());
  const end = file.length - 22;
  expect(file.readUInt32LE(end)).toBe(0x06054b50);
  const parts = new Map<string, string>();
  let at = file.readUInt32LE(end + 16);
  expect(at + file.readUInt32LE(end + 12)).toBe(end);
  for (let i = 0; i < file.readUInt16LE(end + 10); i++) {
    expect(file.readUInt32LE(at)).toBe(0x02014b50);
    const [sum, size, nameSize] = [
      file.readUInt32LE(at + 16),
      file.readUInt32LE(at + 24),
      file.readUInt16LE(at + 28),
    ];
    const local = file.readUInt32LE(at + 42);
    const name = file.toString("utf8", at + 46, at + 46 + nameSize);
    expect(file.readUInt32LE(local)).toBe(0x04034b50);
    const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
    const bytes = file.subarray(start, start + size);
    expect(crc32(bytes), name).toBe(sum);
    parts.set(name, bytes.toString("utf8"));
    at += 46 + nameSize;
  }
  return parts;
}

const plain = (xml: string) =>
  xml
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/_x005F_/g, "_");

async function read(blob: Blob) {
  const parts = await unzip(blob);
  const strings = [
    ...parts.get("xl/sharedStrings.xml")!.matchAll(/<t xml:space="preserve">([^<]*)<\/t>/g),
  ].map(([, text]) => plain(text!));
  const links = new Map(
    [...parts.get("xl/_rels/workbook.xml.rels")!.matchAll(/Id="(\w+)"[^>]*Target="([^"]+)"/g)].map(
      ([, id, target]) => [id!, target!],
    ),
  );
  const sheets = [...parts.get("xl/workbook.xml")!.matchAll(/<sheet name="([^"]+)"[^>]*r:id="(\w+)"/g)].map(
    ([, name, id]) => {
      const xml = parts.get(`xl/${links.get(id!)}`)!;
      const rows = [...xml.matchAll(/<row [^>]*>(.*?)<\/row>/g)].map(([, row]) =>
        Object.fromEntries(
          [...row!.matchAll(/<c r="([A-Z])\d+" s="(\d)" t="(\w+)"><v>(\d+)<\/v><\/c>/g)].map(
            ([, column, , , index]) => [column!, strings[Number(index)]!],
          ),
        ),
      );
      return { name: plain(name!), xml, rows };
    },
  );
  return { parts, sheets };
}

const book = (i: number, rating: number | null = null, memo: string | null = null) => ({
  isbn13: isbn(i),
  rating,
  memo,
});

test("탭과 칸, 별점의 순서, 첫 줄의 모양이 정한 대로다", async () => {
  const records: ExportRecords = {
    library: [isbn(3), isbn(1), isbn(2), isbn(4)],
    years: [
      { year: 2026, books: [book(1), book(2, 4, "좋다"), book(3, 5), book(4, 4)] },
      { year: 2021, books: [book(1, 1)] },
    ],
  };
  const names = new Map([1, 2, 3, 4].map((i) => [isbn(i), `책 ${i}`]));
  const { parts, sheets } = await read(await buildXlsx(toSheets(records, names, LABELS)));
  expect(sheets.map(({ name }) => name)).toEqual(["내 서재", "2026", "2021"]);
  expect(sheets[0]!.rows).toEqual([
    { A: "책 이름" },
    { A: "책 3" },
    { A: "책 1" },
    { A: "책 2" },
    { A: "책 4" },
  ]);
  expect(sheets[1]!.rows).toEqual([
    { A: "책 이름", B: "별점", C: "메모" },
    { A: "책 3", B: "★★★★★" },
    { A: "책 2", B: "★★★★", C: "좋다" },
    { A: "책 4", B: "★★★★" },
    { A: "책 1" },
  ]);
  for (const { xml } of sheets) {
    expect(xml).toContain('<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>');
    // 첫 줄만 첫 줄의 스타일이다
    expect(
      /<row r="1">(.*?)<\/row>/
        .exec(xml)![1]!
        .match(/ s="(\d)"/g)!
        .every((s) => s === ' s="1"'),
    ).toBe(true);
    expect(xml.match(/ s="1"/g)).toHaveLength(/<row r="1">(.*?)<\/row>/.exec(xml)![1]!.match(/<c /g)!.length);
  }
  const styles = parts.get("xl/styles.xml")!;
  const head = [...styles.matchAll(/<xf [^>]*>(?:<alignment[^>]*>)?/g)].map(([xf]) => xf)[2]!;
  expect(head).toMatch(/fontId="1" fillId="2".*horizontal="center"/);
  expect(styles).toContain('<b/><sz val="11"/><color rgb="FFFFFFFF"/>');
  expect(styles).toContain('<fgColor rgb="FF000000"/>');
});

test("수식처럼 생긴 글과 이모지, 줄바꿈은 글자 그대로 남고 쓸 수 없는 문자만 빠진다", async () => {
  const long = "가나다 👩‍💻\n".repeat(120).trim();
  const memos = [
    '=HYPERLINK("https://example.com","<b>&")',
    "+1",
    "-1",
    "@SUM(A1)",
    " 앞뒤 빈칸 ",
    "첫 줄\r\n둘째 줄 📚",
    "가\u0000나\u0008\u000b\u001f\uffff다\ud83d라",
    "_x0041_",
    long,
  ];
  const records = {
    library: memos.map((_, i) => isbn(i)),
    years: [{ year: 2026, books: memos.map((memo, i) => book(i, 5, memo)) }],
  };
  // 이름을 받지 못한 책은 ISBN 으로 남는다
  const { parts, sheets } = await read(
    await buildXlsx(toSheets(records, new Map([[isbn(0), "=1+1"]]), LABELS)),
  );
  const rows = sheets[1]!.rows.slice(1);
  expect(rows.map(({ C }) => C)).toEqual([
    ...memos.slice(0, 5),
    "첫 줄\n둘째 줄 📚",
    "가나다라",
    "_x0041_",
    long,
  ]);
  expect(rows.map(({ A }) => A)).toEqual(["=1+1", ...memos.slice(1).map((_, i) => isbn(i + 1))]);
  for (const [name, xml] of parts) {
    expect(xml, name).not.toMatch(/<f[ >]/); // 수식 칸
    expect(xml, name).not.toMatch(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\uffff]/);
  }
  // 모든 칸이 글자(t="s")이고 형식도 글자(49)다
  for (const { xml } of sheets) expect(xml.match(/<c /g)).toHaveLength(xml.match(/ t="s"/g)!.length);
  expect(parts.get("xl/sharedStrings.xml")).toContain("_x005F_x0041_");
});

test("한 권뿐이어도, 여러 해에 천 권이어도 빠짐없이 담는다", async () => {
  const one = { library: [isbn(1)], years: [{ year: 2026, books: [book(1)] }] };
  expect((await read(await buildXlsx(toSheets(one, new Map(), LABELS)))).sheets[1]!.rows).toHaveLength(2);
  const years = Array.from({ length: 10 }, (_, y) => ({
    year: 2026 - y,
    books: Array.from({ length: 100 }, (_, i) => book(y * 100 + i, (i % 5) + 1, "메모".repeat(500))),
  }));
  const many = { library: years.flatMap(({ books }) => books.map(({ isbn13 }) => isbn13)), years };
  const { sheets } = await read(await buildXlsx(toSheets(many, new Map(), LABELS)));
  expect(sheets.map(({ rows }) => rows.length)).toEqual([1001, ...Array<number>(10).fill(101)]);
});

test("파일 이름은 서비스 이름과 날짜다", () => {
  expect(fileNameOf("마이북스탠다드", new Date(2026, 0, 5))).toBe("마이북스탠다드 2026-01-05.xlsx");
});

import { mkdir, writeFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { probeCover, probeSpine, toYes24ImageUrl } from "@/features/books/image-probe";
import { resolveBookSize } from "@/features/books/dimensions";
import { fetchItemByIsbn, searchItems } from "@/features/books/yes24-client";
import { isIsbn13 } from "@/features/books/yes24-schema";

// 실제 예스24 API 로 응답 모양 · 책등 등록률 · 크기 값이 채워진 비율을 잰다. 결과는 .local/yes24-survey.txt 에 쓴다(git 제외).
// 표본: 열 분야에서 세 권씩, 널리 알려진 책과 덜 알려진 책을 섞어 제목으로 고르고 검색 첫 결과를 쓴다.
const SAMPLE = {
  한국소설: ["소년이 온다", "불편한 편의점", "천 개의 파랑"],
  외국소설: ["데미안", "노르웨이의 숲", "클라라와 태양"],
  시에세이: ["죽은 자의 집 청소", "서랍에 저녁을 넣어 두었다", "여행의 이유"],
  인문: ["사피엔스", "총 균 쇠", "미움받을 용기"],
  경제경영: ["돈의 심리학", "트렌드 코리아 2026", "넛지"],
  자기계발: ["아주 작은 습관의 힘", "역행자", "원씽"],
  과학: ["코스모스", "이기적 유전자", "물고기는 존재하지 않는다"],
  컴퓨터: ["클린 코드", "모던 자바스크립트 Deep Dive", "혼자 공부하는 파이썬"],
  어린이: ["강아지똥", "구름빵", "마당을 나온 암탉"],
  만화예술: ["슬램덩크 신장재편판 1", "서양미술사", "미생 1"],
};

test("표본 30권", async () => {
  const count = { found: 0, cover: 0, spine: 0, dims: 0, allNull: 0, pages: 0, adult: 0 };
  const smallest = { width: 0, length: 0, height: 0 };
  const thickness: { byDims: number; bySpine: number }[] = [];
  const rows: string[] = [];
  const picks = Object.entries(SAMPLE).flatMap(([field, titles]) =>
    titles.map((title) => ({ field, title })),
  );
  // 호출 간격은 yes24-client 의 제한이 지킨다. 여기서는 기다리는 시간만 겹친다
  await Promise.all(
    picks.map(async ({ field, title }) => {
      const hit = (await searchItems(title, "BOOK")).find((item) => isIsbn13(item.isbn13));
      const item = hit && (await fetchItemByIsbn(hit.isbn13, "user"));
      if (!item) {
        rows.push(`${field}/${title}: 없음`);
        return;
      }
      count.found++;
      const cover = await probeCover(toYes24ImageUrl(item.cover)!);
      const spine = await probeSpine(toYes24ImageUrl(item.sideCover)!);
      const { width, length, height, pages } = item;
      if (cover) count.cover++;
      if (spine) count.spine++;
      if (pages) count.pages++;
      if (item.adultYn === "Y") count.adult++;
      if (!width && !length && !height) count.allNull++;
      if (width && length && height) {
        count.dims++;
        const min = Math.min(width, length, height);
        for (const key of ["width", "length", "height"] as const) if (item[key] === min) smallest[key]++;
        if (spine) thickness.push({ byDims: min, bySpine: Math.max(width, length, height) * spine.ratio });
      }
      const size = resolveBookSize({
        ...{ width, length, height, pages },
        coverRatio: cover?.ratio ?? null,
        spineRatio: spine?.ratio ?? null,
      });
      rows.push(
        `${field}/${title}: ${width}×${length}×${height} ${pages}쪽 표지비 ${cover?.ratio.toFixed(2)} 책등비 ${spine?.ratio.toFixed(3) ?? "없음"} → ${size.widthMm}×${size.heightMm}×${size.thicknessMm}`,
      );
    }),
  );
  const report = [
    ...rows.sort(),
    JSON.stringify(count),
    `가장 작은 값이 들어 있던 칸 ${JSON.stringify(smallest)}`,
    `두께(크기 값/책등 비율) ${thickness.map((t) => `${t.byDims}/${t.bySpine.toFixed(0)}`).join(" ")}`,
  ].join("\n");
  // .local 는 git 에서 제외된다
  await mkdir(".local", { recursive: true });
  await writeFile(".local/yes24-survey.txt", report);
  expect(count.found).toBeGreaterThan(25);
});

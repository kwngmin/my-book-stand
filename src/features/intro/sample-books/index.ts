import type { ShelfBook } from "@/features/bookshelf/types";
import { SAMPLES, type Sample } from "./covers";

export { artOf, SAMPLES, type Sample } from "./covers";

const idOf = (i: number) => `sample-${i}`;

/** 소개 화면의 책장에 꽂는 책. 두 면은 이미지 주소가 아니라 SampleFaces.tsx 가 그린다 */
export const SAMPLE_BOOKS: ShelfBook[] = SAMPLES.map(
  ({ title, size: [widthMm, heightMm, thicknessMm], color, ink, rating }, i) => ({
    id: idOf(i),
    isbn13: "",
    itemId: 0,
    title,
    author: "",
    publisher: "",
    link: "",
    aladinUrl: "",
    coverUrl: null,
    spineUrl: null,
    widthMm,
    heightMm,
    thicknessMm,
    color,
    ink,
    status: "ready",
    rating,
    finishedOn: null,
  }),
);

/** 가장 키가 큰 책(mm). 이 책이 들어가게 책장의 크기를 정한다 */
export const TALLEST = Math.max(...SAMPLES.map(({ size }) => size[1]));

const sampleOf = (title: string): Sample => {
  const found = SAMPLES.find((sample) => sample.title === title);
  if (!found) throw new Error(`예시 책이 없습니다: ${title}`);
  return found;
};

/** 처음 펼치는 책 */
const OPENED = SAMPLES.findIndex(({ title }) => title === "달을 접는 순서");
/** 처음 화면의 가운데에 서 있는 책. 여기서 펼칠 책까지 책장이 밀려 와, 밀 수 있는 것임을 보여 준다 */
export const START = OPENED - 4;
export const START_ID = idOf(START);
export const OPENED_ID = idOf(OPENED);
export const OPENED_BOOK = SAMPLE_BOOKS[OPENED]!;

/** 표지가 뒤집혀 메모가 되는 책 */
export const NOTED = sampleOf("고양이 목차");

/** 어워드 1, 2, 3위 */
export const WINNERS = ["창문이 많은 배", "밤 열한 시의 온실", "레몬과 망원경"].map(sampleOf);

/** 해마다 꽂은 책(SAMPLES 의 번호). 오래된 해부터 */
export const YEARLY = [
  [2, 12, 20, 5, 17, 9, 23, 14, 0, 19, 8, 3, 21],
  [22, 8, 0, 18, 4, 11, 20, 15, 6, 10, 2, 17, 13, 7, 19, 3, 9, 23, 12, 1],
  [16, 5, 21, 9, 13, 3, 10, 19, 1, 12, 23, 7, 17, 2, 14, 20, 6, 0, 18, 11, 22],
].map((year) => year.map((i) => SAMPLES[i]!));

/** 세 친구의 책장. 저마다 좋아하는 빛깔이 다르다 */
export const TASTES = [
  [
    "달을 접는 순서",
    "계단참의 고래",
    "단추 세는 밤",
    "물결 사전",
    "연필 깎는 천문학자",
    "유리로 만든 사투리",
    "귤 상자 천문대",
    "구름을 개는 법",
  ],
  [
    "모과가 익는 속도",
    "밤 열한 시의 온실",
    "돌멩이 합창단",
    "체크무늬 섬",
    "레몬과 망원경",
    "초록 우산 여섯 개",
    "소금 기차",
    "서랍 속의 등대",
  ],
  [
    "모서리가 둥근 산",
    "창문이 많은 배",
    "고양이 목차",
    "정오에 걷는 그림자 셋",
    "말줄임표 백과",
    "긴 복도의 식물들",
    "빵 굽는 지도",
    "우표 없는 여름",
  ],
].map((titles) => titles.map(sampleOf));

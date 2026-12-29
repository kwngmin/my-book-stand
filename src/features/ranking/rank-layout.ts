import { cn } from "@/lib/utils";

/** 어워드의 카드와, 기다리는 동안의 스켈레톤이 함께 쓰는 틀. 크기가 같아 바뀔 때 밀리지 않는다 */
export const board = "px-4 pb-4";
export const topList = "grid grid-cols-1 gap-3 min-[1100px]:grid-cols-3";
/**
 * 한 줄에 세 권, 아주 좁으면 두 권. 넓어지면 칸을 늘려 일곱(4~10위)이 한 줄에 서고, 그보다 넓으면 표지가 커져 폭을 다 쓴다.
 * 내용을 미는 레일을 접었을 때 남는 폭(--spare)은 칸 사이에 두어, 펴고 접어도 표지의 크기와 제목의 줄이 같다
 */
export const smallList = cn(
  "takes-spare mt-6 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-3 gap-y-5",
  "min-[360px]:grid-cols-[repeat(3,minmax(0,1fr))] sm:grid-cols-[repeat(4,minmax(0,1fr))]",
  "md:grid-cols-[repeat(5,minmax(0,1fr))] md:gap-x-4 lg:grid-cols-[repeat(7,calc((100%-96px-var(--spare))/7))] lg:justify-between",
);

/**
 * 책은 왼쪽, 글은 오른쪽. 책은 카드의 아래 끝에서 잘린다. --book 은 책의 높이.
 * 셋을 나란히 두면 글이 좁아지므로 1100px 부터 그렇게 한다
 */
export const topCard = cn(
  "relative flex items-end gap-3 px-4 pt-4 [--book:min(230px,62vw)]",
  "min-[1100px]:max-xl:[--book:200px]",
);
/** 카드의 바탕. 레일을 펴고 접을 때 폭이 따로 움직인다 */
export const topFace = (first: boolean) =>
  cn("absolute inset-0 origin-left rounded-xl bg-floor", first && "bg-winner");
/** 카드에서 책이 보이는 자리. 폭은 standing-book.ts 의 STAND_WIDTH 이고, 높이는 본보기처럼 아래 28% 를 가린 만큼이다 */
export const topStand =
  "relative block [clip-path:inset(-50px_-50px_0)] h-[calc(var(--book)*0.72)] w-[calc(var(--book)*0.541)] shrink-0";
/** 카드의 오른쪽 위 모서리에서 12px 안쪽의 메달. 책이 작은 카드에서는 메달도 작다 */
export const topMedal = (first: boolean) =>
  cn(
    "absolute top-3 right-3 size-[36px] md:max-[1100px]:size-[44px] xl:size-[44px]",
    first && "size-[40px] md:max-[1100px]:size-[48px] xl:size-[48px]",
  );
/** 위의 여백과 순위 한 줄(28px)이 메달의 높이만큼이다. 글이 길어 칸을 다 써도 제목은 메달의 아래에서 시작한다 */
export const topText =
  "takes-spare relative mr-[calc(var(--spare)/3)] grid min-w-0 flex-1 gap-1 self-center pt-2 pb-3 md:max-[1100px]:pt-4 md:max-[1100px]:pb-5 xl:pt-4 xl:pb-5";
/** 순위. 제목과는 다른 줄 사이(4px)의 두 배를 띄운다 */
export const topPlace = "mb-1";
export const topTitle = (first: boolean) =>
  cn("text-base leading-[calc(22/16)] font-bold break-keep", first && "text-lg leading-[calc(24/18)]");
export const byline = "text-[13px] leading-[18px]";

export const smallCard = "relative min-w-0";
export const smallCover = "relative block aspect-[2/3] overflow-hidden rounded-[4px]";
export const smallText = "mt-2 grid gap-0.5";
export const smallTitle = "text-sm leading-snug font-semibold";

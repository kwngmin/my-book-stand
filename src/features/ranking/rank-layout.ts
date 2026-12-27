import { cn } from "@/lib/utils";

/** 어워드의 카드와, 기다리는 동안의 스켈레톤이 함께 쓰는 틀. 크기가 같아 바뀔 때 밀리지 않는다 */
export const board = "mx-auto max-w-4xl px-4 pb-4";
export const topList = "grid grid-cols-1 gap-3 md:grid-cols-3";
export const smallList = "mt-6 grid grid-cols-2 gap-x-4 md:gap-x-8";

export const topCard = (first: boolean) =>
  cn(
    "relative flex items-center gap-4 rounded-xl bg-floor p-4 md:flex-col md:items-start md:justify-end md:p-5",
    first && "bg-[#352c1d]",
  );
export const topCover = (first: boolean) =>
  cn("w-[min(6rem,30vw)] md:w-32", first && "w-[min(7rem,35vw)] md:w-40");
export const topText = "grid min-w-0 flex-1 gap-1 md:w-full md:flex-none";
export const topTitle = (first: boolean) =>
  cn("text-base leading-[calc(22/16)] font-bold md:min-h-[2lh]", first && "text-lg leading-[calc(24/18)]");
export const byline = "text-[13px] leading-[18px]";

/** 표지 옆에 글과 통계. 아주 좁으면 통계가 한 줄에 들어가지 않으므로 표지 아래로 내린다 */
export const smallCard =
  "relative grid grid-cols-[auto_minmax(0,1fr)] grid-rows-[auto_1fr] items-start gap-x-3 gap-y-0.5 border-t py-4";
export const smallCover = "row-span-2 max-[371px]:row-span-1";
export const smallCoverSize = "w-[min(3.5rem,17.5vw)]";
export const smallText = "grid min-w-0 gap-0.5";
export const smallStats = "max-[371px]:col-span-2 max-[371px]:mt-1.5";

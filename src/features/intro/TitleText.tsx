"use client";

import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";

/** 제목 글꼴로 쓰는 문구. 글꼴에 없는 글자(한자)가 있으면 기기 글꼴로 쓴다 */
export function TitleText({
  k,
}: {
  k: "intro.title" | "intro.years" | "intro.notes" | "nav.awards" | "nav.friends" | "intro.end";
}) {
  const text = useT()(k);
  return <span className={titleFont(text.replaceAll("\u00a0", " "))}>{text}</span>;
}

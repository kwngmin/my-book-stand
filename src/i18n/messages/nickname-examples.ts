import type { Locale } from "../locales";

/**
 * 닉네임 칸이 비었을 때 보이는 예시. 저장하지 않는다. 바꾸려면 여기만 고친다.
 * 옮긴 말이 아니라 그 언어에서 쓸 법한 별명을 적는다. 사람 이름 · 상표 · 작품 속 인물은 피한다
 */
export const NICKNAME_EXAMPLES: Record<Locale, readonly string[]> = {
  ko: ["부커", "땅콩", "책벌레", "도토리", "구름이", "콩떡", "올빼미", "느림보"],
  en: ["Bookworm", "Peanut", "Night Owl", "Pickle", "Muffin", "Sprout", "Page Turner", "Sleepyhead"],
  "zh-Hans": ["书虫", "花生", "栗子", "夜猫子", "糯米团", "慢吞吞", "小土豆", "汤圆"],
  "zh-Hant": ["書蟲", "花生", "地瓜", "夜貓子", "麻糬", "慢半拍", "芋圓", "貪睡貓"],
  ja: ["本の虫", "まめ", "もち", "どんぐり", "だいふく", "ねぼすけ", "よふかし", "つんどく"],
};

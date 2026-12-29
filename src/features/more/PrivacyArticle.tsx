import { KoreanOnly } from "@/features/privacy/KoreanOnly";
import { PrivacyPolicy } from "@/features/privacy/PrivacyPolicy";
import { T } from "@/i18n/client";
import { Pane } from "./MorePanes";

/** 개인정보처리방침. 생김새는 공지사항의 글과 같다 */
export function PrivacyArticle({ level = 1 }: { level?: 1 | 2 }) {
  const Title = level === 1 ? "h1" : "h2";
  return (
    <Pane>
      <article className="pt-2">
        <Title className="border-b pb-4 text-xl leading-snug font-bold">
          <T k="privacy.title" />
        </Title>
        <KoreanOnly />
        <PrivacyPolicy />
      </article>
    </Pane>
  );
}

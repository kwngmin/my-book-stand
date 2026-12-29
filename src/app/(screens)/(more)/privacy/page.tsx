import type { Metadata } from "next";
import { PrivacyArticle } from "@/features/more/PrivacyArticle";
import { getT } from "@/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getT())("privacy.title"),
});

/** 개인정보처리방침. 로그인하지 않아도 본다 */
export default function PrivacyPage() {
  return <PrivacyArticle />;
}

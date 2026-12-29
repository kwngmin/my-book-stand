import type { Metadata } from "next";
import { Suspense } from "react";
import { NoticeArticle, NoticeSkeleton } from "@/features/more/NoticeArticle";
import { PrivacyArticle } from "@/features/more/PrivacyArticle";
import { loadNotice, loadNotices } from "@/features/notices/notice-data";
import { getT } from "@/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getT())("nav.more"),
});

/** 더 보기의 첫 화면. 목록은 틀(layout.tsx)에 있고, 두 열일 때 그 옆에 가장 새 공지를 보인다 */
export default function SupportPage() {
  return (
    <Suspense fallback={<NoticeSkeleton />}>
      <Newest />
    </Suspense>
  );
}

/** 공지가 없으면 늘 있는 글인 개인정보처리방침을 보인다 */
async function Newest() {
  const [first] = await loadNotices();
  const notice = first && (await loadNotice(first.id));
  return notice ? <NoticeArticle notice={notice} level={2} /> : <PrivacyArticle level={2} />;
}

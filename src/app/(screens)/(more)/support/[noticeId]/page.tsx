import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NoticeArticle, NoticeSkeleton } from "@/features/more/NoticeArticle";
import { loadNotice } from "@/features/notices/notice-data";
import { getT } from "@/i18n/server";

type Props = PageProps<"/support/[noticeId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const notice = await loadNotice((await params).noticeId);
  return { title: notice?.title ?? (await getT())("support.notices") };
}

export default function NoticePage({ params }: Props) {
  return (
    <Suspense fallback={<NoticeSkeleton />}>
      <Notice params={params} />
    </Suspense>
  );
}

async function Notice({ params }: Pick<Props, "params">) {
  const notice = await loadNotice((await params).noticeId);
  if (!notice) notFound();
  return <NoticeArticle notice={notice} />;
}

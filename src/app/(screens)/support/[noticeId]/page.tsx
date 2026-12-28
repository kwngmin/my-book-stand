import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { z } from "zod";
import { PreviousIcon } from "@/components/icons";
import { BoneLine, Pulse, SkeletonGroup } from "@/components/Loading";
import { TitledScreen } from "@/components/TitledScreen";
import { splitLinks } from "@/features/notices/links";
import { NoticeDate } from "@/features/notices/NoticeDate";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { getRepository } from "@/lib/repository";

type Props = PageProps<"/support/[noticeId]">;

/** 공개한 공지. 공개하지 않은 글과 없는 글은 똑같이 null */
const loadNotice = cache(async (id: string) => {
  await io();
  return z.uuid().safeParse(id).success ? (await getRepository()).findNotice(id) : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const notice = await loadNotice((await params).noticeId);
  return { title: notice?.title ?? (await getT())("support.notices") };
}

export default function NoticePage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <TitledScreen title={<BackToNotices />} plainTitle busy>
          <p className="sr-only">
            <T k="common.loading" />
          </p>
          <NoticeSkeleton />
        </TitledScreen>
      }
    >
      <NoticeBody params={params} />
    </Suspense>
  );
}

const BackToNotices = () => (
  <Link
    href="/support"
    className="-ml-[12px] inline-flex h-12 items-center gap-1 rounded-md pr-3 pl-1 -outline-offset-2"
  >
    <PreviousIcon />
    <T k="profile.support" />
  </Link>
);

const NoticeSkeleton = () => (
  <SkeletonGroup className="pt-2">
    <Pulse index={0}>
      <BoneLine width="70%" height={14} className="text-xl leading-snug" />
    </Pulse>
    <Pulse index={1} className="mt-1.5 border-b pb-4">
      <BoneLine width="25%" height={10} className="text-[13px]" />
    </Pulse>
    <div className="pt-5 leading-[1.75]">
      {["100%", "95%", "100%", "60%"].map((width, i) => (
        <Pulse key={i} index={i + 2}>
          <BoneLine width={width} height={12} />
        </Pulse>
      ))}
    </div>
  </SkeletonGroup>
);

async function NoticeBody({ params }: Pick<Props, "params">) {
  const notice = await loadNotice((await params).noticeId);
  if (!notice) notFound();
  return (
    <>
      <TitledScreen title={<BackToNotices />} plainTitle>
        <article className="animate-in pt-2 duration-200 fade-in-0">
          <h1 className="text-xl leading-snug font-bold wrap-anywhere">{notice.title}</h1>
          <NoticeDate
            at={notice.createdAt.toISOString()}
            className="mt-1.5 block border-b pb-4 text-[13px] text-muted-foreground"
          />
          <div className="pt-5 leading-[1.75] whitespace-pre-wrap wrap-anywhere">
            {splitLinks(notice.body.replace(/\r\n?/g, "\n")).map(({ text, href }, i) =>
              href ? (
                <a
                  key={i}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-tertiary underline underline-offset-4"
                >
                  {text}
                </a>
              ) : (
                text
              ),
            )}
          </div>
        </article>
      </TitledScreen>
    </>
  );
}

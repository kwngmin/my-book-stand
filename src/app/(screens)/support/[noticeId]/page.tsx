import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { z } from "zod";
import { AppBar } from "@/components/AppBar";
import { PreviousIcon } from "@/components/icons";
import { TitledScreen } from "@/components/TitledScreen";
import { splitLinks } from "@/features/notices/links";
import { NoticeDate } from "@/features/notices/NoticeDate";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { getRepository } from "@/lib/repository";
import { SupportBar } from "../SupportBar";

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
        <>
          <AppBar />
          <TitledScreen title={<T k="profile.support" />} busy />
        </>
      }
    >
      <NoticeBody params={params} />
    </Suspense>
  );
}

async function NoticeBody({ params }: Pick<Props, "params">) {
  const notice = await loadNotice((await params).noticeId);
  if (!notice) notFound();
  return (
    <>
      <SupportBar />
      <TitledScreen
        title={
          <Link
            href="/support"
            className="-ml-[12px] inline-flex h-12 items-center gap-1 rounded-md pr-3 pl-1 -outline-offset-2"
          >
            <PreviousIcon />
            <T k="profile.support" />
          </Link>
        }
        plainTitle
      >
        <article className="pt-2">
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
                  className="text-gold underline underline-offset-4"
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

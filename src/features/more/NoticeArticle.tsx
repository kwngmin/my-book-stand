import { BoneLine, Pulse, SkeletonGroup } from "@/components/Loading";
import { splitLinks } from "@/features/notices/links";
import { NoticeDate } from "@/features/notices/NoticeDate";
import { T } from "@/i18n/client";
import { Pane } from "./MorePanes";

/** 공지 하나. 더 보기의 첫 화면에서 목록 옆에 보일 때는 화면의 제목이 아니다(level 2) */
export function NoticeArticle({
  notice,
  level = 1,
}: {
  notice: { title: string; body: string; createdAt: Date };
  level?: 1 | 2;
}) {
  const Title = level === 1 ? "h1" : "h2";
  return (
    <Pane>
      <article className="animate-in pt-2 transition-none duration-200 fade-in-0">
        <Title className="text-xl leading-snug font-bold wrap-anywhere">{notice.title}</Title>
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
    </Pane>
  );
}

export const NoticeSkeleton = () => (
  <Pane>
    <p className="sr-only">
      <T k="common.loading" />
    </p>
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
  </Pane>
);

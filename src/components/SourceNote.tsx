import { cn } from "@/lib/utils";

interface SourceNoteProps {
  demo: boolean;
  /** 지금 펼친 책. 있으면 예스24 링크가 그 책의 상품 페이지로 간다 */
  book?: { title: string; link: string };
  className?: string;
}

/** 예스24 약관에 따른 출처 표기. 책 정보가 보이는 화면마다 둔다 */
export function SourceNote({ demo, book, className }: SourceNoteProps) {
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      {demo ? "예시 책 정보" : "도서 정보 제공"}
      {(book || !demo) && (
        <>
          :{" "}
          <a
            href={book?.link ?? "https://www.yes24.com"}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={book && `${book.title} — 예스24에서 보기(새 창)`}
            className="-mx-1.5 -my-1 inline-block px-1.5 py-1 underline underline-offset-2"
          >
            예스24
          </a>
        </>
      )}
    </p>
  );
}

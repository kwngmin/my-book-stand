import { cn } from "@/lib/utils";

/** 예스24 약관에 따른 출처 표기. 책 정보가 보이는 화면마다 둔다 */
export function SourceNote({ demo, className }: { demo: boolean; className?: string }) {
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      {demo ? (
        "예시 책 정보"
      ) : (
        <>
          도서 정보 제공:{" "}
          <a
            href="https://www.yes24.com"
            target="_blank"
            rel="noopener noreferrer"
            className="-mx-1.5 -my-1 inline-block px-1.5 py-1 underline underline-offset-2"
          >
            예스24
          </a>
        </>
      )}
    </p>
  );
}

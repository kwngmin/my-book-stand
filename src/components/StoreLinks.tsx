import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

interface StoreLinksProps {
  title: string;
  yes24Url: string;
  aladinUrl: string;
  /** 좁은 자리 — 새 창 표시를 빼고 한 줄에 넣는다 */
  compact?: boolean;
  /** 펼친 책 아래 — 손가락으로 누르기 좋게 키우고, 뒤가 비치지 않게 한다 */
  large?: boolean;
  className?: string;
}

/** 구매 이동. 예스24 상품 링크는 약관상 필수이고, 판매처가 구분되게 이름을 적는다 */
export function StoreLinks({
  title,
  yes24Url,
  aladinUrl,
  compact = false,
  large = false,
  className,
}: StoreLinksProps) {
  const stores = [
    { name: "예스24", href: yes24Url },
    { name: "알라딘", href: aladinUrl },
  ];
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {stores.map(({ name, href }) => (
        <a
          key={name}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${title} — ${name}에서 보기(새 창)`}
          className={cn(
            "inline-flex h-7 items-center gap-1 rounded-full border border-input px-2.5 text-xs font-medium whitespace-nowrap text-foreground hover:bg-accent",
            compact && "px-2",
            large && "h-9 bg-background px-3 text-[13px] max-[359px]:px-1.5",
          )}
        >
          {name}
          {!compact && !large && <ExternalLink className="size-3" aria-hidden />}
        </a>
      ))}
    </div>
  );
}

import { LibraryBig, Trophy } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "stand", label: "stand", Icon: LibraryBig },
  { key: "rank", label: "rank", Icon: Trophy },
] as const;

/** 화면 아래의 두 탭. standHref 는 내 책장(로그인 전이면 로그인)으로 간다 */
export function BottomTabs({ current, standHref }: { current?: "stand" | "rank"; standHref: string }) {
  return (
    <nav aria-label="주 메뉴" className="shrink-0 border-t bg-floor pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex h-14 max-w-md low:h-11">
        {TABS.map(({ key, label, Icon }) => (
          <li key={key} className="flex-1">
            <Link
              href={key === "stand" ? standHref : "/rank"}
              aria-current={current === key ? "page" : undefined}
              className={cn(
                "flex h-full flex-col items-center justify-center gap-0.5 low:flex-row low:gap-1.5 text-xs font-medium text-muted-foreground -outline-offset-4 hover:text-foreground",
                current === key && "text-gold hover:text-gold",
              )}
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

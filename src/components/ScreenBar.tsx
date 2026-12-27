"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  use,
  useEffect,
  useLayoutEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { ProfileMenu, type MenuViewer } from "@/features/account/ProfileMenu";
import { isPublicId } from "@/lib/public-id";
import { AppBar } from "./AppBar";

/** 화면을 받을 때 로그인해 있던 사람의 책장. 로그인하지 않았으면 null, 화면이 아직 알리지 않았으면 undefined */
type Seen = string | null | undefined;

const SeenContext = createContext<Seen>(undefined);
const TellContext = createContext<Dispatch<SetStateAction<Seen>>>(() => {});

export function ScreenBarProvider({ children }: { children: ReactNode }) {
  const [seenBy, setSeenBy] = useState<Seen>();
  return (
    <TellContext value={setSeenBy}>
      <SeenContext value={seenBy}>{children}</SeenContext>
    </TellContext>
  );
}

/**
 * 이 화면을 받은 사람을 앱바에 알린다. 다른 탭에서 로그아웃했거나 계정을 바꿨으면 공통 틀도 다시 받는다.
 * 떠난 화면은 가려진 채 남지만 이 정리는 떠날 때 돌아, 알린 것이 다음 화면에 남지 않는다
 */
export function SeenBy({ publicId }: { publicId: string | null }) {
  const tell = use(TellContext);
  useLayoutEffect(() => {
    tell(publicId);
    return () => tell(undefined);
  }, [tell, publicId]);
  return null;
}

/** 독서기록부 · 내 서재 · 둘러보기 · 어워드 · 고객센터의 앱바. 공통 틀에 있어 화면이 바뀌어도 같은 버튼이 그대로 남는다 */
export function ScreenBar({ viewer }: { viewer: (MenuViewer & { publicId: string }) | null }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const seenBy = use(SeenContext);
  const mine = viewer?.publicId ?? null;
  const shelf = /^\/s\/([^/]+)/.exec(pathname)?.[1] ?? null;
  const ranking = pathname === "/rank";
  // 어워드는 보던 책장에서 이어진 화면이다. 곧장 들어왔으면 내 책장으로 본다
  const from = params.get("from");
  const here = ranking ? (from && isPublicId(from) ? from : mine) : shelf;

  useEffect(() => {
    if (seenBy !== undefined && seenBy !== mine) router.refresh();
  }, [seenBy, mine, router]);

  return (
    <AppBar>
      <ProfileMenu
        key={mine}
        viewer={viewer}
        myShelfHref={mine && mine !== here ? `/s/${mine}` : null}
        shareParam={ranking ? "year" : undefined}
      />
    </AppBar>
  );
}

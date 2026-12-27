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
import { BackFromShelf } from "./BackFromShelf";

/** 화면이 앱바에 넣는 것. 앱바는 공통 틀에 하나만 있다 */
interface Parts {
  /** 이웃의 이름과 내 메모 */
  friend?: ReactNode;
  /** 이 화면에서 하는 일 */
  action?: ReactNode;
  /** 화면을 받을 때 로그인해 있던 사람의 책장. 로그인하지 않았으면 null */
  seenBy?: string | null;
}

const PartsContext = createContext<Parts>({});
const PutContext = createContext<Dispatch<SetStateAction<Parts>>>(() => {});

export function ScreenBarProvider({ children }: { children: ReactNode }) {
  const [parts, setParts] = useState<Parts>({});
  return (
    <PutContext value={setParts}>
      <PartsContext value={parts}>{children}</PartsContext>
    </PutContext>
  );
}

/** 떠난 화면은 가려진 채 남지만 이 정리는 떠날 때 돌아, 넣은 것이 다음 화면의 앱바에 남지 않는다 */
function usePart<K extends keyof Parts>(name: K, value: Parts[K]) {
  const put = use(PutContext);
  useLayoutEffect(() => {
    put((parts) => ({ ...parts, [name]: value }));
    return () => put((parts) => ({ ...parts, [name]: undefined }));
  }, [put, name, value]);
}

/** 보이는 동안에만 앱바에 children 을 넣는다 */
export function BarPart({ name, children }: { name: "friend" | "action"; children: ReactNode }) {
  usePart(name, children);
  return null;
}

/** 이 화면을 받은 사람을 앱바에 알린다. 다른 탭에서 로그아웃했거나 계정을 바꿨으면 공통 틀도 다시 받는다 */
export function SeenBy({ publicId }: { publicId: string | null }) {
  usePart("seenBy", publicId);
  return null;
}

/** 한해책장 · 모든책장 · 둘러보기 · 어워드 · 고객센터의 앱바. 공통 틀에 있어 화면이 바뀌어도 같은 버튼이 그대로 남는다 */
export function ScreenBar({ viewer }: { viewer: (MenuViewer & { publicId: string }) | null }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const { friend, action, seenBy } = use(PartsContext);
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
    <AppBar
      back={shelf !== null && shelf !== mine && <BackFromShelf signedIn={viewer !== null} />}
      friend={friend}
      action={action}
    >
      <ProfileMenu
        key={mine}
        viewer={viewer}
        myShelfHref={mine && mine !== here ? `/s/${mine}` : null}
        shareParam={ranking ? "year" : undefined}
      />
    </AppBar>
  );
}

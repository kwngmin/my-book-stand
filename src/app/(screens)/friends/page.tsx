import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { SeenBy } from "@/components/ScreenBar";
import { TitledScreen } from "@/components/TitledScreen";
import { buttonVariants } from "@/components/ui/button";
import { nicknameOf } from "@/features/account/nickname";
import { Explore } from "@/features/friends/Explore";
import { ExploreTitle } from "@/features/friends/ExploreTitle";
import { FriendsLoading } from "@/features/friends/FriendsLoading";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { getViewer } from "@/lib/auth/viewer";
import { getRepository } from "@/lib/repository";
import { cn } from "@/lib/utils";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("nav.friends") });

export default function FriendsPage() {
  return (
    <Suspense fallback={<FriendsLoading />}>
      <MyFriends />
    </Suspense>
  );
}

async function MyFriends() {
  await io();
  const viewer = await getViewer();
  if (viewer) {
    const friends = await (await getRepository()).listFriends(viewer.id);
    return (
      <>
        <SeenBy publicId={viewer.publicId} />
        <Explore
          friends={friends.map((friend) => ({
            publicId: friend.publicId,
            nickname: nicknameOf(friend),
            memo: friend.memo,
          }))}
        />
      </>
    );
  }
  return (
    <>
      <SeenBy publicId={null} />
      <TitledScreen title={<ExploreTitle />}>
        <div className="grid justify-items-center gap-5 py-20 text-center text-balance [&:lang(ko)]:break-keep">
          <p className="text-muted-foreground">
            <T k="friends.signedOut" />
          </p>
          <Link href="/login" className={cn(buttonVariants(), "h-12 px-5")}>
            <T k="profile.login" />
          </Link>
        </div>
      </TitledScreen>
    </>
  );
}

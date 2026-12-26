import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { AppBar } from "@/components/AppBar";
import { TitledScreen } from "@/components/TitledScreen";
import { buttonVariants } from "@/components/ui/button";
import { nicknameOf } from "@/features/account/nickname";
import { ProfileMenu } from "@/features/account/ProfileMenu";
import { Friends } from "@/features/friends/Friends";
import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
import { getViewer } from "@/lib/auth/viewer";
import { getRepository } from "@/lib/repository";
import { cn } from "@/lib/utils";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("nav.friends") });

export default function FriendsPage() {
  return (
    <Suspense
      fallback={
        <>
          <AppBar />
          <TitledScreen title={<T k="nav.friends" />} busy />
        </>
      }
    >
      <MyFriends />
    </Suspense>
  );
}

async function MyFriends() {
  await io();
  const viewer = await getViewer();
  const friends = viewer ? await (await getRepository()).listFriends(viewer.id) : [];
  return (
    <>
      <AppBar>
        <ProfileMenu
          viewer={viewer && { nickname: nicknameOf(viewer) }}
          myShelfHref={viewer && `/s/${viewer.publicId}`}
        />
      </AppBar>
      <TitledScreen title={<T k="nav.friends" />}>
        {viewer ? (
          <Friends
            friends={friends.map((friend) => ({
              publicId: friend.publicId,
              nickname: nicknameOf(friend),
              memo: friend.memo,
            }))}
          />
        ) : (
          <div className="grid justify-items-center gap-5 py-20 text-center text-balance [&:lang(ko)]:break-keep">
            <p className="text-muted-foreground">
              <T k="friends.signedOut" />
            </p>
            <Link href="/login" className={cn(buttonVariants(), "h-12 px-5")}>
              <T k="profile.login" />
            </Link>
          </div>
        )}
      </TitledScreen>
    </>
  );
}

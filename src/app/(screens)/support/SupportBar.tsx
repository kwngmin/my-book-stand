import { AppBar } from "@/components/AppBar";
import { nicknameOf } from "@/features/account/nickname";
import { ProfileMenu } from "@/features/account/ProfileMenu";
import { getViewer } from "@/lib/auth/viewer";

/** 고객센터의 앱바. 로그인하지 않아도 본다 */
export async function SupportBar() {
  const viewer = await getViewer();
  return (
    <AppBar>
      <ProfileMenu
        viewer={viewer && { nickname: nicknameOf(viewer) }}
        myShelfHref={viewer && `/s/${viewer.publicId}`}
      />
    </AppBar>
  );
}

// 브라우저에서만 쓴다. 문서가 살아 있는 동안 남는다. 공통 틀의 툴바가 채운다
let mine: string | null | undefined;

/** 보는 사람의 책장. 로그인하지 않았으면 null, 공통 틀이 아직 알려 주지 않았으면 undefined */
export const myShelf = () => mine;

/** 보는 사람이 바뀌었으면(다른 탭에서 로그아웃하거나 계정을 바꿨다) 앞사람의 책장이 가려진 채 남아 있으므로 문서를 새로 받는다 */
export const noteViewer = (shelf: string | null) => {
  if (mine && mine !== shelf) window.location.reload();
  else mine = shelf;
};

let asking = false;
/**
 * 지금 로그인한 사람이 화면을 받을 때의 그 사람인지 서버에 묻는다. 로그아웃했거나 계정을 바꿨으면 문서를 새로 받아
 * 받아 둔 화면을 모두 버리고, 로그인하지 않았다가 했으면 onSignedIn 을 부른다. 연결이 끊겼으면 그대로 둔다
 */
export async function askViewer(onSignedIn: () => void) {
  if (asking || mine === undefined) return;
  asking = true;
  try {
    const response = await fetch("/api/viewer");
    if (!response.ok) return;
    const { shelf } = (await response.json()) as { shelf: string | null };
    if (mine === null && shelf) onSignedIn();
    else noteViewer(shelf);
  } catch {
    // 연결이 끊겼다
  } finally {
    asking = false;
  }
}

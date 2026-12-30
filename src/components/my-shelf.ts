// 브라우저에서만 쓴다. 문서가 살아 있는 동안 남는다. 공통 틀의 내비게이션이 채운다
let mine: string | null | undefined;

/** 보는 사람의 책장. 로그인하지 않았으면 null, 공통 틀이 아직 알려 주지 않았으면 undefined */
export const myShelf = () => mine;

/** 같은 브라우저의 다른 탭. 서버에서 그릴 때는 없다 */
const channel = (name: string) =>
  typeof window === "undefined" || !("BroadcastChannel" in window) ? null : new BroadcastChannel(name);
const tabs = channel("viewer");
const names = channel("nickname");

/** 이 탭이 지금 누구로 열렸는지 다른 탭에 알린다. 로그아웃하거나 계정을 바꾼 탭이 부르게 된다 */
export const announceViewer = (shelf: string | null) => tabs?.postMessage(shelf);

/** 다른 탭이 나와 다른 사람으로 열렸을 때 run 을 부른다. 돌려주는 것은 그만 듣는 함수다 */
export const onOtherViewer = (run: () => void) => {
  const hear = ({ data }: MessageEvent<string | null>) => {
    if (mine !== undefined && data !== mine) run();
  };
  tabs?.addEventListener("message", hear);
  return () => tabs?.removeEventListener("message", hear);
};

interface Renamed {
  shelf: string;
  nickname: string;
}

/** 닉네임을 바꿨다고 다른 탭에 알린다. 보내기만 하고 어디에도 남기지 않는다 */
export const announceNickname = (renamed: Renamed) => names?.postMessage(renamed);

/** 다른 탭에서 이 책장 주인의 닉네임을 바꿨을 때 run 을 부른다. 돌려주는 것은 그만 듣는 함수다 */
export const onNickname = (shelf: string, run: (nickname: string) => void) => {
  const hear = ({ data }: MessageEvent<Renamed>) => {
    if (data.shelf === shelf) run(data.nickname);
  };
  names?.addEventListener("message", hear);
  return () => names?.removeEventListener("message", hear);
};

/**
 * 앞사람의 것이 남은 문서를 버리고 새로 받는다. 새 문서가 오기까지 한 번 더 기다리므로 그동안은 가려 둔다.
 * 오는 중에 뒤로 가면 그 요청이 끊긴다. 가려진 채 남지 않게 다시 받는다
 */
export const dropDocument = () => {
  document.body.style.opacity = "0"; // visibility 는 안쪽에서 되돌리는 곳이 있다
  window.addEventListener("popstate", () => window.location.reload());
  window.location.reload();
};

/** 보는 사람이 바뀌었으면(다른 탭에서 로그아웃하거나 계정을 바꿨다) 앞사람의 책장이 가려진 채 남아 있으므로 문서를 새로 받는다 */
export const noteViewer = (shelf: string | null) => {
  if (mine && mine !== shelf) dropDocument();
  else if (mine !== shelf) {
    mine = shelf;
    announceViewer(shelf);
  }
};

/** 문서를 연 주소. 공통 틀의 묶음에 있어 문서를 열 때 정해진다 */
const openedAt = typeof window === "undefined" ? "" : window.location.pathname;
/** 문서와 함께 온 화면이면 방금 읽은 것이고, 아니면 미리 받아 둔 것이라 몇 분 전의 것일 수 있다 */
export const cameWithDocument = (pathname: string) => pathname === openedAt;

let held = false;
/** 문서를 붙잡아 둔 사이에 로그인이 풀린 것을 알았는지 */
let signedOut = false;
/**
 * 쓰던 문의를 잃지 않게, 로그인이 풀려도 문서를 버리지 않고 기다린다. 다른 계정으로 바뀌었으면 기다리지 않는다.
 * 돌려주는 것은 그만 붙잡는 함수다. 그사이 로그인이 풀렸으면 다시 물어, 여전히 그러면 그때 버린다
 */
export const holdDocument = () => {
  held = true;
  return () => {
    held = false;
    if (signedOut) void askViewer(() => {});
    signedOut = false;
  };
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
    else if (held && shelf === null) signedOut = true;
    else noteViewer(shelf);
  } catch {
    // 연결이 끊겼다
  } finally {
    asking = false;
  }
}

// 브라우저에서만 쓴다. 문서가 살아 있는 동안 남는다. 공통 틀의 툴바가 채운다
let mine: string | null | undefined;

/** 보는 사람의 책장. 로그인하지 않았으면 null, 공통 틀이 아직 알려 주지 않았으면 undefined */
export const myShelf = () => mine;

/** 보는 사람이 바뀌었으면(다른 탭에서 로그아웃하거나 계정을 바꿨다) 앞사람의 책장이 가려진 채 남아 있으므로 문서를 새로 받는다 */
export const noteViewer = (shelf: string | null) => {
  if (mine && mine !== shelf) window.location.reload();
  else mine = shelf;
};

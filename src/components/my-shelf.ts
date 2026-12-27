// 브라우저에서만 쓴다. 공통 틀의 툴바가 채운다
let mine: string | null | undefined;

/** 보는 사람의 책장. 로그인하지 않았으면 null, 공통 틀이 아직 알려 주지 않았으면 undefined */
export const myShelf = () => mine;

export const noteViewer = (shelf: string | null) => {
  mine = shelf;
};

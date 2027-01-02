/**
 * 연도마다 책장을 고치고 저장하는 일. 저장이 끝나기 전에 읽은 책장은 옛것이라 쓰지 않고, 그래서 못 맞춘 연도는 저장이
 * 끝난 뒤 한 번 다시 맞춘다. 저장하는 사이에 책장 화면이 버려지고 새로 만들어질 수 있어 화면 밖에 둔다.
 * 내 서재의 목록은 library-memory.ts 가 따로 지킨다
 */
const saving = new Map<number, number>();
const edits = new Map<number, number>();
/** 서버와 다시 맞춰야 하는 연도 */
const owed = new Set<number>();
/** 지금 보이는 책장 화면이 그 연도를 다시 맞추는 방법 */
let live: ((year: number) => void) | null = null;

export const isSaving = (year: number) => saving.has(year);
export const noteEdit = (year: number) => void edits.set(year, (edits.get(year) ?? 0) + 1);

const total = () => [...edits.values()].reduce((sum, n) => sum + n, 0);

/** 읽기를 시작할 때 부른다. 돌려주는 것은 읽은 그 연도(year)와 모든 연도(all)가 아직 새것인지다 */
export function startReading(year: number) {
  const [seen, seenAll] = [edits.get(year), total()];
  return {
    year: () => !saving.has(year) && seen === edits.get(year),
    all: () => saving.size === 0 && seenAll === total(),
  };
}

const settle = (year: number) => {
  if (!live || saving.has(year) || !owed.delete(year)) return;
  live(year);
};

/** 그 연도를 서버와 다시 맞춘다. 저장하는 중이거나 책장이 보이지 않으면 그 뒤로 미룬다 */
export const renew = (year: number) => {
  owed.add(year);
  settle(year);
};

/** 책장 화면이 나타났다. 돌려주는 것은 떠날 때 부른다 */
export const showShelf = (refresh: (year: number) => void) => {
  live = refresh;
  return () => {
    if (live === refresh) live = null;
  };
};

/** 그 연도의 것을 저장한다. 시작과 끝을 모두 고친 것으로 세어, 그사이 걸친 답을 버리게 한다 */
export async function saveYear<T>(year: number, save: Promise<T>): Promise<T> {
  saving.set(year, (saving.get(year) ?? 0) + 1);
  noteEdit(year);
  try {
    return await save;
  } finally {
    const left = saving.get(year)! - 1;
    if (left > 0) saving.set(year, left);
    else saving.delete(year);
    noteEdit(year);
    // 저장하지 못해 되돌리거나 다음 순서를 보내는 일이 먼저다
    setTimeout(() => settle(year));
  }
}

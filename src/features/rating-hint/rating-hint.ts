/** 닫으면 이만큼(ms) 띄우지 않는다 */
export const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;
/** 이 기기의 localStorage 에 두는 이름. 값은 언제까지 띄우지 않을지의 시각(ms) 하나다 */
export const SNOOZE_KEY = "rating-hint-until";

/**
 * 별점 안내를 받을 사람인지. 추가한 것이 있고 어느 해에도 별점을 준 적이 없다.
 * 조건은 여기서만 정한다. 해마다 다시 띄우려면 ratedYears 에 올해가 있는지를 보면 된다
 */
export const needsRatingHint = (library: readonly { ratedYears: readonly number[] }[]) =>
  library.length > 0 && library.every(({ ratedYears }) => ratedYears.length === 0);

/** 저장소를 막아 둔 브라우저에서도 이 문서에서는 다시 띄우지 않는다 */
let snoozedUntil = 0;

export function snoozeRatingHint() {
  snoozedUntil = Date.now() + SNOOZE_MS;
  try {
    localStorage.setItem(SNOOZE_KEY, String(snoozedUntil));
  } catch {}
}

export function isRatingHintSnoozed() {
  const now = Date.now();
  // 기기의 시계가 앞서 있을 때 적은 것이 몇 달씩 막지 않게, 7일보다 먼 시각은 버린다
  const holds = (until: number) => until > now && until - now <= SNOOZE_MS;
  let stored = 0;
  try {
    stored = Number(localStorage.getItem(SNOOZE_KEY));
  } catch {}
  return holds(snoozedUntil) || holds(stored);
}

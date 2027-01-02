import { expect, test, vi } from "vitest";
import { noteEdit, renew, saveYear, showShelf, startReading } from "@/features/bookshelf/shelf-saves";

const hold = () => {
  let [finish, fail] = [() => {}, () => {}];
  const save = new Promise<void>((resolve, reject) => ([finish, fail] = [resolve, reject]));
  return { save, finish, fail };
};
const settled = () => new Promise((resolve) => setTimeout(resolve));

test("저장하는 사이에 걸친 답은 그 연도만 옛것이고, 권수는 모든 연도가 옛것이다", async () => {
  const before = startReading(2026);
  const { save, finish } = hold();
  const saving = saveYear(2026, save);
  const [during, other] = [startReading(2026), startReading(2025)];
  expect([before.year(), during.year(), other.year(), other.all()]).toEqual([false, false, true, false]);
  finish();
  await saving;
  // 저장하는 중에 읽기 시작했으면 끝난 뒤에 와도 옛것일 수 있다
  expect([during.year(), other.year(), other.all()]).toEqual([false, true, false]);
  const after = startReading(2026);
  expect([after.year(), after.all()]).toEqual([true, true]);
  noteEdit(2026);
  expect(after.year()).toBe(false);
});

test("저장하는 동안 미룬 것은 잇단 저장이 모두 끝난 뒤 한 번만 맞춘다", async () => {
  const refresh = vi.fn();
  const leave = showShelf(refresh);
  const [first, second] = [hold(), hold()];
  const saves = [saveYear(2026, first.save), saveYear(2026, second.save)];
  renew(2026);
  renew(2026);
  first.finish();
  await saves[0];
  await settled();
  expect(refresh).not.toHaveBeenCalled();
  second.finish();
  await saves[1];
  await settled();
  expect(refresh.mock.calls).toEqual([[2026]]);
  // 미룬 것이 없으면 저장만으로는 묻지 않는다
  await saveYear(2026, Promise.resolve());
  await settled();
  expect(refresh).toHaveBeenCalledTimes(1);
  leave();
});

test("저장하지 못해 되돌린 쪽에서 또 맞추라고 해도 한 번만 묻는다", async () => {
  const refresh = vi.fn();
  const leave = showShelf(refresh);
  const { save, fail } = hold();
  const saving = saveYear(2026, save).catch(() => renew(2026));
  renew(2026);
  fail();
  await saving;
  await settled();
  expect(refresh).toHaveBeenCalledTimes(1);
  leave();
});

test("책장이 가려져 있으면 미루고, 새로 나타난 책장이 맞춘다", () => {
  const [old, next] = [vi.fn(), vi.fn()];
  const leaveOld = showShelf(old);
  const leave = showShelf(next);
  leaveOld();
  renew(2026);
  expect([old.mock.calls.length, next.mock.calls.length]).toEqual([0, 1]);
  leave();
  renew(2026);
  expect(next).toHaveBeenCalledTimes(1);
});

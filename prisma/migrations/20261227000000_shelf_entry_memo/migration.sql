-- 더하기만 한다. 이 스키마 위에서 이전 버전의 앱도 그대로 돈다(새 열은 비워 둔다).

-- AlterTable
-- 책장 주인만 쓰고 보는 메모. NULL 이면 없다
ALTER TABLE "shelf_entries" ADD COLUMN "memo" TEXT;

-- 길이를 DB 에서도 지킨다
ALTER TABLE "shelf_entries" ADD CONSTRAINT "shelf_entries_memo_check" CHECK (char_length("memo") BETWEEN 1 AND 1000);

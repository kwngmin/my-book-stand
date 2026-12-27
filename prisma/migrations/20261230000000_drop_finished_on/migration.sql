-- 읽은 날은 어디에서도 쓰지 않는다. 열을 읽고 쓰던 이전 버전의 앱은 이 스키마에서 돌지 않으므로, 새 앱을 먼저 올린 뒤 적용한다.
-- 날짜가 적힌 줄이 하나라도 있으면 아무것도 지우지 않고 실패한다. 살펴보고 지우는 사이에 새 날짜가 들어오지 않게 표를 잠근다.
DO $$
BEGIN
    LOCK TABLE "shelf_entries" IN ACCESS EXCLUSIVE MODE;

    IF EXISTS (SELECT 1 FROM "shelf_entries" WHERE "finished_on" IS NOT NULL) THEN
        RAISE EXCEPTION 'shelf_entries.finished_on 에 날짜가 남아 있어 열을 지우지 않았습니다';
    END IF;

    ALTER TABLE "shelf_entries" DROP CONSTRAINT "shelf_entries_finished_on_check";
    ALTER TABLE "shelf_entries" DROP COLUMN "finished_on";
END
$$;

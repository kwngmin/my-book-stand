-- 더하기만 한다. 이 스키마 위에서 이전 버전의 앱도 그대로 돈다(새 열은 비워 두고, 새 표는 쓰지 않는다).

-- AlterTable
-- 직접 정한 순서. NULL 이면 정하지 않은 책이라 지금까지의 순서(읽은 날 · 꽂은 때)를 따른다. 그래서 기존 줄은 고치지 않는다.
ALTER TABLE "shelf_entries" ADD COLUMN "position" INTEGER;

-- CreateTable
CREATE TABLE "shelf_years" (
    "profile_id" UUID NOT NULL,
    "year" SMALLINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shelf_years_pkey" PRIMARY KEY ("profile_id","year")
);

-- AddForeignKey
ALTER TABLE "shelf_years" ADD CONSTRAINT "shelf_years_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS 를 켜고 정책은 두지 않는다(다른 표와 같다)
ALTER TABLE "shelf_years" ENABLE ROW LEVEL SECURITY;

-- 이미 책이 있는 연도를 옮겨 적는다. 마지막 책을 빼도 그 연도가 남는다
INSERT INTO "shelf_years" ("profile_id", "year")
SELECT DISTINCT "profile_id", "year" FROM "shelf_entries";

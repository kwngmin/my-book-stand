-- CreateTable
CREATE TABLE "profiles" (
    "id" UUID NOT NULL,
    "public_id" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shelf_entries" (
    "id" UUID NOT NULL,
    "profile_id" UUID NOT NULL,
    "isbn13" CHAR(13) NOT NULL,
    "item_id" INTEGER NOT NULL,
    "year" SMALLINT NOT NULL,
    "finished_on" DATE,
    "rating" SMALLINT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shelf_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profiles_public_id_key" ON "profiles"("public_id");

-- CreateIndex
CREATE INDEX "shelf_entries_year_isbn13_idx" ON "shelf_entries"("year", "isbn13");

-- CreateIndex
CREATE UNIQUE INDEX "shelf_entries_profile_id_year_isbn13_key" ON "shelf_entries"("profile_id", "year", "isbn13");

-- AddForeignKey
ALTER TABLE "shelf_entries" ADD CONSTRAINT "shelf_entries_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- 값의 범위를 DB 에서도 지킨다
ALTER TABLE "shelf_entries" ADD CONSTRAINT "shelf_entries_rating_check" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "shelf_entries" ADD CONSTRAINT "shelf_entries_isbn13_check" CHECK ("isbn13" ~ '^97[89][0-9]{10}$');
ALTER TABLE "shelf_entries" ADD CONSTRAINT "shelf_entries_finished_on_check" CHECK ("finished_on" IS NULL OR EXTRACT(YEAR FROM "finished_on") = "year");

-- RLS 를 켜고 정책은 두지 않는다: Supabase Data API(anon · authenticated)로는 한 줄도 읽거나 쓸 수 없다.
-- 앱은 Prisma(테이블 소유자 또는 BYPASSRLS 역할)로만 접근한다.
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "shelf_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "_prisma_migrations" ENABLE ROW LEVEL SECURITY;

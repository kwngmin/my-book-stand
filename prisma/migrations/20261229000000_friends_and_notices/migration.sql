-- 더하기만 한다. 기존 표와 줄은 바꾸지 않으므로 이 스키마 위에서 이전 버전의 앱도 그대로 돈다.

-- CreateTable
-- 프렌즈. profile_id 가 friend_id 의 책장을 자기 목록에 저장했다(한 방향). memo 는 profile_id 만 본다
CREATE TABLE "friends" (
    "profile_id" UUID NOT NULL,
    "friend_id" UUID NOT NULL,
    "memo" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "friends_pkey" PRIMARY KEY ("profile_id", "friend_id"),
    CONSTRAINT "friends_not_self_check" CHECK ("profile_id" <> "friend_id"),
    -- 길이를 DB 에서도 지킨다
    CONSTRAINT "friends_memo_check" CHECK (char_length("memo") BETWEEN 1 AND 20)
);

-- CreateTable
-- 공지사항. Supabase 의 표 편집기에서 title · body · published 만 채운다. 나머지는 기본값이 채운다
CREATE TABLE "notices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    -- true 로 바꾸기 전에는 어디에도 나가지 않는다
    "published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
-- 탈퇴한 사람을 남의 목록에서 지울 때 쓴다
CREATE INDEX "friends_friend_id_idx" ON "friends"("friend_id");

-- AddForeignKey
-- 탈퇴하면 그 사람의 목록이 지워지고
ALTER TABLE "friends" ADD CONSTRAINT "friends_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
-- 남의 목록에서도 그 사람이 사라진다
ALTER TABLE "friends" ADD CONSTRAINT "friends_friend_id_fkey" FOREIGN KEY ("friend_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS 를 켜고 정책은 두지 않는다(다른 표와 같다)
ALTER TABLE "friends" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notices" ENABLE ROW LEVEL SECURITY;

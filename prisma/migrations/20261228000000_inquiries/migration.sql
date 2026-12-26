-- 더하기만 한다. 기존 표는 건드리지 않으므로 이 스키마 위에서 이전 버전의 앱도 그대로 돈다.

-- CreateTable
-- 이용자가 보낸 문의. email 은 답장을 받으려는 사람만, profile_id 는 로그인하고 보냈을 때만 남는다
CREATE TABLE "inquiries" (
    "id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "email" TEXT,
    "profile_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inquiries_pkey" PRIMARY KEY ("id"),
    -- 길이를 DB 에서도 지킨다
    CONSTRAINT "inquiries_content_check" CHECK (char_length("content") BETWEEN 1 AND 1000),
    CONSTRAINT "inquiries_email_check" CHECK (char_length("email") BETWEEN 3 AND 254)
);

-- CreateIndex
CREATE INDEX "inquiries_created_at_idx" ON "inquiries"("created_at");

-- CreateIndex
CREATE INDEX "inquiries_profile_id_created_at_idx" ON "inquiries"("profile_id", "created_at");

-- AddForeignKey
-- 탈퇴하면 그 사람이 보낸 문의도 지운다(이메일은 개인정보다)
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS 를 켜고 정책은 두지 않는다(다른 표와 같다)
ALTER TABLE "inquiries" ENABLE ROW LEVEL SECURITY;

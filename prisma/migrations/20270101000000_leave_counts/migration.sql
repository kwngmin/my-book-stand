-- 더하기만 한다. 기존 표는 건드리지 않으므로 이 스키마 위에서 이전 버전의 앱도 그대로 돈다.
-- 이 표가 아직 없어도 새 앱에서 탈퇴할 수 있다(개수만 세지 못한다).

-- CreateTable
-- 달마다 탈퇴한 사람의 수. 이유(reason)와 간편 로그인 방식(provider)을 따로 센다. 한 줄로 엮으면 사람이 적을 때
-- 누구인지 짐작될 수 있다. 계정 id · 회원번호 · 닉네임 · 시각은 남기지 않는다
CREATE TABLE "leave_counts" (
    -- 한국 시간의 연 · 월(2027-01)
    "month" CHAR(7) NOT NULL,
    "kind" TEXT NOT NULL,
    -- 받는 값은 앱이 정한다. 이유나 방식을 더할 때 DB 는 고치지 않아도 된다
    "value" TEXT NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "leave_counts_pkey" PRIMARY KEY ("month", "kind", "value"),
    CONSTRAINT "leave_counts_month_check" CHECK ("month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
    CONSTRAINT "leave_counts_kind_check" CHECK ("kind" IN ('reason', 'provider')),
    CONSTRAINT "leave_counts_count_check" CHECK ("count" > 0)
);

-- RLS 를 켜고 정책은 두지 않는다(다른 표와 같다)
ALTER TABLE "leave_counts" ENABLE ROW LEVEL SECURITY;

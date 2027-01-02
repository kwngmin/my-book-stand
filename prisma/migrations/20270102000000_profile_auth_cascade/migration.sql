-- 인증 계정(auth.users)이 지워지면 프로필도, 이어서 책 · 연도 · 문의도 지워진다. 같은 계정을 쓰는 다른 서비스에서 탈퇴해도 그렇다.
-- 열과 줄은 바꾸지 않으므로 이전 버전의 앱도 그대로 돈다.
--
-- 적용 전(읽기 전용): 인증 계정이 없는 프로필의 수. 0 이 아니면 적용이 실패하고 아무것도 바뀌지 않는다
--   SELECT count(*) FROM public.profiles p WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.id);
-- 적용할 역할에 외래 키를 걸 권한이 있는지(true 여야 한다)
--   SELECT has_table_privilege('auth.users', 'REFERENCES');
-- 적용 뒤(읽기 전용): 한 줄(auth.users · c · true)이 나와야 한다. 비어 있으면 아래에서 건너뛴 것이다
--   SELECT confrelid::regclass, confdeltype, convalidated FROM pg_constraint
--   WHERE conrelid = 'public.profiles'::regclass AND conname = 'profiles_id_fkey';
-- 되돌리기: 지워진 줄은 돌아오지 않는다
--   ALTER TABLE public.profiles DROP CONSTRAINT profiles_id_fkey;
DO $$
BEGIN
    -- auth 는 Supabase 가 만든다. 없는 DB(로컬 · shadow · 시험)에서는 건너뛴다
    IF to_regclass('auth.users') IS NOT NULL THEN
        ALTER TABLE "profiles" ADD CONSTRAINT "profiles_id_fkey"
            FOREIGN KEY ("id") REFERENCES auth.users ("id") ON DELETE CASCADE;
    END IF;
END
$$;

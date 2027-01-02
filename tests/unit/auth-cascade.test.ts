import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, expect, test } from "vitest";

// 메모리 Postgres 에 auth.users 를 흉내 낸다. 역할도 Supabase 처럼 나눈다: 앱(app)은 auth 의 주인이 아니고,
// 계정을 지우는 쪽(auth_admin)은 public 에 아무 권한이 없다. Supabase 자체를 확인하는 시험은 아니다.
const DIR = "prisma/migrations";
const NAMES = readdirSync(DIR)
  .filter((name) => /^\d/.test(name))
  .sort();
const CASCADE = "20270102000000_profile_auth_cascade";
const sql = (name: string) => readFileSync(`${DIR}/${name}/migration.sql`, "utf8");

const [GONE, KEPT] = ["00000000-0000-4000-8000-00000000000a", "00000000-0000-4000-8000-00000000000b"];
const TABLES = {
  profiles: "id",
  shelf_entries: "profile_id",
  shelf_years: "profile_id",
  inquiries: "profile_id",
};

let db: PGlite;
afterEach(() => db.close());

const as = async (role: string, query: string) => {
  await db.exec(`SET ROLE ${role}`);
  try {
    await db.exec(query);
  } finally {
    await db.exec("RESET ROLE");
  }
};
const join = (id: string) =>
  as(
    "app",
    `INSERT INTO profiles (id, public_id, display_name) VALUES ('${id}', '${id}', '이름');
     INSERT INTO shelf_entries (id, profile_id, isbn13, item_id, year) VALUES (gen_random_uuid(), '${id}', '9780000000001', 1, 2026);
     INSERT INTO shelf_years (profile_id, year) VALUES ('${id}', 2026);
     INSERT INTO inquiries (id, content, profile_id) VALUES (gen_random_uuid(), '문의', '${id}');`,
  );
/** 표마다 남은 줄의 주인 */
const owners = async () => {
  const read = async ([table, column]: [string, string]) =>
    (await db.query<{ id: string }>(`SELECT ${column} AS id FROM ${table} ORDER BY 1`)).rows.map(
      ({ id }) => id,
    );
  return Promise.all(Object.entries(TABLES).map(read));
};
const keys = async () =>
  (
    await db.query(
      `SELECT confrelid::regclass::text AS "to", confdeltype AS "onDelete", convalidated AS "checked"
       FROM pg_constraint WHERE conrelid = 'public.profiles'::regclass AND conname = 'profiles_id_fkey'`,
    )
  ).rows;

/** 외래 키를 걸기 직전까지의 DB */
async function start({ auth }: { auth: boolean }) {
  db = await PGlite.create();
  await db.exec("CREATE ROLE app; CREATE ROLE auth_admin; GRANT USAGE, CREATE ON SCHEMA public TO app;");
  if (auth)
    await db.exec(`CREATE SCHEMA auth AUTHORIZATION auth_admin; CREATE TABLE auth.users (id uuid PRIMARY KEY);
      ALTER TABLE auth.users OWNER TO auth_admin; ALTER TABLE auth.users ENABLE ROW LEVEL SECURITY;
      GRANT USAGE ON SCHEMA auth TO app; GRANT REFERENCES ON auth.users TO app;`);
  for (const name of NAMES.filter((name) => name < CASCADE)) await as("app", sql(name));
}

test("인증 계정이 지워지면 그 사람의 프로필 · 책 · 연도 · 문의만 지워지고, 되돌리면 이어지지 않는다", async () => {
  await start({ auth: true });
  await db.exec(`INSERT INTO auth.users VALUES ('${GONE}'), ('${KEPT}')`);
  await join(GONE);
  await join(KEPT);
  await as("app", sql(CASCADE));
  expect(await keys()).toEqual([{ to: "auth.users", onDelete: "c", checked: true }]);

  await expect(as("auth_admin", "DELETE FROM public.profiles")).rejects.toThrow("permission denied");
  await as("auth_admin", `DELETE FROM auth.users WHERE id = '${GONE}'`);
  expect(await owners()).toEqual([[KEPT], [KEPT], [KEPT], [KEPT]]);
  // 계정이 없는 id 로는 프로필이 만들어지지 않는다
  await expect(join(GONE)).rejects.toThrow("profiles_id_fkey");

  await as("app", "ALTER TABLE public.profiles DROP CONSTRAINT profiles_id_fkey");
  await as("auth_admin", `DELETE FROM auth.users WHERE id = '${KEPT}'`);
  expect(await owners()).toEqual([[KEPT], [KEPT], [KEPT], [KEPT]]);
});

test("인증 계정이 없는 프로필이 있으면 적용되지 않고 기록은 그대로다", async () => {
  await start({ auth: true });
  await db.exec(`INSERT INTO auth.users VALUES ('${KEPT}')`);
  await join(KEPT);
  await join(GONE);
  await expect(as("app", sql(CASCADE))).rejects.toThrow("profiles_id_fkey");
  expect(await keys()).toEqual([]);
  expect(await owners()).toEqual(Array(4).fill([GONE, KEPT]));
});

test("auth 가 없는 DB 에서는 외래 키만 빠진 채 통과한다", async () => {
  await start({ auth: false });
  await as("app", sql(CASCADE));
  expect(await keys()).toEqual([]);
  await join(KEPT);
  expect(await owners()).toEqual([[KEPT], [KEPT], [KEPT], [KEPT]]);
});

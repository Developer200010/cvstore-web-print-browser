import postgres from "postgres";

type SqlClient = ReturnType<typeof postgres>;

declare global {
  // Keep one pool across Next.js development hot reloads.
  // eslint-disable-next-line no-var
  var __dhSql: SqlClient | undefined;
}

export function getSql() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required for Supabase database access.");
  global.__dhSql ??= postgres(process.env.DATABASE_URL, {
    prepare: false,
    // Supabase session-mode poolers have a small per-user connection limit.
    // Vercel can create several serverless instances. Keep one connection per
    // instance by default; use Supabase's transaction pooler (port 6543) in
    // production so connections are released between requests.
    max: Number(process.env.DH_DB_POOL_MAX ?? 1),
    idle_timeout: 20,
    // Fail quickly and let catalogue callers use their built-in fallbacks.
    // A dead database must not leave a public Vercel request hanging.
    connect_timeout: Number(process.env.DH_DB_CONNECT_TIMEOUT ?? 3),
  });
  return global.__dhSql;
}

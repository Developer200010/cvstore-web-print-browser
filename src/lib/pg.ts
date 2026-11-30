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
    // A small shared pool is enough for this server-rendered application and
    // prevents each development reload from exhausting that limit.
    max: Number(process.env.DH_DB_POOL_MAX ?? 3),
    idle_timeout: 20,
    connect_timeout: 10,
  });
  return global.__dhSql;
}

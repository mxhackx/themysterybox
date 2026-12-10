import { Pool } from "pg";

const globalForDb = globalThis as unknown as { pool?: Pool };

/** `null` tant qu'aucune base n'est configurée : le site reste consultable. */
export function getDb(): Pool | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  globalForDb.pool ??= new Pool({ connectionString: url, max: 5 });
  return globalForDb.pool;
}

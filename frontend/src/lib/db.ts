import "server-only";

import { Pool } from "pg";

const globalForPg = globalThis as typeof globalThis & { sitehirePool?: Pool };

export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required for server-side database access.");
  }

  if (!globalForPg.sitehirePool) {
    globalForPg.sitehirePool = new Pool({
      connectionString,
      max: 5,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    });
  }

  return globalForPg.sitehirePool;
}

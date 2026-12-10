import 'server-only';
import postgres from 'postgres';

/**
 * The single application connection pool. It connects as `praxis_app`, a role
 * subject to forced row-level security. Use `withTenant` for any tenant data;
 * a bare `sql` query outside a tenant transaction sees no tenant rows.
 */
export type Sql = postgres.Sql<Record<string, never>>;
export type Tx = postgres.TransactionSql<Record<string, never>>;

const toNumber = (x: string): number => Number(x);

function createPool(): Sql {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env.local and run `npm run db:up`.');
  }
  return postgres(url, {
    max: Number(process.env.PRAXIS_DB_POOL_MAX ?? 10),
    idle_timeout: 20,
    connect_timeout: 10,
    onnotice: () => {},
    transform: postgres.camel,
    types: {
      // Money is stored in integer cents (int8). Counts are int8 as well. Both are safe as JS numbers here.
      int8: { to: 20, from: [20], serialize: (x: number) => String(x), parse: toNumber },
      numeric: { to: 1700, from: [1700], serialize: (x: number) => String(x), parse: toNumber },
      // Calendar dates stay as 'YYYY-MM-DD' strings so time zones cannot shift them.
      date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
    },
  }) as unknown as Sql;
}

const globalForDb = globalThis as unknown as { praxisSql?: Sql };

export function db(): Sql {
  if (!globalForDb.praxisSql) globalForDb.praxisSql = createPool();
  return globalForDb.praxisSql;
}

export async function closeDb(): Promise<void> {
  if (globalForDb.praxisSql) {
    await globalForDb.praxisSql.end({ timeout: 5 });
    globalForDb.praxisSql = undefined;
  }
}

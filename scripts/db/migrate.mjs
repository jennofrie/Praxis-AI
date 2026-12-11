#!/usr/bin/env node
// Applies db/migrations/*.sql in filename order, each one in its own transaction.
// The checksum of every applied file is recorded. If an applied migration is edited
// later, the runner refuses to continue: add a new migration instead.
//
// Usage: node scripts/db/migrate.mjs [--test]
import { readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import postgres from 'postgres';
import { loadEnv } from './env.mjs';

loadEnv();
const useTest = process.argv.includes('--test');
const url = useTest ? process.env.TEST_DATABASE_ADMIN_URL : process.env.DATABASE_ADMIN_URL;
if (!url) {
  console.error(`Missing ${useTest ? 'TEST_DATABASE_ADMIN_URL' : 'DATABASE_ADMIN_URL'}. Copy .env.example to .env.local.`);
  process.exit(1);
}

const dir = path.resolve('db/migrations');
const sql = postgres(url, { max: 1, onnotice: () => {} });

try {
  await sql`create table if not exists schema_migrations (
    filename text primary key,
    checksum text not null,
    applied_at timestamptz not null default now()
  )`;
  const applied = new Map((await sql`select filename, checksum from schema_migrations`).map((r) => [r.filename, r.checksum]));
  const files = (await readdir(dir)).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort();
  let count = 0;
  for (const file of files) {
    const body = await readFile(path.join(dir, file), 'utf8');
    const checksum = createHash('sha256').update(body).digest('hex');
    const prior = applied.get(file);
    if (prior) {
      if (prior !== checksum) {
        throw new Error(`Migration ${file} was edited after it was applied. Create a new migration instead.`);
      }
      continue;
    }
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`insert into schema_migrations (filename, checksum) values (${file}, ${checksum})`;
    });
    console.log(`  applied ${file}`);
    count++;
  }
  console.log(count === 0 ? 'Database is up to date.' : `Applied ${count} migration(s).`);
} catch (err) {
  console.error(`Migration failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await sql.end();
}

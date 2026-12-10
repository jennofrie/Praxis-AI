#!/usr/bin/env node
// Drops and recreates the public schema of the local database. This is for local development only.
import postgres from 'postgres';
import { loadEnv } from './env.mjs';

loadEnv();
const useTest = process.argv.includes('--test');
const url = useTest ? process.env.TEST_DATABASE_ADMIN_URL : process.env.DATABASE_ADMIN_URL;
if (!url || !/@(localhost|127\.0\.0\.1):/.test(url)) {
  console.error('Refusing to reset: the admin URL is missing or does not point at localhost.');
  process.exit(1);
}
const sql = postgres(url, { max: 1, onnotice: () => {} });
await sql.unsafe('drop schema public cascade; create schema public; grant usage on schema public to praxis_app;');
await sql.end();
console.log(`Reset ${useTest ? 'test' : 'development'} database.`);

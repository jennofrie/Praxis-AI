// Loads .env.local, then .env, without overriding variables already in the environment.
import { existsSync } from 'node:fs';

export function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
}

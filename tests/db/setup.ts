// Points the application pool at the isolated test database before any server module loads.
import { existsSync } from 'node:fs';

for (const file of ['.env.local', '.env']) if (existsSync(file)) process.loadEnvFile(file);
if (!process.env.TEST_DATABASE_URL || !process.env.TEST_DATABASE_ADMIN_URL) {
  throw new Error('TEST_DATABASE_URL and TEST_DATABASE_ADMIN_URL must be set (see .env.example).');
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

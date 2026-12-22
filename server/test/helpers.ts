// Creates an isolated Postgres schema for a test run, builds the tables from prisma/schema.prisma
// with `prisma db push`, and drops the schema afterwards. Your real data is never touched.
import 'dotenv/config';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
export async function setupTestDb(prefix: string) {
  const base = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (!base) { console.error('Set DATABASE_URL (or TEST_DATABASE_URL) in server/.env first'); process.exit(1); }
  const schema = `${prefix}_${Date.now()}`;
  process.env.DATABASE_URL = base; process.env.DB_SCHEMA = schema; process.env.SESSION_SECRET = 'test';
  if (process.env.JB_TEST_DDL) { // internal hook for environments where the Prisma CLI cannot run
    const { Client } = await import('pg'); const c = new Client({ connectionString: base }); await c.connect();
    await c.query(`CREATE SCHEMA ${schema}; SET search_path TO ${schema}; ${readFileSync(process.env.JB_TEST_DDL, 'utf8')}`); await c.end();
  } else {
    const u = new URL(base); u.searchParams.set('schema', schema);
    execSync('npx prisma db push --skip-generate --accept-data-loss', { stdio: 'pipe', env: { ...process.env, DATABASE_URL: u.toString() } });
  }
  const { prisma } = await import('../src/db');
  return { prisma, done: async () => { await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); await prisma.$disconnect(); } };
}

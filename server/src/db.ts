import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';
const raw = process.env.DATABASE_URL;
if (!raw) { console.error('DATABASE_URL is not set. Copy server/.env.example to server/.env and add your Postgres string (see README).'); process.exit(1); }
const u = new URL(raw);
const schema = process.env.DB_SCHEMA || u.searchParams.get('schema') || undefined; // tests use an isolated schema
u.searchParams.delete('schema');
export const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: u.toString() }, schema ? { schema } : undefined) });

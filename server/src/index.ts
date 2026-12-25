import fs from 'node:fs'; import path from 'node:path'; import { app } from './app'; import { prisma } from './db'; import * as seed from './seed';
const PORT = process.env.PORT || 3000;
(async () => {
  if (process.env.NODE_ENV === 'production' && !fs.existsSync(path.resolve(__dirname, '..', '..', 'client', 'dist', 'index.html'))) console.error('WARNING: client/dist is missing, so the website will not load. The build step must run "npm run build".');
  await prisma.$queryRaw`SELECT 1`;
  await prisma.$executeRaw`UPDATE "Connection" AS c SET "businessId" = (SELECT b.id FROM "Business" b WHERE b."userId" = c."userId" ORDER BY b.id LIMIT 1) WHERE c."businessId" IS NULL`;
  if (process.env.NODE_ENV !== 'production' && !(await prisma.setting.findUnique({ where: { key: 'demo_seeded' } }))) {
    await seed.load(); await prisma.setting.create({ data: { key: 'demo_seeded', value: '1' } });
    console.log('Loaded 5 demo businesses. Remove them from the Discover page when you are done testing.');
  }
  app.listen(PORT, () => console.log(`JetBoost API running at http://localhost:${PORT}`));
})().catch(e => { console.error('Could not start. Is the database running and have you run "npm run db:push"?\n', e.message); process.exit(1); });

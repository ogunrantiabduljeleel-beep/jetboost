// Account deletion, site statistics, demo data and the health check.
import type { Express } from 'express';
import { prisma } from '../db';
import * as seed from '../seed';
import { A, need, cache } from '../lib';

export default function register(app: Express) {
  app.delete('/api/account', need, A(async (q, r) => { await prisma.user.delete({ where: { id: q.uid } }); cache.clear(); r.clearCookie('sb'); r.json({ ok: true }); }));
  app.get('/api/stats', A(async (q, r) => { const [businesses, ads, cities, enquiries, demo] = await Promise.all([prisma.business.count({ where: { hidden: false } }), prisma.ad.count({ where: { status: 'active' } }), prisma.business.findMany({ where: { hidden: false }, select: { city: true } }), prisma.event.count({ where: { type: 'enquiry' } }), prisma.business.count({ where: { demo: true } })]);
    r.json({ businesses, ads, cities: new Set(cities.map(c => c.city.toLowerCase())).size, enquiries, demo, demoAllowed: process.env.NODE_ENV !== 'production' }); }));
  const demoOK = (q: any, r: any, n: any) => process.env.NODE_ENV === 'production' ? r.status(403).json({ error: 'Demo data is disabled in production' }) : n();
  app.post('/api/demo', demoOK, A(async (q, r) => { cache.clear(); r.json({ loaded: await seed.load() }); }));
  app.delete('/api/demo', demoOK, A(async (q, r) => { await seed.remove(); cache.clear(); r.json({ ok: true }); }));
  app.get('/healthz', A(async (q, r) => { await prisma.$queryRaw`SELECT 1`; r.json({ ok: true }); }));
}

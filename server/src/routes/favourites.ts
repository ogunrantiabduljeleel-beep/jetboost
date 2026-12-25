// Businesses a visitor has saved.
import type { Express } from 'express';
import { prisma } from '../db';
import { A, bad, need, PUB } from '../lib';

export default function register(app: Express) {
  app.get('/api/favourites', need, A(async (q, r) => r.json((await prisma.favourite.findMany({ where: { userId: q.uid }, include: { business: { select: { ...PUB, hidden: true } } } })).map(f => f.business).filter(b => !b.hidden))));
  app.post('/api/favourites/:id', need, A(async (q, r) => { if (!(await prisma.business.findUnique({ where: { id: +q.params.id }, select: { id: true } }))) bad('Business not found', 404); await prisma.favourite.createMany({ data: [{ userId: q.uid, businessId: +q.params.id }], skipDuplicates: true }); r.json({ ok: true }); }));
  app.delete('/api/favourites/:id', need, A(async (q, r) => { await prisma.favourite.deleteMany({ where: { userId: q.uid, businessId: +q.params.id } }); r.json({ ok: true }); }));
}

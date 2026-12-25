// Reports from visitors and the administrator tools.
import type { Express } from 'express';
import { prisma } from '../db';
import { A, bad, adminOnly, limited, PUB, cache } from '../lib';

export default function register(app: Express) {
  app.post('/api/reports', A(async (q, r) => { const { businessId, reason, details = '', contact = '' } = q.body || {};
    if (!['spam', 'fake', 'offensive', 'wrong', 'other'].includes(reason)) bad('Choose a reason');
    if (limited(q.ip || 'x')) bad('Too many reports. Please try again later.', 429);
    const b = await prisma.business.findUnique({ where: { id: Number(businessId) || 0 }, select: { id: true } }); if (!b) bad('Business not found', 404);
    await prisma.report.create({ data: { businessId: b!.id, reason, details: String(details).slice(0, 500), contact: String(contact).slice(0, 120) } }); r.json({ ok: true }); }));
  app.get('/api/admin/reports', adminOnly, A(async (q, r) => r.json(await prisma.report.findMany({ where: { status: 'open' }, orderBy: { id: 'desc' }, take: 100, include: { business: { select: { id: true, name: true, city: true, hidden: true } } } }))));
  app.post('/api/admin/reports/:id', adminOnly, A(async (q, r) => { const rep = await prisma.report.findUnique({ where: { id: +q.params.id } }); if (!rep) bad('Report not found', 404); const a = q.body?.action;
    if (a === 'dismiss') await prisma.report.update({ where: { id: rep!.id }, data: { status: 'dismissed' } });
    else if (a === 'hide') await prisma.$transaction([prisma.business.update({ where: { id: rep!.businessId }, data: { hidden: true } }), prisma.report.updateMany({ where: { businessId: rep!.businessId, status: 'open' }, data: { status: 'actioned' } })]);
    else bad('Invalid action'); cache.clear(); r.json({ ok: true }); }));
  app.get('/api/admin/businesses', adminOnly, A(async (q, r) => r.json(await prisma.business.findMany({ orderBy: { id: 'desc' }, take: 200, select: { ...PUB, hidden: true, user: { select: { email: true } }, _count: { select: { reports: { where: { status: 'open' } } } } } }))));
  app.post('/api/admin/businesses/:id', adminOnly, A(async (q, r) => { const id = +q.params.id, a = q.body?.action;
    if (a === 'hide' || a === 'unhide') await prisma.business.update({ where: { id }, data: { hidden: a === 'hide' } });
    else if (a === 'delete') await prisma.business.delete({ where: { id } }); else bad('Invalid action'); cache.clear(); r.json({ ok: true }); }));
}

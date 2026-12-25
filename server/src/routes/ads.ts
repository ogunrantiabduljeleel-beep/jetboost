// Ads, impressions, clicks, WhatsApp enquiries and per-business analytics.
import type { Express } from 'express';
import { prisma } from '../db';
import { A, bad, need, mine, CATS } from '../lib';

export default function register(app: Express) {
  app.post('/api/ads', need, A(async (q, r) => { const b = (await mine(q)) || bad('Register your business first'); const { headline = '', body = '', category, city, budget, status } = q.body || {}, st = status === 'draft' ? 'draft' : 'active';
    if (st === 'active' && !String(headline).trim()) bad('Add a headline to publish. You can also save it as a draft.');
    if (!CATS.includes(category) || !String(city || '').trim()) bad('Choose a target category and city');
    const ad = await prisma.ad.create({ data: { businessId: b.id, headline: String(headline).trim().slice(0, 80), body: String(body).slice(0, 160), category, city: city.trim(), budget: Math.max(0, +budget || 0), status: st } }); r.json({ id: ad.id }); }));
  app.patch('/api/ads/:id', need, A(async (q, r) => { const b = (await mine(q)) || bad('No business', 404); const ad = await prisma.ad.findFirst({ where: { id: +q.params.id, businessId: b.id } }); if (!ad) bad('Ad not found', 404);
    const x = q.body || {}, d: any = {};
    if ('headline' in x) d.headline = String(x.headline).trim().slice(0, 80); if ('body' in x) d.body = String(x.body).slice(0, 160); if ('budget' in x) d.budget = Math.max(0, +x.budget || 0);
    if ('category' in x) { if (!CATS.includes(x.category)) bad('Choose a valid category'); d.category = x.category; } if ('city' in x) { if (!String(x.city).trim()) bad('Choose a target city'); d.city = String(x.city).trim(); }
    if ('status' in x) { if (!['draft', 'active', 'paused'].includes(x.status)) bad('Invalid status'); d.status = x.status; }
    const next = { ...ad, ...d }; if (next.status !== 'draft' && !String(next.headline).trim()) bad('Add a headline to publish. You can also keep it as a draft.');
    await prisma.ad.update({ where: { id: ad.id }, data: d }); r.json({ ok: true }); }));
  app.delete('/api/ads/:id', need, A(async (q, r) => { const b = (await mine(q)) || bad('No business', 404); await prisma.ad.deleteMany({ where: { id: +q.params.id, businessId: b.id } }); r.json({ ok: true }); }));
  app.get('/api/ads/feed', A(async (q, r) => { const { category = '', city = '' } = q.query as any;
    const rows = await prisma.ad.findMany({ where: { status: 'active', business: { hidden: false }, ...(category && { category }), ...(city && { city: { equals: city, mode: 'insensitive' } }) }, include: { business: { select: { id: true, name: true, logo: true, demo: true } } }, take: 60 });
    const pick = rows.sort(() => Math.random() - 0.5).slice(0, 6);
    await prisma.event.createMany({ data: pick.map(a => ({ adId: a.id, businessId: a.businessId, type: 'impression' })) });
    r.json(pick.map(a => ({ id: a.id, headline: a.headline, body: a.body, category: a.category, city: a.city, business_id: a.business.id, name: a.business.name, logo: a.business.logo, demo: a.business.demo }))); }));
  app.post('/api/events', A(async (q, r) => { const { adId, businessId, type } = q.body || {}; if (!['click', 'enquiry'].includes(type)) bad('Invalid event');
    const ad = Number(adId) ? await prisma.ad.findUnique({ where: { id: Number(adId) } }) : null; const bid = ad ? ad.businessId : Number(businessId);
    if (!bid || !(await prisma.business.findUnique({ where: { id: bid }, select: { id: true } }))) bad('Unknown business');
    await prisma.event.create({ data: { adId: ad ? ad.id : null, businessId: bid, type } }); r.json({ ok: true }); }));
  app.get('/api/whatsapp/:id', A(async (q, r) => { const b = await prisma.business.findUnique({ where: { id: +q.params.id }, select: { id: true, name: true, whatsapp: true, hidden: true } }); if (!b || b.hidden || !b.whatsapp) bad('This business has not added a WhatsApp number yet', 404);
    await prisma.event.create({ data: { adId: Number(q.query.adId) || null, businessId: b!.id, type: 'enquiry' } });
    r.json({ url: `https://wa.me/${b!.whatsapp}?text=${encodeURIComponent('Hello ' + b!.name + ', I found you on JetBoost.')}` }); }));
  app.get('/api/analytics', need, A(async (q, r) => { const b = (await mine(q)) || bad('Register your business first');
    const [ads, g, saves] = await Promise.all([prisma.ad.findMany({ where: { businessId: b.id }, orderBy: { id: 'desc' } }), prisma.event.groupBy({ by: ['adId', 'type'], where: { businessId: b.id }, _count: { _all: true } }), prisma.favourite.count({ where: { businessId: b.id } })]);
    const n = (adId: number | null, t: string) => g.find(x => x.adId === adId && x.type === t)?._count._all ?? 0, tot = (t: string) => g.filter(x => x.type === t).reduce((s, x) => s + x._count._all, 0);
    const since = new Date(Date.now() - 13 * 864e5); since.setUTCHours(0, 0, 0, 0);
    const evs = await prisma.event.findMany({ where: { businessId: b.id, createdAt: { gte: since }, type: { in: ['impression', 'click', 'enquiry'] } }, select: { createdAt: true, type: true }, take: 100000 });
    const daily = Array.from({ length: 14 }, (_, i) => ({ date: new Date(since.getTime() + i * 864e5).toISOString().slice(0, 10), impressions: 0, clicks: 0, enquiries: 0 }));
    for (const e of evs) { const d = daily.find(x => x.date === e.createdAt.toISOString().slice(0, 10)); if (d) d[e.type === 'impression' ? 'impressions' : e.type === 'click' ? 'clicks' : 'enquiries']++; }
    r.json({ daily, ads: ads.map(a => ({ id: a.id, headline: a.headline, body: a.body, category: a.category, city: a.city, budget: a.budget, status: a.status, impressions: n(a.id, 'impression'), clicks: n(a.id, 'click'), enquiries: n(a.id, 'enquiry') })), totals: { views: tot('view'), enquiries: tot('enquiry'), saves } }); }));
}

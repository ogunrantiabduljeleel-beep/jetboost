// Business profiles, public listing and products.
import type { Express } from 'express';
import { prisma } from '../db';
import * as I from '../platforms';
import { A, bad, need, mine, CATS, PUB, cache } from '../lib';

export default function register(app: Express) {
  function fields(b: any) { const o = { name: String(b.name || '').trim(), category: b.category, city: String(b.city || '').trim(), about: String(b.about || '').slice(0, 500), whatsapp: String(b.whatsapp || '').replace(/\D/g, ''), logo: String(b.logo || '') };
    if (!o.name || !o.city) bad('Name and city are required'); if (!CATS.includes(o.category)) bad('Choose a valid category');
    if (o.logo && !/^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/.test(o.logo)) bad('Logo must be an https URL or a PNG/JPEG/WebP upload'); if (o.logo.length > 400000) bad('Logo is too large (max about 300 KB)'); return o; }
  app.get('/api/categories', (q, r) => r.json(CATS));
  app.get('/api/businesses', A(async (q, r) => { const { q: s = '', category = '', city = '' } = q.query as any, ci = (v: string) => ({ contains: v, mode: 'insensitive' as const });
    r.json(await prisma.business.findMany({ where: { hidden: false, ...(category && { category }), ...(city && { city: { equals: city, mode: 'insensitive' } }), ...(s && { OR: [{ name: ci(s) }, { about: ci(s) }, { products: { some: { name: ci(s) } } }] }) }, select: PUB, orderBy: { id: 'desc' }, take: 100 })); }));
  app.get('/api/businesses/:id', A(async (q, r) => { const b = await prisma.business.findUnique({ where: { id: +q.params.id }, select: { ...PUB, hidden: true, products: { orderBy: { id: 'asc' } } } }); if (!b || b.hidden) bad('Business not found', 404);
    await prisma.event.create({ data: { businessId: b!.id, type: 'view' } }); r.json(b); }));
  app.post('/api/business', need, A(async (q, r) => { const o = fields(q.body || {}), id = Number(q.body?.id);
    if (id) { const own = await prisma.business.findFirst({ where: { id, userId: q.uid } }); if (!own) bad('Business not found', 404); return r.json(await prisma.business.update({ where: { id }, data: { ...o, logo: o.logo || undefined } })); }
    if ((await prisma.business.count({ where: { userId: q.uid } })) >= 10) bad('You can add up to 10 businesses');
    r.json(await prisma.business.create({ data: { userId: q.uid, ...o } })); }));
  app.delete('/api/business/:id', need, A(async (q, r) => { await prisma.business.deleteMany({ where: { id: +q.params.id, userId: q.uid } }); cache.clear(); r.json({ ok: true }); }));
  app.post('/api/business/products', need, A(async (q, r) => { const b = (await mine(q)) || bad('Register your business first'); const name = String(q.body.name || '').trim(); if (!name) bad('Product name is required');
    await prisma.product.create({ data: { businessId: b.id, name, price: String(q.body.price || '').slice(0, 40), description: String(q.body.description || '').slice(0, 300) } }); r.json({ ok: true }); }));
  app.delete('/api/business/products/:id', need, A(async (q, r) => { const b = (await mine(q)) || bad('No business', 404); await prisma.product.deleteMany({ where: { id: +q.params.id, businessId: b.id } }); r.json({ ok: true }); }));
  app.get('/api/businesses/:id/social', A(async (q, r) => { const id = +q.params.id, b = await prisma.business.findUnique({ where: { id }, select: { hidden: true } }); if (!b || b.hidden) bad('Business not found', 404);
    const k = (await prisma.connection.findMany({ where: { businessId: id }, select: { provider: true } })).map(x => x.provider).filter(p => I.PROV[p]?.feed), out: any = {};
    await Promise.all(k.map(async p => { const key = id + p, h = cache.get(key); if (h && h.t > Date.now() - 6e5) return out[p] = h.v;
      try { const v = await I.feed(id, p); cache.set(key, { t: Date.now(), v }); out[p] = v; } catch { out[p] = { error: 'Unavailable right now', items: [] }; } })); r.json(out); }));
}

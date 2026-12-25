import express from 'express';
import cookie from 'cookie-parser';
import crypto from 'node:crypto'; import path from 'node:path'; import fs from 'node:fs';
import { prisma } from './db'; import { sendMail } from './mailer'; import * as I from './integrations'; import * as seed from './seed'; import SECRET from './secret';
export const app = express();
app.set('trust proxy', 1);
// Once you own a domain, set CANONICAL_HOST (for example jetboost.com) and the old onrender.com address redirects to it.
const canon = process.env.CANONICAL_HOST;
app.use((q, r, n) => { if (canon && q.hostname !== canon && q.path !== '/healthz') return r.redirect(301, `https://${canon}${q.originalUrl}`); n(); });
app.use(express.json({ limit: '2mb' })); app.use(cookie());
app.use((q, r, n) => { r.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' }); n(); });
app.param('id', (q, r, n, v) => /^\d+$/.test(v) ? n() : r.status(404).json({ error: 'Not found' }));
const A = (f: (q: any, r: any) => any) => async (q: any, r: any) => { try { await f(q, r); } catch (e: any) { if (!e.status) console.error(e); r.status(e.status || 500).json({ error: e.status ? e.message : 'Something went wrong' }); } };
const bad = (m: string, s = 400): never => { const e: any = new Error(m); e.status = s; throw e; };
// ---- auth (scrypt + signed cookie)
const sign = (v: string) => crypto.createHmac('sha256', SECRET).update(v).digest('base64url');
const mk = (uid: number) => { const b = Buffer.from(JSON.stringify({ uid, exp: Date.now() + 7 * 864e5 })).toString('base64url'); return b + '.' + sign(b); };
function who(q: any): number | null { const t = q.cookies.sb; if (!t) return null; const [b, s] = t.split('.'); if (!s || sign(b) !== s) return null; try { const p = JSON.parse(Buffer.from(b, 'base64url').toString()); return p.exp > Date.now() ? p.uid : null; } catch { return null; } }
const need = (q: any, r: any, n: any) => { q.uid = who(q); q.uid ? n() : r.status(401).json({ error: 'Sign in required' }); };
const hash = (p: string) => { const s = crypto.randomBytes(16).toString('hex'); return s + ':' + crypto.scryptSync(p, s, 32).toString('hex'); };
const check = (p: string, h: string) => { try { const [s, x] = h.split(':'); return crypto.timingSafeEqual(Buffer.from(x, 'hex'), crypto.scryptSync(p, s, 32)); } catch { return false; } };
const login = (r: any, uid: number) => r.cookie('sb', mk(uid), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 864e5 });
// ---- admin (set ADMIN_EMAIL to the email of the account that moderates the site)
const isAdminUser = async (uid: number) => { const e = (process.env.ADMIN_EMAIL || '').trim().toLowerCase(); if (!e) return false; const u = await prisma.user.findUnique({ where: { id: uid }, select: { email: true } }); return !!u && u.email.toLowerCase() === e; };
const adminOnly = async (q: any, r: any, n: any) => { try { q.uid = who(q); if (!q.uid) return r.status(401).json({ error: 'Sign in required' }); if (!(await isAdminUser(q.uid))) return r.status(403).json({ error: 'Admins only' }); n(); } catch (e) { n(e); } };
const hits = new Map<string, number[]>(); const limited = (ip: string) => { const now = Date.now(), a = (hits.get(ip) || []).filter(t => t > now - 36e5); a.push(now); hits.set(ip, a); return a.length > 5; };
app.post('/api/auth/register', A(async (q, r) => { const { email, password } = q.body || {};
  if (!/^\S+@\S+\.\S+$/.test(email || '')) bad('Enter a valid email'); if ((password || '').length < 8) bad('Password must be at least 8 characters');
  try { const u = await prisma.user.create({ data: { email: email.toLowerCase(), pass: hash(password) } }); login(r, u.id); r.json({ id: u.id, email }); }
  catch (e: any) { if (e.code === 'P2002') bad('That email is already registered', 409); throw e; } }));
app.post('/api/auth/login', A(async (q, r) => { const u = await prisma.user.findUnique({ where: { email: String((q.body || {}).email || '').toLowerCase() } });
  if (!u || !check(String(q.body.password || ''), u.pass)) bad('Email or password is incorrect', 401); login(r, u.id); r.json({ id: u.id, email: u.email }); }));
app.post('/api/auth/logout', (q, r) => { r.clearCookie('sb'); r.json({ ok: true }); });
// The business being worked on is chosen by the client (X-Business-Id header); it must belong to the signed-in user.
app.post('/api/auth/forgot', A(async (q, r) => { const email = String(q.body?.email || '').trim().toLowerCase(); if (limited((q.ip || 'x') + ':f')) bad('Too many requests. Please try again later.', 429);
  const u = email ? await prisma.user.findUnique({ where: { email } }) : null;
  if (u && !u.email.endsWith('@demo.jetboost.invalid')) { const tk = crypto.randomBytes(32).toString('base64url');
    await prisma.passwordReset.deleteMany({ where: { userId: u.id } }); await prisma.passwordReset.create({ data: { userId: u.id, tokenHash: sha(tk), expiresAt: new Date(Date.now() + 36e5) } });
    const base = process.env.BASE_URL || `${q.protocol}://${q.get('host')}`;
    await sendMail(u.email, 'Reset your JetBoost password', `Use this link within one hour to choose a new password:\n\n${base}/#reset=${tk}\n\nIf you did not ask for this, you can ignore this email.`).catch((e: any) => console.error('Mail failed:', e.message)); }
  r.json({ ok: true }); }));
app.post('/api/auth/reset', A(async (q, r) => { const { token, password } = q.body || {}; if ((password || '').length < 8) bad('Password must be at least 8 characters');
  const pr = token ? await prisma.passwordReset.findUnique({ where: { tokenHash: sha(String(token)) } }) : null;
  if (!pr || pr.expiresAt < new Date()) bad('This reset link is invalid or has expired. Request a new one.');
  await prisma.$transaction([prisma.user.update({ where: { id: pr!.userId }, data: { pass: hash(password) } }), prisma.passwordReset.deleteMany({ where: { userId: pr!.userId } })]);
  login(r, pr!.userId); r.json({ ok: true }); }));
const sha = (v: string) => crypto.createHash('sha256').update(v).digest('hex');
const mine = async (q: any) => { const id = Number(q.headers['x-business-id']); return (id && await prisma.business.findFirst({ where: { id, userId: q.uid } })) || prisma.business.findFirst({ where: { userId: q.uid }, orderBy: { id: 'asc' } }); };
app.get('/api/me', A(async (q, r) => { const uid = who(q); if (!uid) return r.json({ user: null, businesses: [] });
  r.json({ user: await prisma.user.findUnique({ where: { id: uid }, select: { id: true, email: true } }), businesses: await prisma.business.findMany({ where: { userId: uid }, orderBy: { id: 'asc' } }), isAdmin: await isAdminUser(uid) }); }));
const bizId = async (q: any) => ((await mine(q)) || bad('Register your business first')).id;
// ---- businesses
const CATS = ['Fashion', 'Food', 'Beauty', 'Crafts', 'Tech', 'Services', 'Other'];
const PUB = { id: true, name: true, category: true, city: true, about: true, logo: true, demo: true };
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
// ---- ads, events, analytics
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
// ---- favourites
app.get('/api/favourites', need, A(async (q, r) => r.json((await prisma.favourite.findMany({ where: { userId: q.uid }, include: { business: { select: { ...PUB, hidden: true } } } })).map(f => f.business).filter(b => !b.hidden))));
app.post('/api/favourites/:id', need, A(async (q, r) => { if (!(await prisma.business.findUnique({ where: { id: +q.params.id }, select: { id: true } }))) bad('Business not found', 404); await prisma.favourite.createMany({ data: [{ userId: q.uid, businessId: +q.params.id }], skipDuplicates: true }); r.json({ ok: true }); }));
app.delete('/api/favourites/:id', need, A(async (q, r) => { await prisma.favourite.deleteMany({ where: { userId: q.uid, businessId: +q.params.id } }); r.json({ ok: true }); }));
// ---- social OAuth
app.get('/api/integrations', need, A(async (q, r) => { const b = await mine(q);
  const c = new Set(b ? (await prisma.connection.findMany({ where: { businessId: b.id }, select: { provider: true } })).map(x => x.provider) : []);
  r.json(Object.entries(I.PROV).map(([id, p]: any) => ({ id, label: p.label, feed: p.feed, configured: I.configured(id), connected: c.has(id) }))); }));
app.get('/auth/:p/start', need, A(async (q, r) => { const p = q.params.p; if (!I.PROV[p]) return r.status(404).send('Unknown provider');
  const biz = await prisma.business.findFirst({ where: { id: Number(q.query.business) || 0, userId: q.uid } }); if (!biz) return r.status(400).send('Choose one of your businesses first');
  if (!I.configured(p)) return r.status(400).send(`${I.PROV[p].label} is not set up on this server yet`);
  const state = crypto.randomBytes(16).toString('hex'), ver = crypto.randomBytes(32).toString('base64url');
  r.cookie('oa', `${p}.${state}.${ver}.${biz.id}`, { httpOnly: true, sameSite: 'lax', maxAge: 6e5 }); r.redirect(I.authUrl(p, state, ver)); }));
app.get('/auth/:p/callback', need, A(async (q, r) => { const p = q.params.p, [cp, st, ver, bs] = (q.cookies.oa || '').split('.');
  if (!I.PROV[p] || cp !== p || st !== q.query.state) return r.status(400).send('Invalid OAuth state');
  const biz = await prisma.business.findFirst({ where: { id: Number(bs) || 0, userId: q.uid } }); if (!biz) return r.status(400).send('Invalid OAuth state');
  if (q.query.error) return r.redirect('/#studio'); r.clearCookie('oa');
  await I.save(q.uid, biz.id, p, await I.exchange(p, q.query.code, I.PROV[p].pkce ? ver : undefined)); cache.clear(); r.redirect('/#studio'); }));
app.delete('/api/integrations/:p', need, A(async (q, r) => { const b = await mine(q); if (b) await prisma.connection.deleteMany({ where: { businessId: b.id, provider: q.params.p } }); cache.clear(); r.json({ ok: true }); }));
app.get('/api/feed/:p', need, A(async (q, r) => { if (!I.PROV[q.params.p]?.feed) bad('Unknown feed', 404); r.json(await I.feed(await bizId(q), q.params.p)); }));
const cache = new Map<string, { t: number; v: any }>(); // public feeds, 10 min
app.get('/api/businesses/:id/social', A(async (q, r) => { const id = +q.params.id, b = await prisma.business.findUnique({ where: { id }, select: { hidden: true } }); if (!b || b.hidden) bad('Business not found', 404);
  const k = (await prisma.connection.findMany({ where: { businessId: id }, select: { provider: true } })).map(x => x.provider).filter(p => I.PROV[p]?.feed), out: any = {};
  await Promise.all(k.map(async p => { const key = id + p, h = cache.get(key); if (h && h.t > Date.now() - 6e5) return out[p] = h.v;
    try { const v = await I.feed(id, p); cache.set(key, { t: Date.now(), v }); out[p] = v; } catch { out[p] = { error: 'Unavailable right now', items: [] }; } })); r.json(out); }));
// ---- Facebook Page selection
app.get('/api/integrations/facebook/pages', need, A(async (q, r) => r.json(await I.facebookPages(await bizId(q)))));
app.post('/api/integrations/facebook/page', need, A(async (q, r) => { await I.setFacebookPage(await bizId(q), String(q.body.pageId || '')); cache.clear(); r.json({ ok: true }); }));
// ---- advertising platforms
const req = (v: any, m: string) => v || bad(m);
app.get('/api/marketing/meta/accounts', need, A(async (q, r) => r.json(await I.metaAccounts(await bizId(q)))));
app.get('/api/marketing/meta/pages', need, A(async (q, r) => r.json(await I.metaPages(await bizId(q)))));
app.get('/api/marketing/meta/campaigns', need, A(async (q, r) => r.json(await I.metaCampaigns(await bizId(q), req(q.query.account, 'account is required')))));
app.get('/api/marketing/meta/insights', need, A(async (q, r) => r.json(await I.metaInsights(await bizId(q), req(q.query.account, 'account is required')))));
app.post('/api/marketing/meta/status', need, A(async (q, r) => { if (!['ACTIVE', 'PAUSED'].includes(q.body.status)) bad('Invalid status'); r.json(await I.metaSetStatus(await bizId(q), req(q.body.id, 'id is required'), q.body.status)); }));
app.post('/api/marketing/meta/launch', need, A(async (q, r) => { const b = q.body || {};
  if (!b.account || !b.pageId || !String(b.name || '').trim()) bad('Account, Page and campaign name are required');
  if (!/^https:\/\//.test(b.link || '')) bad('Destination link must start with https://'); if (!(+b.dailyBudget > 0)) bad('Enter a daily budget');
  if (!/^[A-Za-z]{2}$/.test(b.country || 'NG')) bad('Country must be a 2-letter code');
  r.json(await I.metaLaunch(await bizId(q), { account: b.account, pageId: b.pageId, name: String(b.name).trim().slice(0, 100), link: b.link, message: String(b.message || '').slice(0, 500), headline: String(b.headline || '').slice(0, 40), dailyBudget: +b.dailyBudget, country: String(b.country || 'NG').toUpperCase() })); }));
app.get('/api/marketing/google/accounts', need, A(async (q, r) => r.json(await I.googleAccounts(await bizId(q)))));
app.get('/api/marketing/google/report', need, A(async (q, r) => r.json(await I.googleReport(await bizId(q), req(q.query.customer, 'customer is required')))));
app.post('/api/marketing/google/status', need, A(async (q, r) => { if (!['ENABLED', 'PAUSED'].includes(q.body.status)) bad('Invalid status'); r.json(await I.googleSetStatus(await bizId(q), req(q.body.customer, 'customer is required'), req(q.body.campaignId, 'campaignId is required'), q.body.status)); }));
app.post('/api/marketing/google/campaigns', need, A(async (q, r) => { const b = q.body || {}; if (!b.customer || !String(b.name || '').trim()) bad('Account and name are required'); if (!(+b.dailyBudget > 0)) bad('Enter a daily budget');
  r.json(await I.googleCreateCampaign(await bizId(q), b.customer, { name: String(b.name).trim().slice(0, 100), dailyBudget: +b.dailyBudget })); }));
// ---- reports and moderation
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
// ---- account deletion (needed for Meta, Google and TikTok review): cascades to business, products, ads, events, saves, tokens
app.delete('/api/account', need, A(async (q, r) => { await prisma.user.delete({ where: { id: q.uid } }); cache.clear(); r.clearCookie('sb'); r.json({ ok: true }); }));
app.get('/api/stats', A(async (q, r) => { const [businesses, ads, cities, enquiries, demo] = await Promise.all([prisma.business.count({ where: { hidden: false } }), prisma.ad.count({ where: { status: 'active' } }), prisma.business.findMany({ where: { hidden: false }, select: { city: true } }), prisma.event.count({ where: { type: 'enquiry' } }), prisma.business.count({ where: { demo: true } })]);
  r.json({ businesses, ads, cities: new Set(cities.map(c => c.city.toLowerCase())).size, enquiries, demo, demoAllowed: process.env.NODE_ENV !== 'production' }); }));
const demoOK = (q: any, r: any, n: any) => process.env.NODE_ENV === 'production' ? r.status(403).json({ error: 'Demo data is disabled in production' }) : n();
app.post('/api/demo', demoOK, A(async (q, r) => { cache.clear(); r.json({ loaded: await seed.load() }); }));
app.delete('/api/demo', demoOK, A(async (q, r) => { await seed.remove(); cache.clear(); r.json({ ok: true }); }));
app.get('/healthz', A(async (q, r) => { await prisma.$queryRaw`SELECT 1`; r.json({ ok: true }); }));
app.use('/api', (q, r) => r.status(404).json({ error: 'Not found' }));
// ---- serve the built React client (production)
const dist = path.join(__dirname, '..', '..', 'client', 'dist');
app.get('/robots.txt', (q, r) => r.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /auth/\nSitemap: ${q.protocol}://${q.get('host')}/sitemap.xml\n`));
app.get('/sitemap.xml', A(async (q, r) => { const base = `${q.protocol}://${q.get('host')}`, bs = await prisma.business.findMany({ where: { demo: false, hidden: false }, select: { id: true }, orderBy: { id: 'asc' }, take: 5000 });
  r.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${base}/</loc></url>${bs.map(b => `<url><loc>${base}/b/${b.id}</loc></url>`).join('')}</urlset>`); }));
const indexFile = path.join(dist, 'index.html'), esc = (v: string) => String(v).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as any)[m]);
app.get('/b/:id', A(async (q, r) => {
  let html = fs.existsSync(indexFile) ? fs.readFileSync(indexFile, 'utf8') : '<!DOCTYPE html><html><head><meta charset="utf-8"><title>JetBoost</title></head><body><div id="root"></div></body></html>';
  const b = await prisma.business.findUnique({ where: { id: +q.params.id }, select: { name: true, category: true, city: true, about: true, hidden: true } });
  if (b && !b.hidden) {
    const title = `${b.name} · JetBoost`, desc = `${b.category} in ${b.city}. ${b.about}`.slice(0, 180), url = `${q.protocol}://${q.get('host')}/b/${q.params.id}`;
    const tags = `<meta name="description" content="${esc(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="JetBoost"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}"><meta name="twitter:card" content="summary">`;
    html = html.replace(/<title>.*?<\/title>/, () => `<title>${esc(title)}</title>`).replace('</head>', () => tags + '</head>');
  }
  r.type('html').send(html);
}));
if (fs.existsSync(dist)) { app.use(express.static(dist)); app.get(/^\/(?!api|auth).*/, (q, r) => r.sendFile(path.join(dist, 'index.html'))); }
// ---- errors from middleware (oversized or malformed requests) always answer in JSON
app.use((e: any, q: any, r: any, n: any) => {
  if (e.status === 413 || e.type === 'entity.too.large') return r.status(413).json({ error: 'That upload is too large. Use a smaller image.' });
  if (e.type === 'entity.parse.failed') return r.status(400).json({ error: 'Bad request' });
  console.error(e); r.status(500).json({ error: 'Something went wrong' });
});

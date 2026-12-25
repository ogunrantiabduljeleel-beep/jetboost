// Connected social accounts (YouTube, Instagram, Facebook, TikTok, Pinterest), the public feeds, and Meta and Google ad management.
import type { Express } from 'express';
import crypto from 'node:crypto';
import { prisma } from '../db';
import * as I from '../platforms';
import { A, bad, need, mine, bizId, cache } from '../lib';

export default function register(app: Express) {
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
  app.get('/api/integrations/facebook/pages', need, A(async (q, r) => r.json(await I.facebookPages(await bizId(q)))));
  app.post('/api/integrations/facebook/page', need, A(async (q, r) => { await I.setFacebookPage(await bizId(q), String(q.body.pageId || '')); cache.clear(); r.json({ ok: true }); }));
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
}

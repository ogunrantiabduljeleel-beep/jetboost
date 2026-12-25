// Sign-in, registration, password reset and the current user.
import type { Express } from 'express';
import crypto from 'node:crypto';
import { prisma } from '../db';
import { sendMail } from '../mailer';
import { A, bad, who, hash, check, login, isAdminUser, limited, sha } from '../lib';

export default function register(app: Express) {
  app.post('/api/auth/register', A(async (q, r) => { const { email, password } = q.body || {};
    if (!/^\S+@\S+\.\S+$/.test(email || '')) bad('Enter a valid email'); if ((password || '').length < 8) bad('Password must be at least 8 characters');
    try { const u = await prisma.user.create({ data: { email: email.toLowerCase(), pass: hash(password) } }); login(r, u.id); r.json({ id: u.id, email }); }
    catch (e: any) { if (e.code === 'P2002') bad('That email is already registered', 409); throw e; } }));
  app.post('/api/auth/login', A(async (q, r) => { const u = await prisma.user.findUnique({ where: { email: String((q.body || {}).email || '').toLowerCase() } });
    if (!u || !check(String(q.body.password || ''), u.pass)) bad('Email or password is incorrect', 401); login(r, u.id); r.json({ id: u.id, email: u.email }); }));
  app.post('/api/auth/logout', (q, r) => { r.clearCookie('sb'); r.json({ ok: true }); });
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
  app.get('/api/me', A(async (q, r) => { const uid = who(q); if (!uid) return r.json({ user: null, businesses: [] });
    r.json({ user: await prisma.user.findUnique({ where: { id: uid }, select: { id: true, email: true } }), businesses: await prisma.business.findMany({ where: { userId: uid }, orderBy: { id: 'asc' } }), isAdmin: await isAdminUser(uid) }); }));
}

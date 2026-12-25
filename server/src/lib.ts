// Shared helpers used by every route file: sign-in, current business, error handling and small constants.
import crypto from 'node:crypto';
import { prisma } from './db';
import SECRET from './secret';

export const A = (f: (q: any, r: any) => any) => async (q: any, r: any) => { try { await f(q, r); } catch (e: any) { if (!e.status) console.error(e); r.status(e.status || 500).json({ error: e.status ? e.message : 'Something went wrong' }); } };
export const bad = (m: string, s = 400): never => { const e: any = new Error(m); e.status = s; throw e; };
export const sign = (v: string) => crypto.createHmac('sha256', SECRET).update(v).digest('base64url');
export const mk = (uid: number) => { const b = Buffer.from(JSON.stringify({ uid, exp: Date.now() + 7 * 864e5 })).toString('base64url'); return b + '.' + sign(b); };
export function who(q: any): number | null { const t = q.cookies.sb; if (!t) return null; const [b, s] = t.split('.'); if (!s || sign(b) !== s) return null; try { const p = JSON.parse(Buffer.from(b, 'base64url').toString()); return p.exp > Date.now() ? p.uid : null; } catch { return null; } }
export const need = (q: any, r: any, n: any) => { q.uid = who(q); q.uid ? n() : r.status(401).json({ error: 'Sign in required' }); };
export const hash = (p: string) => { const s = crypto.randomBytes(16).toString('hex'); return s + ':' + crypto.scryptSync(p, s, 32).toString('hex'); };
export const check = (p: string, h: string) => { try { const [s, x] = h.split(':'); return crypto.timingSafeEqual(Buffer.from(x, 'hex'), crypto.scryptSync(p, s, 32)); } catch { return false; } };
export const login = (r: any, uid: number) => r.cookie('sb', mk(uid), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 864e5 });
export const isAdminUser = async (uid: number) => { const e = (process.env.ADMIN_EMAIL || '').trim().toLowerCase(); if (!e) return false; const u = await prisma.user.findUnique({ where: { id: uid }, select: { email: true } }); return !!u && u.email.toLowerCase() === e; };
export const adminOnly = async (q: any, r: any, n: any) => { try { q.uid = who(q); if (!q.uid) return r.status(401).json({ error: 'Sign in required' }); if (!(await isAdminUser(q.uid))) return r.status(403).json({ error: 'Admins only' }); n(); } catch (e) { n(e); } };
export const hits = new Map<string, number[]>();
export const limited = (ip: string) => { const now = Date.now(), a = (hits.get(ip) || []).filter(t => t > now - 36e5); a.push(now); hits.set(ip, a); return a.length > 5; };
// The business being worked on is chosen by the client (X-Business-Id header); it must belong to the signed-in user.
export const sha = (v: string) => crypto.createHash('sha256').update(v).digest('hex');
export const mine = async (q: any) => { const id = Number(q.headers['x-business-id']); return (id && await prisma.business.findFirst({ where: { id, userId: q.uid } })) || prisma.business.findFirst({ where: { userId: q.uid }, orderBy: { id: 'asc' } }); };
export const bizId = async (q: any) => ((await mine(q)) || bad('Register your business first')).id;
export const CATS = ['Fashion', 'Food', 'Beauty', 'Crafts', 'Tech', 'Services', 'Other'];
export const PUB = { id: true, name: true, category: true, city: true, about: true, logo: true, demo: true };
export const cache = new Map<string, { t: number; v: any }>(); // public feeds, 10 min

// robots.txt, sitemap.xml, shareable business pages with link previews, and the built React app.
import express from 'express';
import type { Express } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { prisma } from '../db';
import { A } from '../lib';

export default function register(app: Express) {
  const dist = path.resolve(__dirname, '..', '..', '..', 'client', 'dist');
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
}

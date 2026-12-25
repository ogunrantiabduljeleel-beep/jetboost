# JetBoost

A business directory with social media showcase and ad management, built for small businesses in Nigeria.

## Project layout
```
jetboost/
  client/              React 18 + TypeScript + Vite web app
    src/
      pages/           Discover, Saved, Studio, Insights, Admin, BusinessPage, ResetPassword
      components/      Card, BizSwitch, AuthForm, shared UI pieces
      lib/             api helper and shared app context
      styles.css       all styling
    public/            logos, favicon, privacy and data-deletion pages
  server/              Express API (TypeScript) with Prisma and PostgreSQL
    src/
      routes/          auth, businesses, ads, favourites, social, admin, system, public
      lib.ts           sign-in and shared helpers
      platforms.ts     YouTube, Instagram, Facebook, TikTok, Pinterest, Meta Ads and Google Ads clients
      db.ts mailer.ts seed.ts secret.ts index.ts app.ts
    prisma/schema.prisma   data model
    test/              automated checks (npm test)
  docs/                APPROVALS.md (platform reviews) and DOMAIN_CHECKLIST.md (going live on your own domain)
  docker-compose.yml   local PostgreSQL
  render.yaml          Render deployment blueprint
```

## Run locally
1. Start the database: `docker compose up -d`
2. Create your settings file: `copy server\.env.example server\.env`
3. Install everything: `npm install`
4. Create the tables: `npm run db:push`
5. Check it works: `npm test` (uses its own temporary schema, so your data is safe)
6. Run the app: `npm run dev`, then open http://localhost:5173

The API runs on port 3000 and the Vite client on 5173, which forwards `/api` and `/auth` to the API. In development, 5 demo Nigerian businesses load on first run. Remove them with the button on Discover, or `npm run seed:remove -w server`.

## Deploy: Neon + Render
1. **Neon:** create a database and copy its connection string (ends with `?sslmode=require`).
2. **Render:** push to GitHub, then New, Blueprint (reads `render.yaml`). Set `DATABASE_URL`, `BASE_URL`, and these optional settings: `ADMIN_EMAIL`, the `SMTP_*` values for password-reset email, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` for YouTube. `SESSION_SECRET` is generated for you; keep it safe, because it also encrypts stored social tokens. The build creates the database tables automatically.
3. Register each platform's redirect address as `BASE_URL/auth/<provider>/callback`.

Render's free plan sleeps when idle, so the first visit after a pause can take a while. Demo data is disabled in production.

## Settings (`server/.env`, or Render, Environment)
| Setting | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `BASE_URL` | Public address of the site |
| `SESSION_SECRET` | Signs sessions and encrypts stored tokens (required in production) |
| `ADMIN_EMAIL` | The account that sees the Admin page |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Email for password reset (Gmail app password works for early testing) |
| `CANONICAL_HOST` | Set after buying a domain so the old address redirects to it |
| `GOOGLE_*`, `FACEBOOK_*`, `INSTAGRAM_*`, `TIKTOK_*`, `PINTEREST_*` | Platform keys; see `docs/APPROVALS.md` |

## Features
- **Vendors:** up to 10 businesses per account, a public page and share link for each, ad drafts you can finish later, logo upload, products, 14-day analytics, and each business connects its own social accounts.
- **Visitors:** search and filter, save favourites, message vendors on WhatsApp, report a listing.
- **Platforms:** YouTube (channel and public videos), Instagram, Facebook Pages, TikTok, Pinterest (boards and pins), Meta Marketing and Google Ads management. These need platform approval first; see `docs/APPROVALS.md`.
- **Admin:** review reports, hide or delete listings.
- **Safety:** tokens encrypted at rest, account deletion, privacy and data-deletion pages, rate-limited reports and password reset.

## Going live on your own domain
See `docs/DOMAIN_CHECKLIST.md`.

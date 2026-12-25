# JetBoost

Business discovery, social media showcase and ad management for small businesses.

## Architecture
- `client/`: React 18 + TypeScript + Vite responsive web app
- `server/`: Express API (TypeScript), cookie-based authentication, social platform integrations
- `server/prisma/`: PostgreSQL data model (users, businesses, products, ads, events, favourites, connections)
- `docker-compose.yml`: local PostgreSQL database

## Run locally (VS Code)
1. Start the database: `docker compose up -d`
2. Create your settings file: `copy server\.env.example server\.env`
3. Install everything: `npm install` (this also generates the Prisma client)
4. Create the tables: `npm run db:push`
5. Check it works: `npm test` (uses its own temporary schema, so your data is safe)
6. Run the app: `npm run dev`, then open **http://localhost:5173**

The API runs on port 3000 and the Vite client on 5173, which forwards `/api` and `/auth` to the API. On first run in development, 5 demo Nigerian businesses are loaded. Remove them with the **Remove demo data** button on Discover, or `npm run seed:remove -w server`. To make demo businesses open WhatsApp chats with you, set `DEMO_WHATSAPP` in `server/.env` before the first run.

## Password reset email
Password reset sends an email through any SMTP service. Until you have a domain, a Gmail account works: turn on 2-Step Verification, create an App Password at https://myaccount.google.com/apppasswords, then set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER` (your Gmail), `SMTP_PASS` (the app password) and optionally `MAIL_FROM`. In development without these, the reset link is printed in the server terminal. Gmail suits early testing only (about 500 emails a day); move to a transactional email service on your own domain for launch.

## Platform approvals
See `APPROVALS.md` for what to prepare and submit for each platform.

## Using your own domain
See `DOMAIN_CHECKLIST.md` for the exact steps once you buy one.

## Deploy: Neon + Render (+ Vercel)
1. **Neon:** create a project and copy the connection string (ends with `?sslmode=require`). If you hit a `channel_binding` error, delete `&channel_binding=require` from it.
2. **Render:** push to GitHub, then New, Blueprint (reads `render.yaml`). Set `DATABASE_URL` to the Neon string and `BASE_URL` to your public address. The build runs `prisma db push` to create the tables. `SESSION_SECRET` is generated for you; keep it safe, because it also encrypts stored social tokens. This single service serves both the API and the React app, so it works on its own.
3. **Vercel (optional):** to serve the front end from a vercel.app address, import the same repo and replace both `YOUR-RENDER-APP.onrender.com` in `vercel.json` with your Render address. Vercel serves the React app and forwards `/api` and `/auth` to Render. Use the Vercel address as `BASE_URL` in that case.
4. Register each platform's redirect URI as `BASE_URL/auth/<provider>/callback`.

`prisma db push` is fine for the first deployment. Once you have real customers, switch to `prisma migrate` so schema changes never risk data. Render's free plan sleeps when idle, so the first request after a pause can be slow. Demo data is disabled when `NODE_ENV=production`.

## What is in it
- Vendors: manage up to 10 businesses per account, save ads as drafts and publish later, upload a logo, add products, connect accounts, create targeted ads (category and city), pause or resume them, see impressions, clicks, enquiries, profile views and saves.
- Visitors: search and filter, view products and social content, save favourites, message on WhatsApp.
- YouTube: channel name, subscribers and latest videos. Instagram, TikTok: recent posts and videos. Facebook: posts from a Page the vendor selects. Pinterest: boards and pins.
- Meta Marketing API: pick an ad account and Page, list campaigns, 30-day insights, pause or resume, launch a full campaign (campaign, ad set, creative, ad), all created PAUSED.
- Google Ads API: pick an account, 30-day report, pause or enable, create a paused Search campaign with budget.
- Stored social tokens are encrypted (AES-256-GCM). Account deletion, privacy and data-deletion pages are included for platform review.

## Platform setup
Redirect URI for every provider: `BASE_URL/auth/<provider>/callback`, where provider is `youtube`, `googleads`, `instagram`, `facebook`, `metaads`, `tiktok` or `pinterest`. Meta, TikTok and Google need an HTTPS public URL, so deploy first. Put keys in `server/.env` (locally) or the Render dashboard (live).

| Platform | Register at | Scopes used | Notes |
|---|---|---|---|
| YouTube Data API | Google Cloud Console: enable YouTube Data API v3, Web OAuth client | `youtube.readonly` | Consent-screen verification for public use. |
| Google Ads API | Same OAuth client plus Google Ads API; developer token from a manager account | `adwords` | Set `GOOGLE_ADS_DEVELOPER_TOKEN` (and `GOOGLE_ADS_LOGIN_CUSTOMER_ID` for manager accounts). Basic access approval needed beyond test accounts. |
| Instagram | Meta for Developers: Instagram API with Instagram Login | `instagram_business_basic` | Professional accounts only. |
| Facebook Pages | Meta for Developers: Facebook Login | `pages_show_list`, `pages_read_engagement` | App Review for users outside app roles. |
| Meta Marketing API | Same Meta app, add Marketing API | `ads_read`, `ads_management`, `business_management`, `pages_show_list` | Needs the Marketing API access tier for live use. |
| TikTok Display API | developers.tiktok.com: Login Kit + Display API | `user.info.basic`, `video.list` | App approval required. PKCE off by default (web flow). |
| Pinterest | developers.pinterest.com | `boards:read`, `pins:read`, `user_accounts:read` | Trial access first. |
| WhatsApp | No keys | n/a | `wa.me` click-to-chat links with enquiry tracking. |

API versions default to Graph/Marketing `v26.0` and Google Ads `v26`. Platforms retire old versions on a schedule, so review `GRAPH_VERSION` and `GOOGLE_ADS_VERSION` every few months.

## Brand files
`client/public/logo.svg`, `jetboost-logo.svg`, `favicon.svg`

# Going live on your own domain

Everything in the code is ready. When you buy a domain (say `jetboost.com`), do these steps in order. Total time: about 30 minutes plus DNS waiting.

## 1. Connect the domain to Render
1. Render dashboard (https://dashboard.render.com) -> your **jetboost** service -> **Settings** -> **Custom Domains** -> **Add Custom Domain**. Add both `jetboost.com` and `www.jetboost.com`.
2. Render shows the DNS records to create. Add them at your registrar exactly as shown (usually an `A`/`ALIAS` record for the root and a `CNAME` for `www`).
3. Wait until Render shows both as **Verified** and the HTTPS certificate as issued. DNS can take minutes to a few hours. Guide: https://render.com/docs/custom-domains

## 2. Tell the app its new address (Render -> Environment)
- `BASE_URL` = `https://jetboost.com`
- `CANONICAL_HOST` = `jetboost.com` (the old onrender.com address then redirects to it automatically)
- Save and deploy.

## 3. Update Google (YouTube and Google Ads)
At https://console.cloud.google.com/auth/clients edit `JetBoost web` and add:
- `https://jetboost.com/auth/youtube/callback`
- `https://jetboost.com/auth/googleads/callback`

Then in **Branding** (https://console.cloud.google.com/auth/branding) add `jetboost.com` as an authorised domain, and set the privacy policy link to `https://jetboost.com/privacy.html`. Now you can click **Publish app** in **Audience** and submit for verification, which removes the 7-day sign-out and the test-user limit.

## 4. Other platforms
Register `https://jetboost.com/auth/<provider>/callback` for Instagram, Facebook, Meta Ads, TikTok and Pinterest (`instagram`, `facebook`, `metaads`, `tiktok`, `pinterest`), with privacy policy `https://jetboost.com/privacy.html` and data deletion `https://jetboost.com/data-deletion.html`.

## 5. Tidy up
- Change the contact email on the two legal pages to an address on your domain (for example `privacy@jetboost.com`).
- Search engines: submit `https://jetboost.com/sitemap.xml` at https://search.google.com/search-console.
- Visit the old address and confirm it redirects.

## 6. Password-reset emails (optional next feature)
With a domain you can use an email service (for example Resend) to send from `no-reply@jetboost.com`. Ask for the password-reset feature when you are ready.

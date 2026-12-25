# Platform approvals: what to prepare and what to say

Each platform reviews apps before real users can connect. Rules change often, so treat this as a preparation guide and read each portal's current requirements before submitting. Everything below is something JetBoost already does or has pages for.

## Before you submit anywhere (one-time)
1. **A domain.** Google will not verify an `onrender.com` address, and Meta and TikTok strongly prefer your own domain. Follow `docs/DOMAIN_CHECKLIST.md` first.
2. **Public pages that already exist in the app:** home page (`/`), privacy policy (`/privacy.html`) and data deletion instructions (`/data-deletion.html`). Reviewers open these. Keep the contact email working.
3. **A short screen recording (1 to 3 minutes)** of the whole flow, narrated or captioned: sign in to JetBoost, open Vendor studio, click Connect for the platform, approve the permission screen, then show where the data appears on the business page. Every platform below asks for this.
4. **A test account and test business** with sample content, so reviewers can see real data. Give reviewers login details in the submission form.

## What JetBoost does with each platform (use this wording)
- **Purpose:** JetBoost is a business directory. Business owners connect their own social accounts so their latest public posts and videos appear on their business page, and they can view ad performance.
- **Data we read:** only the owner's own public content (and campaign reports for ad platforms).
- **What we never do:** we never post, comment, message, or change anything on the owner's accounts. Ad campaigns are only created when the owner explicitly asks, and always start paused.
- **Storage and deletion:** access tokens are encrypted at rest. Owners can disconnect at any time, which deletes the token, or delete their account, which deletes everything.

## Google: YouTube Data API (scope `youtube.readonly`)
- Portal: https://console.cloud.google.com/auth (Audience, Branding, Verification Center).
- Steps once you have a domain: add it as an authorised domain in Branding, verify ownership of the domain in Google Search Console (https://search.google.com/search-console), set the app home page and privacy policy links to your domain, then in Audience choose **Publish app** and submit for verification.
- The scope is read-only but still classed as sensitive, so Google reviews it. Expect to supply the demo video and a short justification, for example: "JetBoost displays a business owner's latest public YouTube videos on their business page. We request read-only access to the owner's channel and uploads list. We do not modify any content."
- Until verification: only added test users can connect, and they are signed out every 7 days.

## Google Ads API
- You need a **developer token** from a Google Ads manager account: https://ads.google.com/home/tools/manager-accounts/ then API Center. A test-level token only works with test accounts; apply for Basic access for real accounts.
- Put it in Render as `GOOGLE_ADS_DEVELOPER_TOKEN`. The Connect button for Google Ads appears only after that is set.
- Justification: "Business owners connect their own Google Ads account to see 30-day campaign performance and pause or enable their own campaigns inside JetBoost."

## Meta: Instagram, Facebook Pages and Marketing API
- Portal: https://developers.facebook.com/apps
- Create a **Business** type app. Add the products you need: Instagram API with Instagram Login, Facebook Login, Marketing API.
- Permissions JetBoost uses: `instagram_business_basic`, `pages_show_list`, `pages_read_engagement`, and for ads `ads_read`, `ads_management`, `business_management`. Request only what you need at first. Start with the first three; add the ad permissions later.
- Required fields: privacy policy URL, data deletion instructions URL, app icon, category. Complete **Business Verification** to get advanced access.
- Until approved, only people with a role on the app (add them under App roles) can connect. That is enough to test with your own accounts.
- Instagram works only for Business or Creator (professional) accounts.

## TikTok: Display API
- Portal: https://developers.tiktok.com
- Add Login Kit and Display API. Scopes: `user.info.basic`, `video.list`.
- Provide the website URL, privacy policy and terms pages, redirect URI `https://YOURDOMAIN/auth/tiktok/callback`, and the demo video. TikTok reviews each scope separately and is strict about the demo showing the exact flow.
- Terms of Service page: TikTok asks for one. JetBoost does not have one yet. Ask for it to be added before you apply.

## Pinterest
- Portal: https://developers.pinterest.com/apps/
- New apps start with **trial access** (usable with your own account). Apply for standard access with a demo video of the connect flow and the boards and pins shown on a business page.
- Scopes: `boards:read`, `pins:read`, `user_accounts:read`.

## WhatsApp
- Nothing to approve. Click-to-chat links (`wa.me`) work today.

## Suggested order
1. Domain, then Google verification (YouTube). It is the simplest and unlocks real users.
2. Meta with only the three read permissions (Instagram and Facebook Pages).
3. Pinterest trial, then TikTok.
4. Ad platforms (Meta Marketing, Google Ads) last, once the rest works and you have real advertisers.

# One-Click Deploy Guide (No Coding Required)

Launch your own full publication website on Cloudflare Workers — including CMS, admin dashboard, SEO tools, Visual Stories, newsletters, backup/restore, and custom domain support — in a few minutes without installing anything on your computer.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/iraghav7/mrkrn-studio)

---

## 1. What You Need Before Clicking Deploy

You only need **two free accounts**:

1. **A GitHub account** (`github.com`)
   - When you click **Deploy to Cloudflare**, Cloudflare creates a private/personal copy (fork/clone) of this repository inside your own GitHub account so you own your site code and future updates.
2. **A Cloudflare account** (`dash.cloudflare.com`)
   - Works on Cloudflare's **Free plan** as well as paid plans.
   - **Important first-time check in Cloudflare Dashboard:** Open **R2 Object Storage** once in the Cloudflare Dashboard and click to activate R2 (a payment method on file may be required by Cloudflare for R2 onboarding even within the free allowance). Without R2 activated, Cloudflare cannot create the media storage bucket (`MEDIA`).

> **Do I need a custom domain (`example.com`) right now?**  
> No. Your site will launch first on a free `*.workers.dev` address (for example `https://mrkrn.<your-subdomain>.workers.dev`). You can attach `example.com` anytime afterward in a few clicks.

---

## 2. Step-by-Step: Browser 1-Click Deploy (Recommended for Everyone)

### Step 1 — Click the Deploy Button
Click **Deploy to Cloudflare** at the top of this page (or in [README.md](../README.md)).

### Step 2 — Connect GitHub & Cloudflare
1. Sign in to your **Cloudflare account**.
2. Authorize **Cloudflare Workers & Pages** to connect to your **GitHub account**.
3. Cloudflare will offer to create a new repository copy under your GitHub username.

### Step 3 — Review Provisioned Resources
Cloudflare reads [wrangler.jsonc](../wrangler.jsonc) and [package.json](../package.json) and automatically sets up all required resources inside **your own** Cloudflare account:

| Binding | Cloudflare Service | Purpose |
|---|---|---|
| `DB` | **D1 Database** (`mrkrn`) | Articles, pages, categories, tags, users, settings, and reader likes/saves/shares |
| `MEDIA` | **R2 Bucket** (`mrkrn`) | Uploaded images, Visual Stories media, and CMS backups |
| `SESSION` | **KV Namespace** | Login sessions |
| `IMAGES` | **Cloudflare Images** | Responsive image resizing and optimization |
| `EMDASH_ROOMS` | **Durable Object** (`EmDashRoom`) | Collaborative editing state |
| Cron (`* * * * *`) | **Worker Trigger** | Scheduled publishing and background CMS tasks |

### Step 4 — Optional Secrets / Environment Variables (All Skippable)
During 1-Click Deploy, Cloudflare reads [`.dev.vars.example`](../.dev.vars.example) and [`package.json`](../package.json) to prompt for optional credentials — **you can leave all of them empty and click Deploy immediately**:

- **`EMDASH_ENCRYPTION_KEY`** *(Optional — leave blank to auto-generate)*
  If skipped/left empty, the automated deploy script ([scripts/oneclick-deploy.mjs](../scripts/oneclick-deploy.mjs)) generates a secure 32-byte random hex key and uploads it as a Worker secret automatically.
- **`EMDASH_OAUTH_GOOGLE_CLIENT_ID` & `EMDASH_OAUTH_GOOGLE_CLIENT_SECRET`** *(Optional — leave blank to skip)*
  Only fill these if you already created a Google OAuth Web Client in Google Cloud Console and want **"Sign in with Google"** on day one. If left empty, Google OAuth is cleanly skipped and built-in **Passkey / Admin login** works out of the box (you can add Google keys anytime later in Cloudflare Worker Secrets).

### Step 5 — Click Deploy & Wait ~1–2 Minutes
Cloudflare runs the repository's `pnpm deploy` command (`astro build && node scripts/oneclick-deploy.mjs`), which automatically:

1. Builds the Astro application (`dist/`).
2. Deploys the Worker and creates your `DB`, `MEDIA`, `SESSION`, `IMAGES`, and `EMDASH_ROOMS` bindings.
3. Applies all core EmDash database tables (`emdash migrate --d1 ... --expected-target-fingerprint ...`).
4. Creates MRKRN reader-engagement tables (`mrkrn_article_likes`, `mrkrn_saved_articles`, `mrkrn_author_follows`, `mrkrn_share_events`, `mrkrn_share_rate_limits`) via [migrations/001_reader_engagement.sql](../migrations/001_reader_engagement.sql).
5. Provisions `EMDASH_ENCRYPTION_KEY` automatically if not already set.

### Step 6 — Open Your Live Site & Complete Admin Setup
1. Visit your new Cloudflare URL printed at the end of the deployment (for example `https://mrkrn.<your-subdomain>.workers.dev/`).
   - On the very first request, EmDash automatically seeds starter collections, taxonomies, and sample pages/articles from [seed/seed.json](../seed/seed.json).
2. Open **`https://<your-site-url>/_emdash/admin`** in your browser.
3. Follow the on-screen **Admin Setup / Passkey Registration** prompt to create your owner admin account.

---

## 3. First-Time Customization Inside MRKRN Studio (Zero Code)

Once signed in to `/_emdash/admin`, click **MRKRN Studio** in the left sidebar. Everything can be configured visually across four workspaces:

1. **1. Settings & SEO**
   - **General & Reading**: Set your **Site Title**, **Tagline**, **Site Address (URL)**, **Global Language**, **Timezone**, **Date Format**, and **Permalinks** (`Post name`, `Day and name`, `Month and name`, `Numeric archive`, `Plain`, or `Custom Structure` plus custom Category/Tag bases and automatic `301` redirects).
   - **SEO & Search Studio**: Configure title templates, default Open Graph image, schema types, redirects/404 monitor, `robots.txt`, and AI keyphrase suggestions.
2. **2. Design & Layout**
   - **Branding & Icons**: Set your 3-box text logo/badge OR upload a custom logo/favicon pack (auto-generates favicon + PWA icons).
   - **Colors, Buttons & Scrolling**: Customize light/dark colors, Liquid Glass effects, global buttons, custom scrollbars, and top scroll progress bar.
   - **Header, Menus & Tab Bar** & **Author & Footer**: Configure navigation pills, mobile browser `<meta name="theme-color">`, author 3-box avatars/names, footer columns, and social links.
   - **Admin Backend UI**: Customize EmDash Admin backend colors, sidebar logo, favicon sync, Dev Admin/Author avatars, switches, badges, browser `<meta name="theme-color">`, admin scroll progress bar, or switch back to stock EmDash styling anytime with one toggle.
   - **Homepage Builder**: Reorder, create, rename, sync category/tag feeds, or remove homepage sections.
3. **3. Content, Growth & AI**
   - **Visual Stories**: Create 9:16 swipeable AMP Visual Stories (`/visual-stories/<slug>`).
   - **Newsletter UI & Subscribers**: Manage double opt-in subscribers and email campaigns (requires configuring an email plugin/provider in EmDash).
   - **Analytics & Consent**: Connect **Google Analytics 4 (`G-...`)**, **Google Tag Manager (`GTM-...`)**, and enable the built-in **Cookie Consent Banner** (Consent Mode v2).
   - **AI Editorial**: Connect an optional AI provider key for drafting/SEO suggestions.
4. **4. Monetization, Backup & Release**
   - **Google AdSense & `ads.txt`**: Configure AdSense publisher ID, Auto ads, slots, and `/ads.txt`.
   - **Backup & Migration**: Export/import complete site backups (JSON/ZIP) or migrate content from external platforms.
   - **System Health**: Check D1 tables, R2 storage, KV sessions, and SEO indexability in real time.

---

## 4. Connecting Your Own Domain (e.g. `example.com`)

You can attach a custom domain right after deploying or weeks later:

1. Make sure `example.com` DNS is managed in your Cloudflare account.
2. In Cloudflare Dashboard, open **Workers & Pages → `<your-worker-name>` → Settings → Domains & Routes**.
3. Click **Add → Custom Domain**, enter `example.com` (and optionally `www.example.com`), and save.
4. Cloudflare automatically issues an SSL certificate and creates the DNS record.
5. Open `/_emdash/admin` → **MRKRN Studio → Settings** and update **Site Address (URL)** to `https://example.com`.
   - Sitemap (`/sitemap.xml`), RSS (`/rss.xml`), `/robots.txt`, `/llms.txt`, canonical tags, and `/api/site.webmanifest` automatically adapt to your domain.

---

## 5. Optional: Enabling Google Sign-In Later

By default, Passkey/built-in admin sign-in works with zero OAuth setup. To enable **Google OAuth** later:

1. Open [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → Credentials → Create OAuth Client ID (Web application)**.
2. Under **Authorized redirect URIs**, add:
   ```text
   https://your-domain.com/_emdash/api/auth/oauth/google/callback
   ```
   *(Replace `your-domain.com` with your `*.workers.dev` or custom domain.)*
3. Add the two credentials as Worker Secrets in Cloudflare Dashboard (**Workers & Pages → `<your-worker>` → Settings → Variables and Secrets**):
   - `EMDASH_OAUTH_GOOGLE_CLIENT_ID`
   - `EMDASH_OAUTH_GOOGLE_CLIENT_SECRET`

---

## 6. Optional: Deploying From Your Own Computer (Developer CLI)

Requirements: **Node.js `>=22.23.4`**, **pnpm `11.9.0`**.

```powershell
git clone https://github.com/iraghav7/mrkrn-studio.git
Set-Location mrkrn-studio
pnpm install --frozen-lockfile
pnpm wrangler login
```

Set a Cloudflare API Token in your shell so `emdash migrate` can apply D1 core tables non-interactively, then run the full 1-command deploy:

```powershell
# Use a Cloudflare API Token with Workers Scripts, D1, R2, and KV edit permissions
$env:CLOUDFLARE_API_TOKEN = "your-cloudflare-api-token"
pnpm deploy
```

> **Test before deploying (no remote changes):**
> ```powershell
> pnpm test
> pnpm check:release-invariants
> pnpm check:plugin-routes
> pnpm typecheck
> pnpm build
> node scripts/oneclick-deploy.mjs --dry-run
> ```

> **Repository Maintainer Note:** Account-specific IDs are omitted from [wrangler.jsonc](../wrangler.jsonc) so anyone can deploy cleanly to their own Cloudflare account. If deploying to an existing single-account Worker configuration locally, pass `--config wrangler.jsonc.backup`.

---

## 7. Troubleshooting

| Issue | Likely Cause | Fix |
|---|---|---|
| R2 bucket creation fails during first deploy | R2 has not been activated once in Cloudflare Dashboard | Open **Cloudflare Dashboard → R2 Object Storage**, complete R2 activation, and re-run deploy |
| `CLOUDFLARE_API_TOKEN is not set` warning in local CLI deploy | Local terminal used `wrangler login` OAuth without `CLOUDFLARE_API_TOKEN` | Export `CLOUDFLARE_API_TOKEN` in your terminal and run `pnpm exec emdash migrate --d1 mrkrn --check` (then apply with `--expected-target-fingerprint`) |
| Starter articles or legal pages missing on first boot | EmDash D1 core tables were not migrated before requests hit the Worker | Re-run `pnpm deploy` (with `CLOUDFLARE_API_TOKEN` set), then reload `/` once to trigger auto-seeding from `seed/seed.json` |
| Google login shows `redirect_uri_mismatch` | Callback URL in Google Console does not match your live domain | Ensure Google OAuth has `https://<exact-domain>/_emdash/api/auth/oauth/google/callback` |
| Security notice for public forks | Credential files must never be committed | Keep `.env`, `.dev.vars`, API tokens, encryption keys, and `auth/` backups out of Git commits |

---

## 8. 1-Click Safe Updates (EmDash & MRKRN Studio)

Once your site is deployed, keeping it updated stays completely safe without erasing your articles, users, or MRKRN Studio settings:

1. **MRKRN Feature & Theme Updates (`Sync fork`)**:
   - Open your forked GitHub repository and click **Sync fork**.
   - Cloudflare Workers Builds automatically runs `pnpm deploy`: if pending D1 migrations exist on an already-initialized database, [scripts/oneclick-deploy.mjs](../scripts/oneclick-deploy.mjs) exports a pre-migration D1 safety snapshot first and aborts automatically if any conflicting/unknown migrations or locks exist.
2. **EmDash CMS Package Updates (1-Click Safe Update Workflow)**:
   - Open **Actions → 1-Click Safe Update → Run workflow** inside your GitHub repository.
   - Choose `emdash-safe` (compatible `1.x` updates) or `emdash-latest-major`.
   - The workflow [safe-update.yml](../.github/workflows/safe-update.yml) runs `pnpm test`, `check:release-invariants`, `check:plugin-routes`, `pnpm typecheck`, `pnpm build`, and `oneclick-deploy.mjs --dry-run`. Only if **all gates pass** does it open a Pull Request (`chore/safe-update-emdash`), leaving your live site untouched if anything fails.

---

## 9. Clean Template Repository & Untouched EmDash Core

- Contains **zero** sensitive credentials, `.env` values, `auth/` folders, OAuth client secrets, encryption keys, or personal Cloudflare resource IDs.
- Upstream `emdash` and `@emdash-cms/cloudflare` (`1.7.1`) packages are unmodified npm dependencies.
- Custom user settings live cleanly in plugin storage (`mrkrn-studio`), and reader engagement tables live separately in `mrkrn_*` D1 tables.
- Admin styling is injected non-destructively via [src/middleware.ts](../src/middleware.ts) and can be disabled anytime inside **MRKRN Studio → Design & Layout → Admin Backend UI**.

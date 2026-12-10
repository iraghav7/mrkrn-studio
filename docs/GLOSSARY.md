# Project Glossary

This glossary explains project-specific terms for new contributors.

| Term | Meaning in MRKRN |
|---|---|
| Astro | Web framework that owns public routes, layouts and server rendering. |
| EmDash | Content management system integrated into this Astro application. |
| CMS | Private editorial system used to create, review and publish content. |
| Worker | Cloudflare server-side application runtime. |
| D1 | Cloudflare-managed SQL database; the app binding is named `DB`. |
| R2 | Cloudflare object/media storage; the app binding is named `MEDIA`. |
| Durable Object (DO) | Stateful Cloudflare runtime object; EmDash editing rooms use `EMDASH_ROOMS`. |
| Wrangler | CLI used to run and deploy Cloudflare Workers. |
| Binding | Named connection from a Worker to a Cloudflare resource. The name in code/config must match exactly. |
| Seed | Initial structured configuration/data used to create the CMS content model. MRKRN seed file: `seed/seed.json`. |
| Collection | A content type in EmDash, such as Posts or Pages. |
| Taxonomy | Classification system for content, such as Category, Tag or Editorial Collection. |
| Byline | Author identity associated with an article. |
| Draft | Editorial content not publicly published. It must not appear in public pages, search, feeds, sitemap or shared caches. |
| Preview | Private review of unpublished content. Preview access must be protected. |
| Canonical URL | Preferred public URL for a page/article, used to avoid duplicate indexing. |
| RSS | XML feed readers can subscribe to for new published articles. |
| Sitemap | XML listing of public URLs intended for search-engine discovery. |
| PWA | Progressive Web App: installable website using a web app manifest and service worker. |
| Service worker | Browser script that can control network requests and offline behavior for a site. |
| CMP | Consent Management Platform; handles consent choices for relevant tracking/advertising technologies. |
| AdSense | Google's advertising service. It requires account approval and policy/privacy compliance. |
| TTS | Text-to-speech; reading article text aloud using browser or generated audio. |
| JSON-LD | JSON structured data embedded in a page, often used to describe articles, authors and organization. |
| WCAG | Web Content Accessibility Guidelines. MRKRN targets WCAG 2.2 AA; target is not proof of conformance. |
| CI | Continuous Integration: automated checks run by GitHub Actions. |
| Smoke test | Short set of critical checks after a build or deployment. |
| Rollback | Returning the deployed application to a previously known-good version. |
| Feature flag / kill switch | Configuration that disables a feature without removing its code. |
| Local-only state | Data saved in the current browser/device, not synced to an account or server. |
| Production | The live public environment and its real content/data. |
| Preview/staging | Isolated environment for testing before production. |
| Source present | Code/config exists; behavior may still be untested. |
| Verified | A recorded test passed in a named environment with commit evidence. |

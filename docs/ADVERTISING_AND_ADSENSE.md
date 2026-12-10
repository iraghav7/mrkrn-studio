# Advertising and Google AdSense

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md). Check the [Implementation Audit](IMPLEMENTATION_AUDIT.md) before changing feature status.

**Implementation status:** Admin settings, public configuration routes, article placements, conditional script-loading source and an `ads.txt` endpoint exist. This is not proof of a working or policy-compliant live advertising setup. Keep ads disabled until a proper CMP, provider approval, account configuration and runtime tests are complete.

## 1. Product rules

Advertising is a monetization layer, not an editorial feature. It must not influence coverage, conclusions, ranking, headlines, corrections or author decisions. Ads must be clearly distinguishable from editorial content and must not imitate navigation, downloads or article actions.

## 2. Existing source implementation

| Capability | Source | What exists |
|---|---|---|
| Admin AdSense settings | `src/plugins/admin/MonetizationSettingsPage.tsx` | Publisher ID, Auto ads and global enable settings |
| Server settings routes | `src/plugins/appearance.mjs` | Admin-protected read/write routes and public settings route |
| Article placements | `AdPlacementSettingsPage.tsx`, `src/pages/posts/[slug].astro` | Three configurable slots: after intro, mid-content, end |
| Public loader | `src/layouts/Base.astro` | Loads AdSense only when settings validate and the TCF API signals consent |
| ads.txt manager | `AdsTxtSettingsPage.tsx`, appearance plugin | Up to 50 validated seller records; admin-managed |
| Public ads.txt | `src/pages/ads.txt.ts` | Fetches plugin's public seller lines; returns text/plain or 503 |

The three placement slots default to disabled. A placement requires a valid slot identifier and the placement manager, global AdSense settings and consent conditions. The public endpoint validates the publisher ID format; it does not verify that the publisher owns the account.

## 3. Consent limitation — do not enable yet

The current public loader checks the IAB TCF API `__tcfapi`, purpose consent ID 1 and vendor ID 755. The repository does **not** contain a full consent-management platform (CMP) implementation that supplies the user interface and handles accept, reject, granular preferences, withdrawal, jurisdiction rules and consent-record lifecycle.

A hard-coded TCF check is not a CMP and is not sufficient evidence of legal compliance. Do not enable AdSense or Google Analytics until an appropriate CMP is selected, configured for the actual audience/jurisdictions and tested. Verify that withdrawal stops subsequent requests and that no prohibited cookies/network requests occur before consent.

## 4. Admin configuration

1. Obtain publisher and ad-unit identifiers from the actual provider account.
2. Open the EmDash admin plugin pages for Monetization, Ad Placements and Ads.txt.
3. Keep the global switch and each placement off during setup.
4. Enter only real account-supplied identifiers; never copy sample IDs.
5. Configure the CMP separately and test consent states.
6. Validate the live `/ads.txt` response after deployment.

Do not put arbitrary JavaScript or pasted ad code into the settings UI.

## 5. Placement policy

Current source supports article placements only:
- `article-after-intro`
- `article-mid-content`
- `article-end`

Header, archive, search and feed ad placements are not established by this source. Do not document them as implemented. Each slot must be labeled as advertising where required, preserve reading flow, avoid layout shifts and comply with provider density/placement rules.

## 6. Analytics

Google Analytics settings and a conditional GA4 page-view loader exist in the Appearance plugin and shared layout. The loader also depends on the TCF API and the current purpose/vendor consent check. No CMP UI is included here. Analytics must remain disabled until consent, privacy notice, data retention and jurisdiction requirements are reviewed and tested.

## 7. ads.txt behavior

The admin interface validates seller domain, publisher ID, relationship and optional certification authority ID. The public route `src/pages/ads.txt.ts` requests the plugin's public `adsTxtPublic` route. If the upstream route fails, the public endpoint returns HTTP 503 and `no-store`; if no seller records are configured, it can return an empty text response. Verify the deployed response and only publish records supplied by the advertising partner.

## 8. Release acceptance

- Provider account approval and current policy review complete.
- CMP supports accept, reject, granular choices and withdrawal as applicable.
- Consent signals are correct for all intended jurisdictions and providers.
- No ad/analytics request occurs before required consent.
- Withdrawal prevents further non-essential requests.
- Publisher and placement IDs are genuine and validated.
- All placements are visually reviewed on mobile/tablet/desktop.
- Ad blockers/provider failures do not break reading.
- Privacy/cookie disclosures match actual network/storage behavior.
- Global kill switch and rollback tested.
- Never click live ads to test revenue.


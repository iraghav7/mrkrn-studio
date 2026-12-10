# Article Experience

**Implementation status:** The global sticky header and A−/A+ controls are implemented in the current source; the behavior and limits below describe the intended experience. The current implementation and test evidence are summarized in [Implementation Audit](IMPLEMENTATION_AUDIT.md).

**Decision source:** [Approved Experience Baseline](APPROVED_EXPERIENCE_BASELINE.md) governs approved author avatar/name/date and shared-header behavior. This document specifies article-specific layout and reader interactions.

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md), then use the [Documentation Hub](README.md) to understand how this specification fits the project. This document defines intended behavior for its subject; it does not by itself prove that the feature is implemented or tested. Check [Implementation Audit](IMPLEMENTATION_AUDIT.md) for source evidence and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) for verification status. If this document conflicts with the current source, report and reconcile the difference—do not silently assume either is correct.


## 1. Article header

Each article should support:
- Category label and breadcrumb.
- Accurate headline and concise summary/dek.
- Author and contributor attribution.
- Publication date and meaningful updated date.
- Estimated reading time.
- Hero media with alt text, caption, and credit where appropriate.
- A visible **Share** button in the article header/action area, above the article body.

Do not display empty metadata fields or invented author credentials.

## 2. Article body

- Use **Source Serif 4** for article reading text, with **Plus Jakarta Sans** for article headings and interface elements; use **JetBrains Mono** for code and technical identifiers.
- The default article-body font size remains 18px, with the 16–28px reader-controlled range specified below. Font-family approval does not change these size requirements.
- Use semantic heading levels in a logical order.
- Preserve lists, tables, quotations, code, figures, and captions from the CMS.
- External links should be descriptive and distinguishable.
- References should appear near claims where practical and in a source list when appropriate.
- Correction notices and disclosures must be visible.
- Article text should remain readable when JavaScript is unavailable.

## 3. Table of contents and reading progress

Generate the table of contents from actual article headings. Each entry must link to a unique heading ID. Omit the TOC when there are too few meaningful sections. Active-section highlighting is optional enhancement and must not be the only way to navigate.

The reading progress indicator should reflect article-body progress, not unrelated page chrome. It must not obscure content or create excessive motion.

## 4. Advanced Listen to Article (TTS)

Provide a first-class listening mode with a provider-neutral player. The approved direction is a phased hybrid architecture: browser SpeechSynthesis first, with optional server-generated narration after provider, privacy, voice-rights, cost, and caching decisions are approved.

Core experience:
- Separate **Play**, **Pause**, **Resume**, **Stop**, and **Restart** actions with truthful enabled/disabled states.
- Previous/next paragraph or section navigation.
- Visible speed selector with 0.75×, 1×, 1.25×, 1.5×, 1.75×, and 2× presets where supported; persist the selected speed locally.
- Voice selection from voices actually available on the device/browser; handle asynchronous voice discovery and persist the choice locally.
- Explicit playback status (Idle, Loading voices, Speaking, Paused, Stopped, Completed, Error).
- Current article/section and paragraph count/position.
- Chunk/paragraph progress by default; word-level progress only when browser boundary events provide reliable character indices.
- Do not show fabricated elapsed/remaining time or a seek slider for native speech when reliable audio duration/position is unavailable.
- Paragraph highlighting by default when exact sentence timing is unavailable; optional gentle auto-scroll with a disable option.
- Tap a paragraph to start from that passage.
- Remember last article and approximate paragraph/character position locally; resume only after explicit user action.
- Local voice/speed/auto-scroll preferences and a clear-history action.
- No autoplay.

The narration extractor must use semantic article content and exclude navigation, controls, ads, recommendations, and other page chrome. Define speech rules for headings, lists, tables, captions, citations, URLs, numbers, abbreviations, and code. Do not read code as ordinary prose without a deliberate rule.

Browser speech voices vary by platform, installed voices, and language. Do not promise background playback, lock-screen controls, or Bluetooth/headphone integration until verified on supported target devices. Handle interruptions, route changes, unsupported languages, missing voices, and long articles without false playback state.

Generated narration is a later optional phase. Generate only from published canonical content; cache by article revision and voice/model settings; invalidate when spoken content changes; keep credentials server-side; set quotas/cost limits and a global disable switch. Never send private drafts to a provider without separate approval.

The article must remain readable if TTS is unavailable or fails. Controls must be keyboard and screen-reader accessible, respect reduced motion, and never steal focus. See [Advanced TTS](ADVANCED_TTS.md) for detailed requirements and acceptance tests.

## 5. Font-size controls and persistence

The global sticky header provides exactly two accessible controls, A− and A+, beside the MRKRN mark. No Reset action or current-size readout is rendered. These controls appear in the shared shell; they change only the article's main reading body.

- Minimum: **16px**.
- Default: **18px** for a first-time reader or when no valid preference exists.
- Maximum: **28px**.
- Adjustment step: **1px** per activation.
- The applied value must always remain within 16px–28px.
- Disable or otherwise clearly indicate the decrease/increase action at its respective limit.
- There is no Reset button; a first-time profile or invalid saved value uses the 18px default.
- Persist the chosen value in browser-local storage under a namespaced, versioned key (for example, `mrkrn:article-font-size:v1`). Restore it on later article visits and page reloads in the same browser profile.
- Validate stored data on read; ignore malformed, non-numeric, or out-of-range values and fall back to 18px.
- If local storage is unavailable or denied, controls must still work for the current page session; do not claim the preference was saved.
- Apply the size only to article-body reading text, not navigation, metadata, buttons, captions, or unrelated UI. Preserve a readable line height and content width at every supported size.
- Controls need accessible names, keyboard operation and visible focus. The sticky header keeps them available while reading and scrolling.

Acceptance checks: a fresh profile starts at 18px; A−/A+ respect 16px and 28px; the selected value survives reload and navigation between articles; invalid stored values fall back safely; storage failure does not break reading. Do not resize headings, navigation, metadata or other interface text.

## 6. Like and Save

Like toggles between liked and unliked; Save toggles a persistent saved-article relationship. Both require EmDash sign-in and appear in My Library. State is server-backed in D1, associated with the authenticated account, and must not trust an account ID from the browser. Expose button state accessibly and provide concise feedback. The separate custom D1 schema must be present in the target environment.

## 7. Article Share button and text-selection toolbar

These are two separate interactions with different payloads and must not be conflated.

### 7.1 Article-level Share button
- Place a visible **Share** button in the article header/action area above the article body.
- Its payload is the article title and canonical article URL, not the article's full text.
- Use the native share sheet when supported.
- If native sharing is unavailable, copy the canonical URL and provide visible feedback.
- This control remains available regardless of whether any text is selected.

### 7.2 Floating toolbar for selected text
- Display a contextual floating toolbar when the reader selects non-empty text within the article body.
- The toolbar contains exactly two actions: **Copy** and **Share**.
- **Copy:** copy only the current selected text (the selected range text). Never copy the full article, page text, or surrounding interface. Confirm only after the clipboard write succeeds.
- **Share:** share only the selected text, optionally accompanied by the canonical article URL as source context where supported. Do not replace the selection with the full article body.
- If native sharing is unavailable, provide a clear fallback that retains the selected text and article link. Do not silently claim that sharing occurred.
- Re-evaluate the selection when it changes. Hide the toolbar for an empty/collapsed/whitespace-only selection or when the selection is outside the article body.
- Reposition or dismiss it on scroll, resize, outside tap, route change, and selection collapse so it does not obscure the selected passage or become detached from it.
- Do not interfere with native text selection, copying, browser menus, or keyboard navigation. Provide accessible names, focus behavior, and keyboard activation.

### 7.3 Explicitly out of scope
There is **no separate Copy Article / Copy Full Article control** in the current product specification. Do not place such a control in the article header, floating toolbar, overflow menu, or copy confirmation. The floating toolbar's Copy action is selected-text-only.

### 7.4 Failure and platform behavior
- Handle clipboard API absence, permission denial, and write failures.
- Handle Web Share API absence, rejection, and user cancellation.
- Never auto-open the share sheet. A share sheet may open only after the reader explicitly activates a Share action.
- Do not display success feedback before the relevant operation succeeds.
- Preserve access to the normal article Share button even if text-selection APIs or floating positioning are unsupported.

## 8. Related stories and author context

Related stories must be published, canonical, and editorially relevant. Author cards must use verified author information. Omit the modules when no suitable content exists.

## 9. Print

Print output should include headline, author/date, article body, captions, citations, and correction notes. Hide navigation, action controls, overlays, and unrelated recommendations.


## 10. Desktop article composition

Use the verified Trek Pixels article page as a structural reference for desktop reading, not as a visual identity to copy.

### Wide introduction and hero
- Begin with a centered article introduction containing a back/breadcrumb link, category and optional tag links, headline, concise summary, byline, publication date, and reading time.
- At desktop widths, allow the introduction to use the wider site frame so the headline has room to breathe.
- Place the article action row beneath the introduction metadata and before the featured media or article body.
- Render featured media in a wide frame at approximately 2:1, preserving focal point, responsive sizing, alt text, caption, and credit.

### Three-column reading grid
At 1100px and wider, use:
1. **Left metadata rail:** author attribution, publication date, and reading time. It may be sticky while the reader scrolls.
2. **Central reading column:** approximately 36rem wide, containing the article body and its semantic rich content.
3. **Right context rail:** a TOC generated from actual H2/H3 headings, plus optional relevant sidebar modules. It may be sticky; if it exceeds the available viewport height, it may scroll internally. Hide the TOC when there are no meaningful headings.

Use a narrow left rail (approximately 9rem) and right rail (approximately 10rem) with responsive gutters. Do not let the rails compress the main reading column below a comfortable width.

### Responsive collapse
- Below the desktop breakpoint, collapse to a centered single-column reading flow.
- Move metadata and TOC into the document flow when the side rails no longer fit.
- On mobile, keep article controls compact and discoverable without obscuring the headline or reading text.
- Never require horizontal scrolling to read the article.

The layout may take inspiration from Trek Pixels' hierarchy and spacing, but must retain MRKRN's own visual identity, approved orange #FF4500, and typography system.


## Author row and Follow-to-newsletter interaction

- In the article introduction, show an author row with the author's avatar/brand profile image when available, the verified author display name, and a prominent **Follow** button aligned on the opposite side, matching the supplied mobile reference.
- The author name remains a link to that author's profile page when an author page is available. Do not invent author details or credentials; use the verified author record.
- Activating **Follow** opens the MRKRN newsletter subscription interface (for example, an accessible dialog or in-page panel) rather than silently changing to a followed state. The subscription interface must clearly explain what the reader is subscribing to and provide the email field, consent, submission feedback, and unsubscribe information.
- Connect the form to MRKRN's internal newsletter API. Do not send the reader to an external newsletter provider or claim a subscription until the API confirms success.
- If the newsletter API/configuration is unavailable, do not show a nonfunctional Follow button. Provide an accessible fallback or omit the control until the subscription workflow is operational.
- The dialog/panel must be keyboard accessible, closable, announce errors and success to assistive technology, and return focus to the Follow button when closed.

## Article-page global header parity

- The article page must use the same global header as the homepage and other public pages; do not create a reduced or visually different article-only masthead.
- Keep the MRKRN logo and the two A−/A+ reading controls together at the left. The brand mark itself has no tagline. Keep the day/night toggle, configured download action, and search control grouped at the right, with consistent order, spacing, alignment, responsive behavior, hover, focus, and touch behavior.
- The article page header must retain the same orange search hover/focus treatment (`#FF4500`) and theme behavior as the rest of the site.
- The article reading controls (font-size adjustment, listen, share, bookmark, and other article actions) remain in the article interface and must not replace or displace the global header actions.

## Reference-matched author avatar and date formatting

- Match the supplied light- and dark-mode mobile article screenshots for the author identity treatment: show a circular MRKRN orange `#FF4500` avatar containing the author's first initial in white. Use the author's actual profile image instead when one is configured; otherwise use the initial fallback.
- Keep the displayed author name in the normal primary text color (do not color the whole first name orange). Preserve the verified full name and profile link.
- In the article author row, align the avatar and author name on the left and the outlined **Follow** button on the right. Follow opens the newsletter subscription interface described above.
- Format the publication date in the English long-date style shown in the references: `Sunday, July 12, 2026` (full weekday, full month, day, four-digit year). Use the actual publication date and derive the weekday; never hardcode sample dates.
- In the article metadata line, show reading time followed by a centered dot and the long date, e.g. `4 min read · Sunday, July 12, 2026`.
- In compact bylines/cards, show `By [Author Name] · Sunday, July 12, 2026`. Keep the author name in normal text color; the avatar initial is the orange/white identity accent.
- Keep these treatments legible in both light and dark themes and consistent across article pages, story cards, author listings, and related-story modules.

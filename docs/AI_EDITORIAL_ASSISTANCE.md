# AI Editorial Assistance

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md). Check the [Implementation Audit](IMPLEMENTATION_AUDIT.md) before changing feature status.

**Implementation status:** The MRKRN Appearance plugin includes an administrator-only AI Editorial Assistant with multiple provider configurations, server-side generation and optional Tavily research. Provider credentials, encryption setup and live calls have not been verified by the repository CI.

## 1. Supported provider integrations

The current plugin source declares these provider families:

- OpenAI
- Anthropic
- Google Gemini
- xAI
- DeepSeek
- Mistral
- Groq
- OpenRouter
- Cohere
- Perplexity
- Together AI
- Fireworks AI
- Cerebras
- Hugging Face
- Azure OpenAI
- Custom OpenAI-compatible HTTPS endpoint

The admin UI supplies suggested model IDs. Provider model availability changes; administrators must confirm a model ID against their provider account. The plugin does not implement automatic provider failover.

## 2. Where the code lives

| File | Responsibility |
|---|---|
| `src/plugins/admin/AiEditorialPage.tsx` | Provider/model/key settings, research options and generation UI |
| `src/plugins/appearance.mjs` | Protected settings, credential storage, provider requests and Tavily calls |
| `astro.config.mjs` | Registers the MRKRN Appearance plugin |
| `seed/seed.json` | Does not seed provider credentials; keys are runtime secrets/settings |

## 3. Setup and secret handling

1. Configure EmDash's `EMDASH_ENCRYPTION_KEY` through the supported EmDash/Cloudflare secret mechanism before storing provider credentials.
2. Open EmDash Admin → MRKRN Appearance → AI Editorial Assistant.
3. Select a provider, enter the exact model ID and API key, and save.
4. Configure Azure endpoint/deployment/API version or a custom HTTPS endpoint only when using those provider types.
5. Add a Tavily key only if live research is needed.
6. Test with non-sensitive editorial notes first.

The admin routes require `plugins:manage`. Saved key values are represented to the UI as presence flags rather than returning the secret itself. Never place provider keys in client code, article content, Git, logs or screenshots.

## 4. Available tasks and research

The current generation route supports:
- Article outline.
- Headline suggestions and a short dek.
- Clearly labeled working draft.

Optional Tavily research can use a focused query or the editorial notes, with general/news topic selection. Up to eight results are passed to the writing model as **untrusted research leads**. The UI returns source titles/URLs separately for human verification.

A Tavily search result is not fact verification. Editors must open primary sources, confirm claims, check dates and context, and independently verify every citation before publication.

## 5. Safety and editorial controls

- Generated output is a working aid, not publish-ready copy.
- Human editorial review and source verification are mandatory.
- The generation response marks `reviewRequired: true`.
- The plugin does not create an automatic CMS publishing workflow.
- An `autoPublishing` setting is present in the admin settings model, but a setting flag is not evidence of a functioning publish scheduler. Keep it disabled; no autonomous publishing should be enabled.
- Treat supplied notes, retrieved web extracts and provider output as untrusted input.
- Do not send confidential, personal, embargoed or unpublished material to an external provider without explicit approval and an appropriate data-processing review.

## 6. Limits and operational checks

The plugin source includes server-side request limits, bounded input/output and provider timeouts. Confirm the exact configured values in `src/plugins/appearance.mjs` before relying on them operationally; CI does not exercise provider quotas or billing. Test invalid keys, unavailable models, rate limiting, provider errors, malformed responses, timeout behavior and secret redaction.

## 7. Acceptance checklist

- [ ] EmDash encryption key configured in the target environment.
- [ ] Admin-only access verified for all AI routes.
- [ ] Provider key is encrypted at rest and never returned to browser.
- [ ] Each provider/model tested with a non-sensitive prompt.
- [ ] Tavily research tested separately and as part of generation.
- [ ] Source URLs are independently opened and checked.
- [ ] Prompt-injection and untrusted-source tests completed.
- [ ] Rate limits, timeout and provider failure behavior verified.
- [ ] Auto-publishing remains disabled.
- [ ] Human approval required before CMS publication.


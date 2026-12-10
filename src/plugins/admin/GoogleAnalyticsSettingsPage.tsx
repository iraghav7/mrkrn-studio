import * as React from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import {
	DEFAULT_ANALYTICS_CONSENT_SETTINGS,
	GA4_MEASUREMENT_ID_RE,
	GTM_CONTAINER_ID_RE,
	type AnalyticsConsentSettings,
} from "../../utils/theme-settings.mjs";

const DEFAULTS: AnalyticsConsentSettings = { ...DEFAULT_ANALYTICS_CONSENT_SETTINGS };

export function GoogleAnalyticsSettingsPage() {
	const [saved, setSaved] = React.useState<AnalyticsConsentSettings>(DEFAULTS);
	const [draft, setDraft] = React.useState<AnalyticsConsentSettings>(DEFAULTS);
	const [loading, setLoading] = React.useState(true);
	const [saving, setSaving] = React.useState(false);
	const [error, setError] = React.useState("");
	const [notice, setNotice] = React.useState("");

	const load = React.useCallback(async () => {
		setLoading(true);
		setError("");
		try {
			const response = await apiFetch("/_emdash/api/plugins/mrkrn-studio/analyticsSettings");
			const result = await parseApiResponse<Partial<AnalyticsConsentSettings>>(response, "Could not load Analytics & Tag Manager settings");
			const merged: AnalyticsConsentSettings = { ...DEFAULTS, ...result };
			setSaved(merged);
			setDraft(merged);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not load Analytics & Tag Manager settings");
		} finally {
			setLoading(false);
		}
	}, []);

	React.useEffect(() => {
		void load();
	}, [load]);

	const save = async () => {
		setSaving(true);
		setError("");
		setNotice("");
		try {
			const response = await apiFetch("/_emdash/api/plugins/mrkrn-studio/saveAnalyticsSettings", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(draft),
			});
			const result = await parseApiResponse<AnalyticsConsentSettings & { ok: boolean; code?: string }>(
				response,
				"Could not save Analytics, GTM & Consent settings",
			);
			if (!result.ok) {
				const errMap: Record<string, string> = {
					INVALID_MEASUREMENT_ID: "Enter a valid GA4 Measurement ID in the format G-XXXXXXXXXX.",
					MEASUREMENT_ID_REQUIRED: "Enter a GA4 Measurement ID before enabling Google Analytics 4.",
					INVALID_GTM_ID: "Enter a valid Google Tag Manager Container ID in the format GTM-XXXXXXX.",
					GTM_ID_REQUIRED: "Enter a GTM Container ID before enabling Google Tag Manager.",
					INVALID_PRIVACY_URL: "Enter a valid Privacy Policy path (e.g. /privacy) or HTTPS URL.",
				};
				throw new Error(errMap[result.code || ""] || "Settings could not be saved. Please try again.");
			}
			const next: AnalyticsConsentSettings = {
				enabled: result.enabled,
				measurementId: result.measurementId,
				gtmEnabled: result.gtmEnabled,
				gtmContainerId: result.gtmContainerId,
				consentModeV2Enabled: result.consentModeV2Enabled,
				consentBannerEnabled: result.consentBannerEnabled,
				consentBannerTitle: result.consentBannerTitle,
				consentBannerBody: result.consentBannerBody,
				consentAcceptLabel: result.consentAcceptLabel,
				consentRejectLabel: result.consentRejectLabel,
				consentCustomizeLabel: result.consentCustomizeLabel,
				consentPrivacyPolicyPath: result.consentPrivacyPolicyPath,
			};
			setSaved(next);
			setDraft(next);
			setNotice("Saved Analytics, Google Tag Manager & Cookie Consent settings live.");
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not save settings");
		} finally {
			setSaving(false);
		}
	};

	const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
	const gaInvalid = draft.enabled && !GA4_MEASUREMENT_ID_RE.test(draft.measurementId.trim());
	const gtmInvalid = draft.gtmEnabled && !GTM_CONTAINER_ID_RE.test(draft.gtmContainerId.trim());

	return (
		<section className="space-y-6">
			<header className="space-y-1.5">
				<h1 className="text-2xl font-semibold">Analytics, Google Tag Manager &amp; Consent Studio</h1>
				<p className="text-sm text-kumo-muted">
					Configure Google Analytics 4, Google Tag Manager containers, and the built-in zero-bloat Cookie Consent Banner with Google Consent Mode v2.
				</p>
			</header>

			{loading ? (
				<p>Loading Analytics &amp; Tag settings…</p>
			) : (
				<div className="max-w-3xl space-y-5">
					<div className="space-y-4 rounded-xl border p-4">
						<h2 className="text-base font-semibold">1. Google Analytics 4 (Direct Tag)</h2>
						<label className="flex items-start gap-3 text-sm">
							<input
								type="checkbox"
								className="mt-1"
								checked={draft.enabled}
								onChange={(e) => {
									const enabled = e.currentTarget.checked;
									setDraft((c) => ({ ...c, enabled }));
								}}
							/>
							<span>
								<strong className="block">Enable Google Analytics 4</strong>
								<span className="text-xs text-kumo-muted">Loads <code>gtag.js</code> asynchronously via idle callback after visitor consent.</span>
							</span>
						</label>
						<label className="grid gap-1 text-sm">
							<span className="font-medium">GA4 Measurement ID</span>
							<input
								className="w-full rounded-md border px-3 py-2 font-mono text-sm"
								type="text"
								placeholder="G-XXXXXXXXXX"
								maxLength={32}
								value={draft.measurementId}
								onChange={(e) => {
									const measurementId = e.currentTarget.value.trim().toUpperCase();
									setDraft((c) => ({ ...c, measurementId }));
								}}
							/>
						</label>
					</div>

					<div className="space-y-4 rounded-xl border p-4">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<h2 className="text-base font-semibold">2. Google Tag Manager (GTM Container)</h2>
							{draft.enabled && draft.gtmEnabled && (
								<span className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
									Tip: Avoid double-counting GA4 inside GTM if direct GA4 above is also active
								</span>
							)}
						</div>
						<label className="flex items-start gap-3 text-sm">
							<input
								type="checkbox"
								className="mt-1"
								checked={draft.gtmEnabled}
								onChange={(e) => {
									const gtmEnabled = e.currentTarget.checked;
									setDraft((c) => ({ ...c, gtmEnabled }));
								}}
							/>
							<span>
								<strong className="block">Enable Google Tag Manager</strong>
								<span className="text-xs text-kumo-muted">Injects <code>gtm.js</code> asynchronously after consent — skipped automatically on admin/preview routes.</span>
							</span>
						</label>
						<label className="grid gap-1 text-sm">
							<span className="font-medium">GTM Container ID</span>
							<input
								className="w-full rounded-md border px-3 py-2 font-mono text-sm"
								type="text"
								placeholder="GTM-XXXXXXX"
								maxLength={24}
								value={draft.gtmContainerId}
								onChange={(e) => {
									const gtmContainerId = e.currentTarget.value.trim().toUpperCase();
									setDraft((c) => ({ ...c, gtmContainerId }));
								}}
							/>
						</label>
					</div>

					<div className="space-y-4 rounded-xl border p-4">
						<h2 className="text-base font-semibold">3. Built-in Cookie Consent Banner &amp; Consent Mode v2</h2>
						<div className="grid gap-3">
							<label className="flex items-start gap-3 text-sm">
								<input
									type="checkbox"
									className="mt-1"
									checked={draft.consentModeV2Enabled}
									onChange={(e) => {
										const consentModeV2Enabled = e.currentTarget.checked;
										setDraft((c) => ({ ...c, consentModeV2Enabled }));
									}}
								/>
								<span>
									<strong className="block">Enable Google Consent Mode v2 (Default Denied Signals)</strong>
									<span className="text-xs text-kumo-muted">Sends denied defaults for <code>analytics_storage</code>, <code>ad_storage</code>, <code>ad_user_data</code>, and <code>ad_personalization</code> until accepted.</span>
								</span>
							</label>

							<label className="flex items-start gap-3 text-sm">
								<input
									type="checkbox"
									className="mt-1"
									checked={draft.consentBannerEnabled}
									onChange={(e) => {
										const consentBannerEnabled = e.currentTarget.checked;
										setDraft((c) => ({ ...c, consentBannerEnabled }));
									}}
								/>
								<span>
									<strong className="block">Show Built-in Liquid Glass Cookie Consent Banner</strong>
									<span className="text-xs text-kumo-muted">Lets visitors Accept, Reject Non-Essential, or Customize categories and adds a footer &ldquo;Cookie Preferences&rdquo; button.</span>
								</span>
							</label>
						</div>

						<div className="grid gap-3 md:grid-cols-2">
							<label className="grid gap-1 text-sm md:col-span-2">
								<span className="font-medium">Banner Heading</span>
								<input
									className="w-full rounded-md border px-3 py-2 text-sm"
									type="text"
									maxLength={80}
									value={draft.consentBannerTitle}
									onChange={(e) => {
										const consentBannerTitle = e.currentTarget.value;
										setDraft((c) => ({ ...c, consentBannerTitle }));
									}}
								/>
							</label>
							<label className="grid gap-1 text-sm md:col-span-2">
								<span className="font-medium">Banner Message</span>
								<textarea
									className="w-full rounded-md border px-3 py-2 text-sm"
									rows={2}
									maxLength={280}
									value={draft.consentBannerBody}
									onChange={(e) => {
										const consentBannerBody = e.currentTarget.value;
										setDraft((c) => ({ ...c, consentBannerBody }));
									}}
								/>
							</label>
							<label className="grid gap-1 text-sm">
								<span className="font-medium">Accept Button Text</span>
								<input
									className="w-full rounded-md border px-3 py-2 text-sm"
									type="text"
									maxLength={32}
									value={draft.consentAcceptLabel}
									onChange={(e) => {
										const consentAcceptLabel = e.currentTarget.value;
										setDraft((c) => ({ ...c, consentAcceptLabel }));
									}}
								/>
							</label>
							<label className="grid gap-1 text-sm">
								<span className="font-medium">Reject Button Text</span>
								<input
									className="w-full rounded-md border px-3 py-2 text-sm"
									type="text"
									maxLength={32}
									value={draft.consentRejectLabel}
									onChange={(e) => {
										const consentRejectLabel = e.currentTarget.value;
										setDraft((c) => ({ ...c, consentRejectLabel }));
									}}
								/>
							</label>
							<label className="grid gap-1 text-sm">
								<span className="font-medium">Customize Button Text</span>
								<input
									className="w-full rounded-md border px-3 py-2 text-sm"
									type="text"
									maxLength={24}
									value={draft.consentCustomizeLabel}
									onChange={(e) => {
										const consentCustomizeLabel = e.currentTarget.value;
										setDraft((c) => ({ ...c, consentCustomizeLabel }));
									}}
								/>
							</label>
							<label className="grid gap-1 text-sm">
								<span className="font-medium">Privacy Policy Link (/privacy or HTTPS)</span>
								<input
									className="w-full rounded-md border px-3 py-2 font-mono text-xs"
									type="text"
									maxLength={160}
									value={draft.consentPrivacyPolicyPath}
									onChange={(e) => {
										const consentPrivacyPolicyPath = e.currentTarget.value;
										setDraft((c) => ({ ...c, consentPrivacyPolicyPath }));
									}}
								/>
							</label>
						</div>

						<p className="rounded-lg border px-3 py-2 text-xs text-kumo-muted">
							<strong>Performance &amp; Compliance Note:</strong> Both GA4 &amp; GTM load strictly <em>after</em> user consent via <code>requestIdleCallback</code> / <code>async</code> so FCP/LCP speed stays fast. If an external certified IAB TCF CMP (<code>window.__tcfapi</code>) is detected, the built-in banner auto-defers so EEA/UK AdSense TCF signals never conflict.
						</p>
					</div>

					{error && <p role="alert" className="text-sm text-kumo-danger">{error}</p>}
					{notice && <p role="status" className="text-sm text-kumo-success">{notice}</p>}

					<div className="flex flex-wrap gap-2">
						<button
							type="button"
							className="rounded-md bg-kumo-brand px-4 py-2 text-sm font-medium text-white"
							disabled={!dirty || saving || gaInvalid || gtmInvalid}
							onClick={() => void save()}
						>
							{saving ? "Saving…" : "Save Analytics, GTM & Consent"}
						</button>
						<button
							type="button"
							className="rounded-md border px-4 py-2 text-sm"
							disabled={!dirty || saving}
							onClick={() => {
								setDraft(saved);
								setError("");
								setNotice("Unsaved changes discarded.");
							}}
						>
							Discard changes
						</button>
					</div>
				</div>
			)}
		</section>
	);
}

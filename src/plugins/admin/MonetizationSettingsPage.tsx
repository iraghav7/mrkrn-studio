import * as React from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";

type Settings = { enabled: boolean; publisherId: string; autoAds: boolean };

export function MonetizationSettingsPage() {
  const [settings, setSettings] = React.useState<Settings>({ enabled: false, publisherId: "", autoAds: false });
  const [draft, setDraft] = React.useState<Settings>({ enabled: false, publisherId: "", autoAds: false });
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [notice, setNotice] = React.useState("");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    let active = true;
    apiFetch("/_emdash/api/plugins/mrkrn-studio/adsSettings")
      .then((response) => parseApiResponse<Settings>(response, "Could not load advertising settings"))
      .then((value) => { if (active) { setSettings(value); setDraft(value); } })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Could not load settings"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const save = async () => {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await apiFetch("/_emdash/api/plugins/mrkrn-studio/saveAdsSettings", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft),
      });
      const result = await parseApiResponse<Settings & { ok: boolean; code?: string }>(response, "Could not save advertising settings");
      if (!result.ok) throw new Error(result.code === "INVALID_PUBLISHER_ID" ? "Publisher ID must look like ca-pub- followed by 16 digits." : result.code === "ADS_SETTINGS_REQUIRED" ? "Enter a valid Publisher ID and enable Auto ads before enabling AdSense." : "Could not save settings.");
      setSettings(draft); setNotice("Advertising settings saved.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save settings"); }
    finally { setSaving(false); }
  };

  return <section className="space-y-6">
    <header className="space-y-2">
      <h1 className="text-2xl font-semibold">Monetization</h1>
      <p className="text-sm text-kumo-muted">Configure Google AdSense. Ads remain off until explicitly enabled with a valid publisher ID.</p>
    </header>
    <section className="space-y-4 rounded-lg border p-4">
      <h2 className="text-lg font-semibold">Google AdSense</h2>
      <label className="grid gap-1 text-sm"><span className="font-medium">Publisher ID</span><input className="w-full rounded-md border px-3 py-2" placeholder="ca-pub-1234567890123456" value={draft.publisherId} onChange={(event) => { const publisherId = event.currentTarget.value; setDraft((v) => ({ ...v, publisherId })); }} /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.autoAds} onChange={(event) => { const autoAds = event.currentTarget.checked; setDraft((v) => ({ ...v, autoAds })); }} /> Enable Google Auto ads</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.enabled} onChange={(event) => { const enabled = event.currentTarget.checked; setDraft((v) => ({ ...v, enabled })); }} /> Enable AdSense globally</label>
      <p className="text-sm text-kumo-muted">Privacy gate: public ad loading requires a compatible IAB TCF consent-management platform and an affirmative consent signal. This page does not provide a CMP or create consent. Keep ads disabled until your CMP is installed, configured, and tested for your audience and jurisdictions.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded-md bg-kumo-brand px-4 py-2 text-sm font-medium text-white" disabled={loading || saving} onClick={() => void save()}>{saving ? "Saving…" : "Save settings"}</button>
        <button type="button" className="rounded-md border px-4 py-2 text-sm" disabled={saving} onClick={() => setDraft(settings)}>Discard</button>
      </div>
      {notice && <p role="status" className="text-sm text-kumo-muted">{notice}</p>}
      {error && <p role="alert" className="text-sm text-kumo-danger">{error}</p>}
    </section>
    <section className="rounded-lg border p-4 text-sm">
      <h2 className="font-semibold">Before enabling ads</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-kumo-muted">
        <li>Obtain Google AdSense approval and a real publisher ID.</li>
        <li>Install and test a compatible consent-management platform.</li>
        <li>Update the Privacy page to describe actual cookies, vendors, and consent choices.</li>
        <li>Test that ads never load in admin, preview, draft, or private routes.</li>
      </ul>
    </section>
  </section>;
}

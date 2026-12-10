import * as React from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";

type PlacementId = "article-after-intro" | "article-mid-content" | "article-end";
type Placement = { enabled: boolean; slot: string; format: "auto" | "rectangle" | "horizontal" | "vertical"; responsive: boolean };
type Payload = { enabled: boolean; placements: Record<PlacementId, Placement>; updatedAt: string | null };
const ids: PlacementId[] = ["article-after-intro", "article-mid-content", "article-end"];
const labels: Record<PlacementId, string> = {
  "article-after-intro": "After article introduction",
  "article-mid-content": "Middle of article",
  "article-end": "End of article",
};
const defaults = (): Record<PlacementId, Placement> => Object.fromEntries(ids.map((id) => [id, { enabled: false, slot: "", format: "auto", responsive: true }])) as Record<PlacementId, Placement>;

export function AdPlacementSettingsPage() {
  const [enabled, setEnabled] = React.useState(false);
  const [placements, setPlacements] = React.useState(defaults);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [updatedAt, setUpdatedAt] = React.useState<string | null>(null);
  const load = React.useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await apiFetch("/_emdash/api/plugins/mrkrn-studio/adPlacementSettings");
      const data = await parseApiResponse<Payload>(response, "Could not load ad placements");
      setEnabled(data.enabled === true);
      setPlacements({ ...defaults(), ...(data.placements || {}) });
      setUpdatedAt(data.updatedAt);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load ad placements"); }
    finally { setLoading(false); }
  }, []);
  React.useEffect(() => { void load(); }, [load]);
  const update = (id: PlacementId, patch: Partial<Placement>) => setPlacements(current => ({ ...current, [id]: { ...current[id], ...patch } }));
  const save = async () => {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await apiFetch("/_emdash/api/plugins/mrkrn-studio/saveAdPlacementSettings", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled, placements }),
      });
      const result = await parseApiResponse<{ ok: boolean; code?: string; placements?: Record<PlacementId, Placement>; updatedAt?: string }>(response, "Could not save ad placements");
      if (!result.ok) throw new Error(result.code === "INVALID_SLOT" ? "Ad unit ID may contain only letters, numbers, underscores and hyphens (maximum 40 characters)." : "Could not save ad placements.");
      setPlacements({ ...defaults(), ...(result.placements || {}) }); setUpdatedAt(result.updatedAt || null);
      setNotice("Placement settings saved. Ads remain disabled unless AdSense is globally enabled and valid consent is available.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save ad placements"); }
    finally { setSaving(false); }
  };
  return <section className="space-y-6">
    <header className="space-y-2"><h1 className="text-2xl font-semibold">Ad placement manager</h1><p className="text-sm text-kumo-muted">Configure individual AdSense units in article pages. Every placement is off by default. Add the AdSense ad unit ID from your account; never paste ad code or JavaScript here.</p></header>
    <section className="rounded-lg border p-4 space-y-3">
      <label className="flex items-center gap-3 text-sm font-medium"><input type="checkbox" checked={enabled} onChange={e => setEnabled(e.currentTarget.checked)} /> Enable the placement manager (global kill switch)</label>
      <p className="text-sm text-kumo-muted">This switch does not override the global AdSense setting, publisher validation, or the site's existing TCF consent gate.</p>
    </section>
    {ids.map(id => <section key={id} className="rounded-lg border p-4 space-y-3">
      <label className="flex items-center gap-3 font-medium"><input type="checkbox" checked={placements[id].enabled} onChange={e => update(id, { enabled: e.currentTarget.checked })} /> {labels[id]}</label>
      <label className="grid gap-1 text-sm"><span>Ad unit ID / slot</span><input className="rounded-md border px-3 py-2" maxLength={40} placeholder="1234567890" value={placements[id].slot} onChange={e => update(id, { slot: e.currentTarget.value })} /></label>
      <label className="grid gap-1 text-sm"><span>Format</span><select className="rounded-md border px-3 py-2" value={placements[id].format} onChange={e => update(id, { format: e.currentTarget.value as Placement["format"] })}><option value="auto">Auto</option><option value="rectangle">Rectangle</option><option value="horizontal">Horizontal</option><option value="vertical">Vertical</option></select></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={placements[id].responsive} onChange={e => update(id, { responsive: e.currentTarget.checked })} /> Responsive ad unit</label>
    </section>)}
    <div className="flex flex-wrap gap-2"><button type="button" className="rounded-md bg-kumo-brand px-4 py-2 text-sm font-medium text-white" disabled={loading || saving} onClick={() => void save()}>{saving ? "Saving…" : "Save placements"}</button><button type="button" className="rounded-md border px-4 py-2 text-sm" disabled={saving} onClick={() => void load()}>Reload</button></div>
    {updatedAt && <p className="text-xs text-kumo-muted">Last saved: {new Date(updatedAt).toLocaleString()}</p>}
    {notice && <p role="status" className="text-sm text-kumo-muted">{notice}</p>}
    {error && <p role="alert" className="text-sm text-kumo-danger">{error}</p>}
  </section>;
}

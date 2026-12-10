import * as React from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";

type Entry = { domain: string; publisherId: string; relationship: "DIRECT" | "RESELLER"; certificationId: string };
type Payload = { entries: Entry[]; updatedAt: string | null };

const emptyEntry = (): Entry => ({ domain: "", publisherId: "", relationship: "DIRECT", certificationId: "" });

export function AdsTxtSettingsPage() {
  const [entries, setEntries] = React.useState<Entry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [updatedAt, setUpdatedAt] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await apiFetch("/_emdash/api/plugins/mrkrn-studio/adsTxtSettings");
      const result = await parseApiResponse<Payload>(response, "Could not load ads.txt records");
      setEntries(result.entries || []); setUpdatedAt(result.updatedAt);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load ads.txt records"); }
    finally { setLoading(false); }
  }, []);

  React.useEffect(() => { void load(); }, [load]);

  const update = (index: number, patch: Partial<Entry>) => setEntries((current) => current.map((entry, i) => i === index ? { ...entry, ...patch } : entry));
  const save = async () => {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await apiFetch("/_emdash/api/plugins/mrkrn-studio/saveAdsTxtSettings", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entries }),
      });
      const result = await parseApiResponse<{ ok: boolean; entries?: Entry[]; updatedAt?: string; code?: string }>(response, "Could not save ads.txt records");
      if (!result.ok) {
        const messages: Record<string, string> = {
          INVALID_DOMAIN: "Enter a valid seller domain, for example google.com.",
          INVALID_PUBLISHER_ID: "Seller account ID must be pub- followed by 16 digits (or 16 digits).",
          INVALID_RELATIONSHIP: "Relationship must be DIRECT or RESELLER.",
          INVALID_CERTIFICATION_ID: "Certification authority ID must be 16 hexadecimal characters.",
          TOO_MANY_ENTRIES: "A maximum of 50 seller records is allowed.",
        };
        throw new Error(messages[result.code || ""] || "Could not save ads.txt records.");
      }
      setEntries(result.entries || []); setUpdatedAt(result.updatedAt || null); setNotice("Seller records saved. The public /ads.txt endpoint is implemented; verify the live response after deploying this branch.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save ads.txt records"); }
    finally { setSaving(false); }
  };

  return <section className="space-y-6">
    <header className="space-y-2">
      <h1 className="text-2xl font-semibold">Ads.txt seller records</h1>
      <p className="text-sm text-kumo-muted">Manage verified authorized digital seller declarations. Add only records supplied by Google or another advertising partner; never guess or copy sample IDs.</p>
    </header>
    <section className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Authorized sellers</h2><button type="button" className="rounded-md border px-3 py-2 text-sm" onClick={() => setEntries((current) => [...current, emptyEntry()])} disabled={entries.length >= 50}>Add record</button></div>
      {loading ? <p className="text-sm text-kumo-muted">Loading records…</p> : entries.length === 0 ? <p className="text-sm text-kumo-muted">No seller records configured. The system will not publish placeholder declarations.</p> : entries.map((entry, index) => <div key={index} className="grid gap-3 rounded-md border p-3 md:grid-cols-2">
        <label className="grid gap-1 text-sm"><span className="font-medium">Seller domain</span><input className="rounded-md border px-3 py-2" placeholder="google.com" value={entry.domain} onChange={(event) => update(index, { domain: event.currentTarget.value })} /></label>
        <label className="grid gap-1 text-sm"><span className="font-medium">Publisher / account ID</span><input className="rounded-md border px-3 py-2" placeholder="pub-0000000000000000" value={entry.publisherId} onChange={(event) => update(index, { publisherId: event.currentTarget.value })} /></label>
        <label className="grid gap-1 text-sm"><span className="font-medium">Relationship</span><select className="rounded-md border px-3 py-2" value={entry.relationship} onChange={(event) => update(index, { relationship: event.currentTarget.value as Entry["relationship"] })}><option value="DIRECT">DIRECT</option><option value="RESELLER">RESELLER</option></select></label>
        <label className="grid gap-1 text-sm"><span className="font-medium">Certification authority ID (optional)</span><input className="rounded-md border px-3 py-2" placeholder="f08c47fec0942fa0" value={entry.certificationId} onChange={(event) => update(index, { certificationId: event.currentTarget.value })} /></label>
        <div className="md:col-span-2"><button type="button" className="rounded-md border px-3 py-1.5 text-sm" onClick={() => setEntries((current) => current.filter((_, i) => i !== index))}>Remove record</button></div>
      </div>)}
      <div className="flex flex-wrap gap-2"><button type="button" className="rounded-md bg-kumo-brand px-4 py-2 text-sm font-medium text-white" disabled={loading || saving} onClick={() => void save()}>{saving ? "Saving…" : "Save seller records"}</button><button type="button" className="rounded-md border px-4 py-2 text-sm" disabled={saving} onClick={() => void load()}>Reload</button></div>
      {updatedAt && <p className="text-xs text-kumo-muted">Last saved: {new Date(updatedAt).toLocaleString()}</p>}
      {notice && <p role="status" className="text-sm text-kumo-muted">{notice}</p>}
      {error && <p role="alert" className="text-sm text-kumo-danger">{error}</p>}
    </section>
    <p className="text-sm text-kumo-muted">Important: records are published at /ads.txt as plain text through the public plugin endpoint. Add only seller declarations confirmed by your advertising partners, then verify the response on the deployed site.</p>
  </section>;
}

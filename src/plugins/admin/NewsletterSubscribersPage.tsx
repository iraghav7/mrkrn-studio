import * as React from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";

type Subscriber = {
	id: string;
	email: string;
	status: "pending" | "confirmed";
	consentAt: string;
	createdAt: string;
	confirmedAt: string | null;
};

type SubscriberPage = {
	items: Subscriber[];
	nextCursor?: string;
	confirmedCount: number;
	pendingCount: number;
};

type Campaign = {
	id: string;
	subject: string;
	status: string;
	sentCount: number;
	failedCount: number;
	createdAt: string;
	nextCursor?: string | null;
};

export function NewsletterSubscribersPage() {
	const [data, setData] = React.useState<SubscriberPage>();
	const [error, setError] = React.useState("");
	const [loading, setLoading] = React.useState(true);
	const [busyId, setBusyId] = React.useState("");
	const [cursor, setCursor] = React.useState<string | undefined>();
	const [campaigns, setCampaigns] = React.useState<Campaign[]>([]);
	const [campaignSubject, setCampaignSubject] = React.useState("");
	const [campaignText, setCampaignText] = React.useState("");
	const [campaignBusy, setCampaignBusy] = React.useState(false);
	const [campaignNotice, setCampaignNotice] = React.useState("");

	const load = React.useCallback(async (nextCursor?: string) => {
		setLoading(true);
		setError("");
		try {
			const query = nextCursor ? "?cursor=" + encodeURIComponent(nextCursor) : "";
			const response = await apiFetch("/_emdash/api/plugins/mrkrn-studio/subscribers" + query);
			const page = await parseApiResponse<SubscriberPage>(response, "Could not load newsletter subscribers");
			setData((current) => nextCursor && current ? { ...page, items: [...current.items, ...page.items] } : page);
			setCursor(page.nextCursor);
			const campaignsResponse = await apiFetch("/_emdash/api/plugins/mrkrn-studio/campaigns");
			const campaignPage = await parseApiResponse<{ items: Campaign[] }>(campaignsResponse, "Could not load newsletter campaigns");
			setCampaigns(campaignPage.items);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not load newsletter subscribers");
		} finally {
			setLoading(false);
		}
	}, []);

	React.useEffect(() => { void load(); }, [load]);

	const remove = async (subscriber: Subscriber) => {
		if (!window.confirm("Delete the subscriber record for " + subscriber.email + "?")) return;
		setBusyId(subscriber.id);
		setError("");
		try {
			const response = await apiFetch("/_emdash/api/plugins/mrkrn-studio/deleteSubscriber", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ id: subscriber.id }),
			});
			await parseApiResponse<{ deleted: boolean }>(response, "Could not delete subscriber");
			setData((current) => current ? {
				...current,
				items: current.items.filter((item) => item.id !== subscriber.id),
				confirmedCount: subscriber.status === "confirmed" ? Math.max(0, current.confirmedCount - 1) : current.confirmedCount,
				pendingCount: subscriber.status === "pending" ? Math.max(0, current.pendingCount - 1) : current.pendingCount,
			} : current);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not delete subscriber");
		} finally {
			setBusyId("");
		}
	};

	const runCampaign = async (campaignId: string) => {
		setCampaignBusy(true);
		setError("");
		setCampaignNotice("Sending campaign in batches of 20 confirmed subscribers…");
		try {
			let completed = false;
			while (!completed) {
				const response = await apiFetch("/_emdash/api/plugins/mrkrn-studio/sendCampaignBatch", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ campaignId }),
				});
				const result = await parseApiResponse<{ campaign: Campaign; completed: boolean }>(response, "Could not send campaign batch");
				completed = result.completed;
				setCampaignNotice(`Sent: ${result.campaign.sentCount}, Failed: ${result.campaign.failedCount}${completed ? " — completed." : " — continuing…"}`);
			}
			await load();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not send campaign batch");
		} finally {
			setCampaignBusy(false);
		}
	};

	const createCampaign = async (event: React.SyntheticEvent<HTMLFormElement>) => {
		event.preventDefault();
		setCampaignBusy(true);
		setError("");
		setCampaignNotice("");
		try {
			const response = await apiFetch("/_emdash/api/plugins/mrkrn-studio/createCampaign", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ subject: campaignSubject, text: campaignText }),
			});
			const result = await parseApiResponse<{ ok: boolean; id?: string; code?: string }>(response, "Could not create campaign");
			if (!result.ok || !result.id) throw new Error(result.code || "Could not create campaign");
			setCampaignSubject("");
			setCampaignText("");
			await runCampaign(result.id);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not create campaign");
			setCampaignBusy(false);
		}
	};

	const exportCsv = () => {
		const rows = data?.items ?? [];
		const escapeCell = (value: string) => `"${value.replace(/"/g, '""')}"`;
		const lines = [["Email", "Status", "Consent date"].join(","), ...rows.map((item) => [escapeCell(item.email), escapeCell(item.status), escapeCell(item.consentAt)].join(","))];
		const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = "mrkrn-newsletter-subscribers.csv";
		link.click();
		URL.revokeObjectURL(url);
	};

	return (
		<section className="space-y-6">
			<header className="space-y-2">
				<h1 className="text-2xl font-semibold">Newsletter Subscribers</h1>
				<p className="text-sm text-kumo-muted">Double-opt-in subscribers are stored encrypted in plugin storage. Confirmed subscribers receive unsubscribe links in campaign emails.</p>
			</header>
			<form className="space-y-3 rounded-lg border p-4" onSubmit={(e) => void createCampaign(e)}>
				<h2 className="font-medium">Send Newsletter Campaign</h2>
				<input className="w-full rounded-md border px-3 py-2 text-sm" type="text" minLength={4} maxLength={120} placeholder="Campaign email subject" value={campaignSubject} onChange={(e) => setCampaignSubject(e.currentTarget.value)} required />
				<textarea className="w-full rounded-md border px-3 py-2 text-sm" rows={4} minLength={20} maxLength={10000} placeholder="Plain-text update sent to confirmed subscribers. An unsubscribe link is added automatically." value={campaignText} onChange={(e) => setCampaignText(e.currentTarget.value)} required />
				<div className="flex flex-wrap gap-2">
					<button type="submit" className="rounded-md bg-kumo-brand px-4 py-2 text-sm font-medium text-white" disabled={campaignBusy}>{campaignBusy ? "Sending…" : "Send to Confirmed Subscribers"}</button>
					{campaignNotice && <span className="self-center text-sm text-kumo-muted">{campaignNotice}</span>}
				</div>
				{campaigns.length > 0 && (
					<div className="space-y-1 text-xs text-kumo-muted">
						{campaigns.slice(0, 5).map((c) => (
							<div key={c.id} className="flex flex-wrap items-center gap-2">
								<span>{c.subject} — {c.status} ({c.sentCount} sent, {c.failedCount} failed)</span>
								{c.status !== "sent" && <button type="button" className="underline" disabled={campaignBusy} onClick={() => void runCampaign(c.id)}>Resume</button>}
							</div>
						))}
					</div>
				)}
			</form>
			<div className="flex flex-wrap gap-4">
				<div className="rounded-lg border p-4"><div className="text-sm text-kumo-muted">Confirmed</div><div className="text-2xl font-semibold">{data?.confirmedCount ?? "—"}</div></div>
				<div className="rounded-lg border p-4"><div className="text-sm text-kumo-muted">Pending confirmation</div><div className="text-2xl font-semibold">{data?.pendingCount ?? "—"}</div></div>
			</div>
			<div className="flex flex-wrap gap-2">
				<button type="button" className="rounded-md border px-3 py-2 text-sm" onClick={() => void load()}>Refresh</button>
				<button type="button" className="rounded-md border px-3 py-2 text-sm" disabled={!data?.items.length} onClick={exportCsv}>Export loaded rows CSV</button>
			</div>
			{error && <p role="alert" className="text-sm text-kumo-danger">{error}</p>}
			{loading && !data ? <p>Loading subscribers…</p> : (
				<div className="overflow-x-auto rounded-lg border">
					<table className="w-full text-sm">
						<thead><tr className="border-b text-left"><th className="p-3">Email</th><th className="p-3">Status</th><th className="p-3">Consent date</th><th className="p-3">Action</th></tr></thead>
						<tbody>
							{data?.items.map((item) => (
								<tr key={item.id} className="border-b last:border-0">
									<td className="p-3">{item.email}</td>
									<td className="p-3">{item.status}</td>
									<td className="p-3">{new Date(item.consentAt).toLocaleString()}</td>
									<td className="p-3"><button type="button" className="rounded-md border px-2 py-1" disabled={busyId === item.id} onClick={() => void remove(item)}>{busyId === item.id ? "Deleting…" : "Delete"}</button></td>
								</tr>
							))}
							{!data?.items.length && <tr><td className="p-4 text-kumo-muted" colSpan={4}>No subscribers found.</td></tr>}
						</tbody>
					</table>
				</div>
			)}
			{cursor && <button type="button" className="rounded-md border px-3 py-2 text-sm" disabled={loading} onClick={() => void load(cursor)}>Load more</button>}
		</section>
	);
}

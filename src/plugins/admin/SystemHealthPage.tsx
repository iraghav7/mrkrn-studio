import * as React from "react";
import type { HealthCheckStatus, SystemHealthReport } from "../../utils/system-health";

function badgeColor(status: HealthCheckStatus | SystemHealthReport["overallStatus"]) {
	if (status === "pass" || status === "healthy") {
		return { bg: "rgba(16, 185, 129, 0.14)", border: "rgba(16, 185, 129, 0.45)", text: "#047857" };
	}
	if (status === "warn" || status === "attention") {
		return { bg: "rgba(245, 158, 11, 0.14)", border: "rgba(245, 158, 11, 0.45)", text: "#b45309" };
	}
	if (status === "fail" || status === "critical") {
		return { bg: "rgba(239, 68, 68, 0.14)", border: "rgba(239, 68, 68, 0.45)", text: "#dc2626" };
	}
	return { bg: "rgba(59, 130, 246, 0.12)", border: "rgba(59, 130, 246, 0.35)", text: "#2563eb" };
}

function formatBytes(bytes: number): string {
	if (!bytes || bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SystemHealthPage() {
	const [report, setReport] = React.useState<SystemHealthReport | null>(null);
	const [loading, setLoading] = React.useState(true);
	const [error, setError] = React.useState("");
	const [copied, setCopied] = React.useState(false);

	const loadHealth = React.useCallback(async () => {
		setLoading(true);
		setError("");
		try {
			const res = await fetch("/api/system-health.json", { credentials: "same-origin" });
			if (!res.ok) throw new Error(`Health check failed (HTTP ${res.status}).`);
			const data = (await res.json()) as SystemHealthReport;
			setReport(data);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not load System Health diagnostics.");
		} finally {
			setLoading(false);
		}
	}, []);

	React.useEffect(() => {
		void loadHealth();
	}, [loadHealth]);

	const copyDiagnostics = async () => {
		if (!report || typeof navigator === "undefined") return;
		try {
			await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		} catch {
			/* ignore clipboard denial */
		}
	};

	const overallStyle = report ? badgeColor(report.overallStatus) : badgeColor("info");

	return (
		<section className="space-y-5">
			<header className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 className="text-xl font-semibold">System Health &amp; Diagnostics</h2>
					<p className="text-xs text-kumo-muted">
						Live Cloudflare D1, R2 Media/Backups, KV Sessions, Collection Triggers, Search Index, SEO &amp; Analytics checks.
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					{report && (
						<button
							type="button"
							onClick={() => void copyDiagnostics()}
							className="rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-black/5"
						>
							{copied ? "Copied Diagnostics ✓" : "Copy Diagnostics JSON"}
						</button>
					)}
					<button
						type="button"
						disabled={loading}
						onClick={() => void loadHealth()}
						className="rounded-lg bg-kumo-brand px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
					>
						{loading ? "Checking…" : "Run Health Check"}
					</button>
				</div>
			</header>

			{error && (
				<div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-600">{error}</div>
			)}

			{loading && !report ? (
				<div className="rounded-xl border p-6 text-sm text-kumo-muted">Running live D1, R2, KV, schema &amp; SEO probes…</div>
			) : report ? (
				<div className="space-y-5">
					<div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4">
						<div className="flex items-center gap-3">
							<span
								className="inline-flex h-12 w-12 items-center justify-center rounded-full border text-base font-bold"
								style={{ backgroundColor: overallStyle.bg, borderColor: overallStyle.border, color: overallStyle.text }}
							>
								{report.score}%
							</span>
							<div>
								<div className="flex items-center gap-2">
									<span className="text-base font-semibold">
										{report.overallStatus === "healthy"
											? "All Systems Operational"
											: report.overallStatus === "attention"
												? "Operational · Attention Recommended"
												: "Action Required"}
									</span>
									<span
										className="rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase"
										style={{ backgroundColor: overallStyle.bg, borderColor: overallStyle.border, color: overallStyle.text }}
									>
										{report.overallStatus}
									</span>
								</div>
								<div className="text-xs text-kumo-muted">
									EmDash v{report.environment.emdashVersion} · Checked {new Date(report.checkedAt).toLocaleString()}
								</div>
							</div>
						</div>
						<div className="grid grid-cols-3 gap-3 text-center text-xs sm:grid-cols-6">
							<div><div className="font-semibold">{report.counts.posts}</div><div className="text-kumo-muted">Posts</div></div>
							<div><div className="font-semibold">{report.counts.pages}</div><div className="text-kumo-muted">Pages</div></div>
							<div><div className="font-semibold">{report.counts.categories + report.counts.tags}</div><div className="text-kumo-muted">Terms</div></div>
							<div><div className="font-semibold">{report.counts.media}</div><div className="text-kumo-muted">Media</div></div>
							<div><div className="font-semibold">{report.counts.visualStories}</div><div className="text-kumo-muted">Stories</div></div>
							<div><div className="font-semibold">{report.counts.storedBackups}</div><div className="text-kumo-muted">Backups</div></div>
						</div>
					</div>

					<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
						{[
							{
								title: "D1 Database",
								ok: report.bindings.d1.connected,
								meta: report.bindings.d1.latencyMs !== null ? `${report.bindings.d1.latencyMs} ms` : "Offline",
								sub: `${report.counts.collections} collections · ${report.counts.fields} fields`,
							},
							{
								title: "R2 Media & Backups",
								ok: report.bindings.r2.connected,
								meta: report.bindings.r2.latencyMs !== null ? `${report.bindings.r2.latencyMs} ms` : "Offline",
								sub: `${report.counts.storedBackups} archives · ${formatBytes(report.counts.storedBackupsBytes)}`,
							},
							{
								title: "KV Session Store",
								ok: report.bindings.kv.connected,
								meta: report.bindings.kv.latencyMs !== null ? `${report.bindings.kv.latencyMs} ms` : "Unbound",
								sub: `${report.counts.redirects} active redirects`,
							},
							{
								title: "Edge Runtime",
								ok: report.bindings.images && report.bindings.durableObjects,
								meta: report.bindings.images ? "Images ON" : "Images Off",
								sub: `${report.counts.menus} menus · ${report.counts.authors} authors`,
							},
						].map((card) => (
							<div key={card.title} className="space-y-1 rounded-xl border p-3.5 text-xs">
								<div className="flex items-center justify-between">
									<span className="font-semibold">{card.title}</span>
									<span
										className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
										style={
											card.ok
												? { backgroundColor: "rgba(16, 185, 129, 0.14)", color: "#047857" }
												: { backgroundColor: "rgba(245, 158, 11, 0.14)", color: "#b45309" }
										}
									>
										{card.meta}
									</span>
								</div>
								<div className="text-kumo-muted">{card.sub}</div>
							</div>
						))}
					</div>

					<div className="space-y-2.5 rounded-xl border p-4">
						<h3 className="text-base font-semibold">Detailed Health Checks ({report.checks.length})</h3>
						<div className="divide-y">
							{report.checks.map((item) => {
								const cStyle = badgeColor(item.status);
								return (
									<div key={item.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5 text-xs">
										<div className="space-y-0.5">
											<div className="flex items-center gap-2">
												<span
													className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase"
													style={{ backgroundColor: cStyle.bg, color: cStyle.text }}
												>
													{item.status}
												</span>
												<span className="font-semibold">{item.label}</span>
												<span className="text-[11px] uppercase text-kumo-muted">· {item.category}</span>
											</div>
											<div className="text-kumo-muted">{item.summary}</div>
											{item.detail && <div className="text-[11px] text-kumo-muted">{item.detail}</div>}
										</div>
										{item.metric && <span className="rounded border px-2 py-0.5 font-mono text-[11px]">{item.metric}</span>}
									</div>
								);
							})}
						</div>
					</div>
				</div>
			) : null}
		</section>
	);
}

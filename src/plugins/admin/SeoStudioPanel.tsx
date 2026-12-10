import * as React from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import {
	analyzeContentSeo,
	buildInternalLinkingReport,
	normalizePostSeoOverride,
	resolveSeoTemplate,
	type PostSeoOverride,
	type SeoTrafficRating,
} from "../../utils/seo-studio";

export type SeoStudioMode = "analyzer" | "linking" | "redirects";

interface AuditPostItem {
	id: string;
	slug: string;
	title: string;
	excerpt: string;
	contentText: string;
	headings: string[];
	internalLinksCount: number;
	outboundLinksCount: number;
	imagesCount: number;
	tags: string[];
	categories: string[];
	linksOut: string[];
	meta: PostSeoOverride | null;
}

interface RedirectRule {
	id: string;
	source: string;
	destination: string;
	type: 301 | 302 | 307 | 308 | 410 | 451;
	enabled: boolean;
	hits: number;
	lastHitAt?: string | null;
	groupName?: string | null;
}

interface Redirect404Item {
	id: string;
	path: string;
	referrer?: string | null;
	userAgent?: string | null;
	createdAt?: string | null;
}

interface SeoStudioPanelProps {
	mode: SeoStudioMode;
	siteTitle: string;
	siteTagline: string;
	siteUrl: string;
	titleSeparator: string;
	postTitleTemplate: string;
	accentColor: string;
	lightSurface: string;
	lightText: string;
	lightMutedText: string;
	lightBorder: string;
	requestedSlug?: string;
	onOpenOptimizerForSlug?: (slug: string) => void;
}

const RATING_STYLES: Record<SeoTrafficRating, { bg: string; fg: string; label: string }> = {
	good: { bg: "#15803d22", fg: "#15803d", label: "Good" },
	ok: { bg: "#d9770622", fg: "#b45309", label: "Needs improvement" },
	bad: { bg: "#dc262622", fg: "#b91c1c", label: "Problem" },
};

const EMPTY_OVERRIDE: PostSeoOverride = {
	focusKeyphrase: "",
	synonyms: "",
	seoTitle: "",
	metaDescription: "",
	canonicalUrl: "",
	cornerstone: false,
	noindex: false,
	ogTitle: "",
	ogDescription: "",
};

const REDIRECT_STATUS_TYPES: Array<{ code: RedirectRule["type"]; label: string }> = [
	{ code: 301, label: "301 Moved Permanently" },
	{ code: 302, label: "302 Found (Temporary)" },
	{ code: 307, label: "307 Temporary Redirect" },
	{ code: 308, label: "308 Permanent Redirect" },
	{ code: 410, label: "410 Content Deleted" },
	{ code: 451, label: "451 Unavailable For Legal Reasons" },
];

export function SeoStudioPanel({
	mode,
	siteTitle,
	siteTagline,
	siteUrl,
	titleSeparator,
	postTitleTemplate,
	accentColor,
	lightSurface,
	lightText,
	lightMutedText,
	lightBorder,
	requestedSlug,
	onOpenOptimizerForSlug,
}: SeoStudioPanelProps) {
	const [posts, setPosts] = React.useState<AuditPostItem[]>([]);
	const [corpusLoading, setCorpusLoading] = React.useState(false);
	const [corpusError, setCorpusError] = React.useState("");
	const [selectedSlug, setSelectedSlug] = React.useState("");
	const [metaForm, setMetaForm] = React.useState<PostSeoOverride>(EMPTY_OVERRIDE);
	const [savingMeta, setSavingMeta] = React.useState(false);
	const [suggestingAi, setSuggestingAi] = React.useState(false);
	const [aiMetaSnapshot, setAiMetaSnapshot] = React.useState<PostSeoOverride | null>(null);
	const [metaNotice, setMetaNotice] = React.useState("");
	const [serpDevice, setSerpDevice] = React.useState<"mobile" | "desktop">("desktop");
	const [copiedSlug, setCopiedSlug] = React.useState("");

	const [redirects, setRedirects] = React.useState<RedirectRule[]>([]);
	const [loopRedirectIds, setLoopRedirectIds] = React.useState<string[]>([]);
	const [notFoundLogs, setNotFoundLogs] = React.useState<Redirect404Item[]>([]);
	const [redirectsLoading, setRedirectsLoading] = React.useState(false);
	const [creatingRedirect, setCreatingRedirect] = React.useState(false);
	const [busyRedirectId, setBusyRedirectId] = React.useState("");
	const [clearing404s, setClearing404s] = React.useState(false);
	const [redirectError, setRedirectError] = React.useState("");
	const [redirectNotice, setRedirectNotice] = React.useState("");
	const [newSource, setNewSource] = React.useState("");
	const [newDestination, setNewDestination] = React.useState("");
	const [newType, setNewType] = React.useState<RedirectRule["type"]>(301);

	const loadAuditCorpus = React.useCallback(async (announceReload = false) => {
		setCorpusLoading(true);
		setCorpusError("");
		try {
			const res = await fetch("/api/seo-audit.json", { credentials: "same-origin" });
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const json = (await res.json()) as { success?: boolean; data?: { posts?: AuditPostItem[] } };
			const list = Array.isArray(json?.data?.posts) ? json.data.posts : [];
			setPosts(list);
			setSelectedSlug((prev) => {
				if (prev && list.some((p) => p.slug === prev)) return prev;
				return list[0]?.slug || "";
			});
			if (announceReload) {
				setMetaNotice(`Reloaded ${list.length} published article${list.length === 1 ? "" : "s"}.`);
			}
		} catch (err) {
			setCorpusError(err instanceof Error ? err.message : "Could not load published posts for SEO audit.");
		} finally {
			setCorpusLoading(false);
		}
	}, []);

	const loadRedirectsAnd404s = React.useCallback(async () => {
		setRedirectsLoading(true);
		setRedirectError("");
		try {
			const [rulesRes, logsRes] = await Promise.all([
				apiFetch("/_emdash/api/redirects?limit=100"),
				apiFetch("/_emdash/api/redirects/404s?limit=50"),
			]);
			const rulesJson = await parseApiResponse<{
				items?: RedirectRule[];
				loopRedirectIds?: string[];
				data?: { items?: RedirectRule[]; loopRedirectIds?: string[] };
			}>(rulesRes, "Could not load redirects");
			const logsJson = await parseApiResponse<{
				items?: Redirect404Item[];
				data?: { items?: Redirect404Item[] };
			}>(logsRes, "Could not load 404 monitor log");
			const rulesPayload = rulesJson.data ?? rulesJson;
			const logsPayload = logsJson.data ?? logsJson;
			setRedirects(Array.isArray(rulesPayload.items) ? rulesPayload.items : []);
			setLoopRedirectIds(Array.isArray(rulesPayload.loopRedirectIds) ? rulesPayload.loopRedirectIds : []);
			setNotFoundLogs(Array.isArray(logsPayload.items) ? logsPayload.items : []);
		} catch (err) {
			setRedirectError(err instanceof Error ? err.message : "Could not load Redirect Manager & 404 log.");
		} finally {
			setRedirectsLoading(false);
		}
	}, []);

	React.useEffect(() => {
		if (requestedSlug) setSelectedSlug(requestedSlug);
	}, [requestedSlug]);

	React.useEffect(() => {
		if (mode === "analyzer" || mode === "linking") {
			void loadAuditCorpus();
		} else if (mode === "redirects") {
			void loadRedirectsAnd404s();
		}
	}, [mode, loadAuditCorpus, loadRedirectsAnd404s]);

	const activePost = React.useMemo(
		() => posts.find((p) => p.slug === selectedSlug) ?? posts[0] ?? null,
		[posts, selectedSlug],
	);

	const activePostSlug = activePost?.slug ?? "";
	React.useEffect(() => {
		if (!activePostSlug) return;
		const match = posts.find((p) => p.slug === activePostSlug);
		if (!match) return;
		setMetaForm(normalizePostSeoOverride(match.meta));
		setAiMetaSnapshot(null);
		setMetaNotice("");
	}, [activePostSlug]);

	const analysis = React.useMemo(() => {
		if (!activePost) return null;
		const resolvedTitle =
			metaForm.seoTitle.trim() ||
			resolveSeoTemplate(postTitleTemplate || "%%title%% %%sep%% %%sitename%%", {
				title: activePost.title,
				sitename: siteTitle || "MRKRN",
				tagline: siteTagline || "",
				sep: titleSeparator || "|",
				category: activePost.categories[0] || "",
			});
		const resolvedDesc = metaForm.metaDescription.trim() || activePost.excerpt || "";
		return {
			resolvedTitle,
			resolvedDesc,
			report: analyzeContentSeo({
				title: activePost.title,
				seoTitle: resolvedTitle,
				slug: activePost.slug,
				metaDescription: resolvedDesc,
				contentText: activePost.contentText,
				headings: activePost.headings,
				internalLinksCount: activePost.internalLinksCount,
				outboundLinksCount: activePost.outboundLinksCount,
				imagesCount: activePost.imagesCount,
				focusKeyphrase: metaForm.focusKeyphrase,
				synonyms: metaForm.synonyms,
				isCornerstone: metaForm.cornerstone,
			}),
		};
	}, [activePost, metaForm, postTitleTemplate, siteTitle, siteTagline, titleSeparator]);

	const linkingReport = React.useMemo(() => {
		if (!activePost) return { suggestions: [], orphanedSlugs: [] };
		const corpus = posts.map((p) => ({
			slug: p.slug,
			title: p.title,
			tags: p.tags,
			categories: p.categories,
			keyphrase: p.meta?.focusKeyphrase || "",
			cornerstone: p.meta?.cornerstone === true,
			linksOut: p.linksOut,
		}));
		return buildInternalLinkingReport(corpus, activePost.slug);
	}, [posts, activePost]);

	const savePostOverride = async () => {
		if (!activePost) return;
		setSavingMeta(true);
		setMetaNotice("");
		setCorpusError("");
		try {
			const res = await apiFetch("/_emdash/api/plugins/mrkrn-studio/savePostSeoMeta", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ slug: activePost.slug, meta: metaForm }),
			});
			const parsed = await parseApiResponse<{ ok?: boolean; code?: string; meta?: PostSeoOverride }>(
				res,
				"Could not save post SEO settings",
			);
			if (parsed.ok === false) {
				throw new Error(parsed.code || "Could not save post SEO settings");
			}
			const saved = parsed.meta ?? normalizePostSeoOverride(metaForm);
			setPosts((prev) => prev.map((p) => (p.slug === activePost.slug ? { ...p, meta: saved } : p)));
			setMetaForm(saved);
			setAiMetaSnapshot(null);
			setMetaNotice(`Saved SEO metadata for "/${activePost.slug}". Live on post head & sitemap.xml.`);
		} catch (err) {
			setCorpusError(err instanceof Error ? err.message : "Could not save post SEO metadata.");
		} finally {
			setSavingMeta(false);
		}
	};

	const suggestSeoWithAi = async () => {
		if (!activePost) return;
		setSuggestingAi(true);
		setCorpusError("");
		setMetaNotice("");
		try {
			const res = await apiFetch("/_emdash/api/plugins/mrkrn-studio/generateAiSeoSuggestions", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					title: activePost.title,
					excerpt: activePost.excerpt,
					contentText: activePost.contentText,
					headings: activePost.headings,
					categories: activePost.categories,
					tags: activePost.tags,
				}),
			});
			const parsed = await parseApiResponse<{
				ok?: boolean;
				code?: string;
				source?: "ai" | "heuristic";
				provider?: string;
				model?: string;
				fallbackReason?: string;
				quotaExceeded?: boolean;
				seoTitle?: string;
				metaDescription?: string;
				focusKeyphrase?: string;
				synonyms?: string;
			}>(res, "Could not generate AI SEO suggestions");
			if (!parsed.ok) throw new Error(parsed.code || "AI SEO generation failed");
			setAiMetaSnapshot({ ...metaForm });
			setMetaForm((prev) => ({
				...prev,
				seoTitle: parsed.seoTitle || prev.seoTitle,
				metaDescription: parsed.metaDescription || prev.metaDescription,
				focusKeyphrase: parsed.focusKeyphrase || prev.focusKeyphrase,
				synonyms: parsed.synonyms || prev.synonyms,
			}));
			const via =
				parsed.source === "ai" && parsed.provider
					? `AI (${parsed.provider}${parsed.model ? ` · ${parsed.model}` : ""})`
					: parsed.quotaExceeded
						? "Smart On-Device Analyzer (AI hourly quota reached)"
						: "Smart On-Device Analyzer";
			setMetaNotice(`Generated draft SEO suggestions via ${via}. Review fields & SERP preview, then click "Save Post SEO" to publish.`);
		} catch (err) {
			setCorpusError(err instanceof Error ? err.message : "Could not generate SEO suggestions.");
		} finally {
			setSuggestingAi(false);
		}
	};

	const copyInternalLinkHtml = async (slug: string, title: string, href?: string) => {
		const targetHref = href || `/${slug}`;
		const html = `<a href="${targetHref}">${title}</a>`;
		try {
			await navigator.clipboard.writeText(html);
			setCopiedSlug(slug);
			setTimeout(() => setCopiedSlug((curr) => (curr === slug ? "" : curr)), 2000);
		} catch {
			/* ignore clipboard denial */
		}
	};

	const handleCreateRedirect = async (e: React.SyntheticEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (creatingRedirect) return;
		setRedirectError("");
		setRedirectNotice("");
		const src = newSource.trim();
		const dest = newType === 410 || newType === 451 ? "" : newDestination.trim();
		if (!src.startsWith("/")) {
			setRedirectError("Source path must start with '/'.");
			return;
		}
		if (newType !== 410 && newType !== 451 && !dest) {
			setRedirectError("Destination URL or path is required for 301/302/307/308 redirects.");
			return;
		}
		setCreatingRedirect(true);
		try {
			const res = await apiFetch("/_emdash/api/redirects", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ source: src, destination: dest, type: newType, enabled: true }),
			});
			await parseApiResponse(res, "Could not create redirect rule");
			setNewSource("");
			setNewDestination("");
			setRedirectNotice(`Created ${newType} rule for ${src}.`);
			await loadRedirectsAnd404s();
		} catch (err) {
			setRedirectError(err instanceof Error ? err.message : "Could not create redirect.");
		} finally {
			setCreatingRedirect(false);
		}
	};

	const toggleRedirectRule = async (rule: RedirectRule) => {
		if (busyRedirectId) return;
		setBusyRedirectId(rule.id);
		setRedirectError("");
		try {
			const res = await apiFetch(`/_emdash/api/redirects/${encodeURIComponent(rule.id)}`, {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ enabled: !rule.enabled }),
			});
			await parseApiResponse(res, "Could not update redirect");
			await loadRedirectsAnd404s();
		} catch (err) {
			setRedirectError(err instanceof Error ? err.message : "Could not toggle redirect.");
		} finally {
			setBusyRedirectId("");
		}
	};

	const deleteRedirectRule = async (id: string) => {
		if (busyRedirectId) return;
		setBusyRedirectId(id);
		setRedirectError("");
		try {
			const res = await apiFetch(`/_emdash/api/redirects/${encodeURIComponent(id)}`, { method: "DELETE" });
			await parseApiResponse(res, "Could not delete redirect");
			setRedirectNotice("Redirect rule removed.");
			await loadRedirectsAnd404s();
		} catch (err) {
			setRedirectError(err instanceof Error ? err.message : "Could not delete redirect.");
		} finally {
			setBusyRedirectId("");
		}
	};

	const clear404Log = async () => {
		if (clearing404s) return;
		setClearing404s(true);
		setRedirectError("");
		try {
			const res = await apiFetch("/_emdash/api/redirects/404s", { method: "DELETE" });
			await parseApiResponse(res, "Could not clear 404 monitor log");
			setNotFoundLogs([]);
			setRedirectNotice("Cleared recorded 404 paths.");
		} catch (err) {
			setRedirectError(err instanceof Error ? err.message : "Could not clear 404 log.");
		} finally {
			setClearing404s(false);
		}
	};

	const loopSet = React.useMemo(() => new Set(loopRedirectIds), [loopRedirectIds]);

	if (mode === "redirects") {
		return (
			<div className="space-y-5">
				<div className="space-y-4 rounded-xl border p-4">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div>
							<h2 className="text-lg font-semibold">Redirect Manager &amp; 404 Monitor</h2>
							<p className="text-xs text-kumo-muted">
								Manage HTTP 301/302/307/308 redirects, 410 removed URLs, redirect-loop warnings, and live 404 path logs.
							</p>
						</div>
						<button type="button" className="rounded-md border px-3 py-1.5 text-xs font-medium" onClick={() => void loadRedirectsAnd404s()} disabled={redirectsLoading}>
							{redirectsLoading ? "Refreshing…" : "Refresh Rules & 404s"}
						</button>
					</div>

					{redirectError && <div className="rounded-md border px-3 py-2 text-xs font-medium text-red-700">{redirectError}</div>}
					{redirectNotice && <div className="rounded-md border px-3 py-2 text-xs font-medium text-emerald-700">{redirectNotice}</div>}

					<form onSubmit={(e) => void handleCreateRedirect(e)} className="grid gap-3 rounded-lg border p-3 md:grid-cols-4">
						<label className="grid gap-1 text-xs">
							<span className="font-medium">Type</span>
							<select className="rounded-md border px-2.5 py-2 text-sm" value={newType} onChange={(e) => setNewType(Number(e.currentTarget.value) as RedirectRule["type"])}>
								{REDIRECT_STATUS_TYPES.map((opt) => (
									<option key={opt.code} value={opt.code}>{opt.label}</option>
								))}
							</select>
						</label>
						<label className="grid gap-1 text-xs">
							<span className="font-medium">Old URL Path</span>
							<input className="rounded-md border px-2.5 py-2 font-mono text-xs" type="text" placeholder="/old-article-slug" value={newSource} onChange={(e) => setNewSource(e.currentTarget.value)} />
						</label>
						<label className="grid gap-1 text-xs">
							<span className="font-medium">Target URL / Path {newType === 410 || newType === 451 ? "(unused for 410/451)" : ""}</span>
							<input
								className="rounded-md border px-2.5 py-2 font-mono text-xs"
								type="text"
								disabled={newType === 410 || newType === 451}
								placeholder="/new-article-slug"
								value={newType === 410 || newType === 451 ? "" : newDestination}
								onChange={(e) => setNewDestination(e.currentTarget.value)}
							/>
						</label>
						<div className="flex items-end">
							<button type="submit" disabled={creatingRedirect} className="w-full rounded-md px-3 py-2 text-sm font-semibold text-white" style={{ background: accentColor }}>
								{creatingRedirect ? "Adding…" : "Add Redirect Rule"}
							</button>
						</div>
					</form>

					<div className="space-y-2">
						<h3 className="text-sm font-semibold">Active Redirect Rules ({redirects.length})</h3>
						{redirects.length === 0 ? (
							<p className="text-xs text-kumo-muted">No redirect rules created yet.</p>
						) : (
							<div className="overflow-x-auto rounded-lg border">
								<table className="w-full text-left text-xs">
									<thead>
										<tr className="border-b">
											<th className="px-3 py-2">Code</th>
											<th className="px-3 py-2">Source</th>
											<th className="px-3 py-2">Target</th>
											<th className="px-3 py-2">Hits</th>
											<th className="px-3 py-2">Status</th>
											<th className="px-3 py-2 text-right">Actions</th>
										</tr>
									</thead>
									<tbody>
										{redirects.map((rule) => (
											<tr key={rule.id} className="border-b last:border-b-0">
												<td className="px-3 py-2 font-mono font-semibold">
													{rule.type}
													{loopSet.has(rule.id) && (
														<span className="ml-1.5 rounded bg-red-600/15 px-1.5 py-0.5 text-[10px] text-red-700">Loop risk</span>
													)}
												</td>
												<td className="px-3 py-2 font-mono">{rule.source}</td>
												<td className="px-3 py-2 font-mono">{rule.destination || "—"}</td>
												<td className="px-3 py-2">{rule.hits ?? 0}</td>
												<td className="px-3 py-2">
													<button type="button" disabled={busyRedirectId === rule.id} className="rounded border px-2 py-0.5" onClick={() => void toggleRedirectRule(rule)}>
														{rule.enabled ? "Enabled" : "Disabled"}
													</button>
												</td>
												<td className="px-3 py-2 text-right">
													<button type="button" disabled={busyRedirectId === rule.id} className="rounded border px-2 py-0.5 text-red-700" onClick={() => void deleteRedirectRule(rule.id)}>
														{busyRedirectId === rule.id ? "Removing…" : "Delete"}
													</button>
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						)}
					</div>
				</div>

				<div className="space-y-3 rounded-xl border p-4">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div>
							<h3 className="text-base font-semibold">404 Broken URL Monitor ({notFoundLogs.length})</h3>
							<p className="text-xs text-kumo-muted">Recent missing paths hit by visitors or crawlers. Turn any 404 into a 301 redirect in one click.</p>
						</div>
						{notFoundLogs.length > 0 && (
							<button type="button" disabled={clearing404s} className="rounded-md border px-3 py-1.5 text-xs" onClick={() => void clear404Log()}>
								{clearing404s ? "Clearing…" : "Clear 404 Log"}
							</button>
						)}
					</div>
					{notFoundLogs.length === 0 ? (
						<p className="text-xs text-kumo-muted">No 404 hits recorded yet.</p>
					) : (
						<div className="overflow-x-auto rounded-lg border">
							<table className="w-full text-left text-xs">
								<thead>
									<tr className="border-b">
										<th className="px-3 py-2">404 Path</th>
										<th className="px-3 py-2">Referrer</th>
										<th className="px-3 py-2">Recorded</th>
										<th className="px-3 py-2 text-right">Quick Fix</th>
									</tr>
								</thead>
								<tbody>
									{notFoundLogs.map((item) => (
										<tr key={item.id} className="border-b last:border-b-0">
											<td className="px-3 py-2 font-mono">{item.path}</td>
											<td className="px-3 py-2 truncate max-w-[220px]">{item.referrer || "Direct / Crawler"}</td>
											<td className="px-3 py-2">{item.createdAt ? new Date(item.createdAt).toLocaleString() : "—"}</td>
											<td className="px-3 py-2 text-right">
												<button
													type="button"
													className="rounded border px-2 py-0.5 font-medium"
													style={{ borderColor: accentColor, color: accentColor }}
													onClick={() => {
														setNewType(301);
														setNewSource(item.path);
														setRedirectNotice(`Pre-filled 301 redirect for ${item.path} above — enter target URL and click Add Redirect Rule.`);
													}}
												>
													Create 301
												</button>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</div>
			</div>
		);
	}

	if (mode === "linking") {
		return (
			<div className="space-y-5">
				<div className="space-y-4 rounded-xl border p-4">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div>
							<h2 className="text-lg font-semibold">Internal Linking Advisor &amp; Orphan Content Monitor</h2>
							<p className="text-xs text-kumo-muted">
								Prioritizes Cornerstone articles, shared categories/tags, and Focus Keyphrases to strengthen topic clusters and fix zero-inbound orphan pages.
							</p>
						</div>
						<button type="button" className="rounded-md border px-3 py-1.5 text-xs font-medium" onClick={() => void loadAuditCorpus(true)} disabled={corpusLoading}>
							{corpusLoading ? "Scanning…" : "Rescan Corpus"}
						</button>
					</div>

					{corpusError && <div className="rounded-md border px-3 py-2 text-xs text-red-700">{corpusError}</div>}
					{metaNotice && <div className="rounded-md border px-3 py-2 text-xs font-medium text-emerald-700">{metaNotice}</div>}

					<label className="grid gap-1 text-sm">
						<span className="font-medium">Inspect Internal Link Suggestions For Article</span>
						<select className="w-full rounded-md border px-3 py-2" value={activePost?.slug || ""} onChange={(e) => setSelectedSlug(e.currentTarget.value)}>
							{posts.map((p) => (
								<option key={p.slug} value={p.slug}>
									{p.meta?.cornerstone ? "★ [Cornerstone] " : ""}
									{p.title} (/{p.slug})
								</option>
							))}
						</select>
					</label>

					{activePost && (
						<div className="grid gap-4 lg:grid-cols-2">
							<div className="space-y-2.5 rounded-lg border p-3.5">
								<h3 className="text-sm font-semibold">Recommended Links to Add Inside This Post</h3>
								{linkingReport.suggestions.length === 0 ? (
									<p className="text-xs text-kumo-muted">All relevant published articles are already linked or no topic overlap matched yet.</p>
								) : (
									<ul className="space-y-2">
										{linkingReport.suggestions.map((sug) => (
											<li key={sug.slug} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2.5 text-xs">
												<div className="min-w-0 flex-1 space-y-0.5">
													<div className="font-medium">
														{sug.cornerstone && <span className="mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold text-white" style={{ background: accentColor }}>Cornerstone ★</span>}
														{sug.title}
													</div>
													<div className="text-kumo-muted">
														<code>{sug.href}</code> · {sug.reason || "Related topic"}
													</div>
												</div>
												<button
													type="button"
													className="rounded border px-2.5 py-1 font-medium"
													onClick={() => void copyInternalLinkHtml(sug.slug, sug.title, sug.href)}
												>
													{copiedSlug === sug.slug ? "Copied!" : "Copy HTML Link"}
												</button>
											</li>
										))}
									</ul>
								)}
							</div>

							<div className="space-y-2.5 rounded-lg border p-3.5">
								<h3 className="text-sm font-semibold">
									Orphaned Content (0 Inbound Links: {linkingReport.orphanedSlugs.length})
								</h3>
								<p className="text-xs text-kumo-muted">Pages with zero inbound internal links from other articles struggle to rank. Link to them from Cornerstone guides.</p>
								{linkingReport.orphanedSlugs.length === 0 ? (
									<div className="rounded-md border px-3 py-2 text-xs text-emerald-700">Great! Every published article has at least one inbound internal link.</div>
								) : (
									<ul className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
										{linkingReport.orphanedSlugs.map((orphanSlug) => {
											const orphan = posts.find((p) => p.slug === orphanSlug);
											if (!orphan) return null;
											return (
												<li key={orphan.slug} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2.5 text-xs">
													<div className="min-w-0 flex-1">
														<div className="font-medium">{orphan.title}</div>
														<code className="text-kumo-muted">/{orphan.slug}</code>
													</div>
													<div className="flex gap-1.5">
														<button type="button" className="rounded border px-2 py-1" onClick={() => void copyInternalLinkHtml(orphan.slug, orphan.title)}>
															{copiedSlug === orphan.slug ? "Copied!" : "Copy Link"}
														</button>
														{onOpenOptimizerForSlug && (
															<button
																type="button"
																className="rounded border px-2 py-1 font-medium"
																style={{ borderColor: accentColor, color: accentColor }}
																onClick={() => {
																	setSelectedSlug(orphan.slug);
																	onOpenOptimizerForSlug(orphan.slug);
																}}
															>
																Optimize
															</button>
														)}
													</div>
												</li>
											);
										})}
									</ul>
								)}
							</div>
						</div>
					)}
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-5">
			<div className="space-y-4 rounded-xl border p-4">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div>
						<h2 className="text-lg font-semibold">Content SEO Optimizer — Keyphrases, Cornerstone &amp; Readability</h2>
						<p className="text-xs text-kumo-muted">
							Configure Focus Keyphrases, synonyms, Cornerstone Content status (≥900 words + XML sitemap priority 1.0), per-post title/meta/social overrides, and canonical URLs.
						</p>
					</div>
					<button type="button" className="rounded-md border px-3 py-1.5 text-xs font-medium" onClick={() => void loadAuditCorpus(true)} disabled={corpusLoading}>
						{corpusLoading ? "Loading…" : "Reload Posts"}
					</button>
				</div>

				{corpusError && <div className="rounded-md border px-3 py-2 text-xs text-red-700">{corpusError}</div>}
				{metaNotice && <div className="rounded-md border px-3 py-2 text-xs font-medium text-emerald-700">{metaNotice}</div>}

				{posts.length === 0 ? (
					<p className="text-xs text-kumo-muted">No published posts found to analyze yet.</p>
				) : (
					<>
						<label className="grid gap-1 text-sm">
							<span className="font-medium">Select Published Article</span>
							<select className="w-full rounded-md border px-3 py-2" value={activePost?.slug || ""} onChange={(e) => setSelectedSlug(e.currentTarget.value)}>
								{posts.map((p) => (
									<option key={p.slug} value={p.slug}>
										{p.meta?.cornerstone ? "★ " : ""}
										{p.title} {p.meta?.focusKeyphrase ? `— [${p.meta.focusKeyphrase}]` : ""}
										{p.meta?.noindex ? " (noindex)" : ""}
									</option>
								))}
							</select>
						</label>

						{activePost && analysis && (
							<div className="grid gap-4 lg:grid-cols-2">
								<div className="space-y-3">
									<div className="grid gap-3 md:grid-cols-2">
										<label className="grid gap-1 text-sm">
											<span className="font-medium">Focus Keyphrase</span>
											<input
												className="w-full rounded-md border px-3 py-2 text-sm"
												type="text"
												maxLength={80}
												placeholder="e.g. deterministic inference"
												value={metaForm.focusKeyphrase}
												onChange={(e) => {
													const focusKeyphrase = e.currentTarget.value;
													setMetaForm((prev) => ({ ...prev, focusKeyphrase }));
												}}
											/>
										</label>
										<label className="grid gap-1 text-sm">
											<span className="font-medium">Keyphrase Synonyms (comma-separated)</span>
											<input
												className="w-full rounded-md border px-3 py-2 text-sm"
												type="text"
												maxLength={240}
												placeholder="e.g. predictable latency, tail latency"
												value={metaForm.synonyms}
												onChange={(e) => {
													const synonyms = e.currentTarget.value;
													setMetaForm((prev) => ({ ...prev, synonyms }));
												}}
											/>
										</label>
									</div>

									<div className="grid gap-2.5 sm:grid-cols-2">
										<label className="flex items-start gap-2 rounded-lg border px-3 py-2 text-xs">
											<input
												type="checkbox"
												className="mt-0.5"
												checked={metaForm.cornerstone}
												onChange={(e) => {
													const cornerstone = e.currentTarget.checked;
													setMetaForm((prev) => ({ ...prev, cornerstone }));
												}}
											/>
											<span>
												<strong className="block font-semibold">Cornerstone Content ★</strong>
												<span className="text-kumo-muted">Flagship pillar article (900+ words check, sitemap priority 1.0, top internal link target).</span>
											</span>
										</label>
										<label className="flex items-start gap-2 rounded-lg border px-3 py-2 text-xs">
											<input
												type="checkbox"
												className="mt-0.5"
												checked={metaForm.noindex}
												onChange={(e) => {
													const noindex = e.currentTarget.checked;
													setMetaForm((prev) => ({ ...prev, noindex }));
												}}
											/>
											<span>
												<strong className="block font-semibold">Exclude from Search (noindex)</strong>
												<span className="text-kumo-muted">Adds noindex meta robots and omits post from sitemap.xml.</span>
											</span>
										</label>
									</div>

									<label className="grid gap-1 text-sm">
										<span className="flex items-center justify-between font-medium">
											<span>Custom SEO Title Override (blank = use Post Title Template)</span>
											<code className="text-xs">{analysis.resolvedTitle.length}/60</code>
										</span>
										<input
											className="w-full rounded-md border px-3 py-2 text-sm"
											type="text"
											maxLength={120}
											placeholder={analysis.resolvedTitle}
											value={metaForm.seoTitle}
											onChange={(e) => {
												const seoTitle = e.currentTarget.value;
												setMetaForm((prev) => ({ ...prev, seoTitle }));
											}}
										/>
									</label>

									<label className="grid gap-1 text-sm">
										<span className="flex items-center justify-between font-medium">
											<span>Custom Meta Description Override</span>
											<code className="text-xs">{analysis.resolvedDesc.length}/160</code>
										</span>
										<textarea
											className="w-full rounded-md border px-3 py-2 text-sm"
											rows={2}
											maxLength={240}
											placeholder={activePost.excerpt || "Write a compelling search snippet between 120 and 160 characters..."}
											value={metaForm.metaDescription}
											onChange={(e) => {
												const metaDescription = e.currentTarget.value;
												setMetaForm((prev) => ({ ...prev, metaDescription }));
											}}
										/>
									</label>

									<div className="grid gap-3 md:grid-cols-2">
										<label className="grid gap-1 text-sm">
											<span className="font-medium">Canonical URL Override</span>
											<input
												className="w-full rounded-md border px-3 py-2 font-mono text-xs"
												type="text"
												maxLength={240}
												placeholder={`/${activePost.slug}`}
												value={metaForm.canonicalUrl}
												onChange={(e) => {
													const canonicalUrl = e.currentTarget.value;
													setMetaForm((prev) => ({ ...prev, canonicalUrl }));
												}}
											/>
										</label>
										<label className="grid gap-1 text-sm">
											<span className="font-medium">Social Share Title Override</span>
											<input
												className="w-full rounded-md border px-3 py-2 text-sm"
												type="text"
												maxLength={120}
												placeholder="Optional social headline"
												value={metaForm.ogTitle}
												onChange={(e) => {
													const ogTitle = e.currentTarget.value;
													setMetaForm((prev) => ({ ...prev, ogTitle }));
												}}
											/>
										</label>
									</div>

									<div className="flex flex-wrap items-center gap-2 pt-1">
										<button
											type="button"
											className="rounded-md px-4 py-2 text-sm font-semibold text-white"
											style={{ background: accentColor }}
											disabled={savingMeta}
											onClick={() => void savePostOverride()}
										>
											{savingMeta ? "Saving…" : "Save Post SEO"}
										</button>
										<button
											type="button"
											className="rounded-md border px-3 py-2 text-xs font-semibold"
											style={{ borderColor: accentColor, color: accentColor }}
											disabled={suggestingAi || !activePost}
											onClick={() => void suggestSeoWithAi()}
										>
											{suggestingAi ? "Analyzing Article…" : "✨ Suggest SEO with AI"}
										</button>
										{aiMetaSnapshot && (
											<button
												type="button"
												className="rounded-md border px-3 py-2 text-xs font-medium"
												onClick={() => {
													setMetaForm(aiMetaSnapshot);
													setAiMetaSnapshot(null);
													setMetaNotice("Restored previous SEO fields.");
												}}
											>
												Undo Suggestion
											</button>
										)}
										<button
											type="button"
											className="rounded-md border px-3 py-2 text-xs font-medium"
											onClick={() => {
												setAiMetaSnapshot(null);
												setMetaForm(EMPTY_OVERRIDE);
											}}
										>
											Reset Fields
										</button>
									</div>
								</div>

								<div className="space-y-3">
									<div className="rounded-lg border p-3.5" style={{ background: lightSurface, color: lightText, borderColor: lightBorder }}>
										<div className="mb-2 flex items-center justify-between gap-2">
											<span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: lightMutedText }}>
												Live Search &amp; Social Snippet Preview
											</span>
											<div className="flex gap-1 text-xs">
												<button
													type="button"
													className="rounded border px-2 py-0.5"
													style={serpDevice === "desktop" ? { borderColor: accentColor, color: accentColor } : undefined}
													onClick={() => setSerpDevice("desktop")}
												>
													Desktop
												</button>
												<button
													type="button"
													className="rounded border px-2 py-0.5"
													style={serpDevice === "mobile" ? { borderColor: accentColor, color: accentColor } : undefined}
													onClick={() => setSerpDevice("mobile")}
												>
													Mobile
												</button>
											</div>
										</div>
										<div className={serpDevice === "mobile" ? "max-w-[340px] rounded border p-2.5" : "rounded border p-2.5"} style={{ borderColor: lightBorder }}>
											<div className="truncate text-[11px]" style={{ color: lightMutedText }}>
												{(siteUrl || "https://mrkrn.com").replace(/\/$/, "")}/{activePost.slug}
											</div>
											<div className="mt-0.5 text-sm font-semibold" style={{ color: "#1a0dab" }}>
												{analysis.resolvedTitle || activePost.title}
											</div>
											<p className="mt-0.5 text-xs" style={{ color: lightMutedText }}>
												{analysis.resolvedDesc || "No meta description set yet — add a concise summary containing your focus keyphrase."}
											</p>
										</div>
										<div className="mt-2.5 border-t pt-2 text-xs" style={{ borderColor: lightBorder }}>
											<div className="font-semibold">Social Card Headline:</div>
											<div style={{ color: lightMutedText }}>{metaForm.ogTitle || analysis.resolvedTitle}</div>
										</div>
									</div>

									<div className="grid gap-3 sm:grid-cols-2">
										<div className="space-y-2 rounded-lg border p-3">
											<div className="flex items-center justify-between">
												<span className="text-sm font-semibold">SEO Analysis</span>
												<span
													className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
													style={{
														background: RATING_STYLES[analysis.report.seoRating].bg,
														color: RATING_STYLES[analysis.report.seoRating].fg,
													}}
												>
													{analysis.report.seoScore}/100 · {RATING_STYLES[analysis.report.seoRating].label}
												</span>
											</div>
											<div className="text-[11px] text-kumo-muted">
												Density: <strong>{analysis.report.keyphraseDensityPercent}%</strong> · Links in article: <strong>{activePost.internalLinksCount} int / {activePost.outboundLinksCount} ext</strong>
											</div>
											<ul className="space-y-1.5 text-xs">
												{analysis.report.seoChecks.map((chk) => (
													<li key={chk.id} className="flex items-start gap-2">
														<span
															className="mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full"
															style={{ background: RATING_STYLES[chk.rating].fg }}
														/>
														<span>{chk.message}</span>
													</li>
												))}
											</ul>
										</div>

										<div className="space-y-2 rounded-lg border p-3">
											<div className="flex items-center justify-between">
												<span className="text-sm font-semibold">Readability</span>
												<span
													className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
													style={{
														background: RATING_STYLES[analysis.report.readabilityRating].bg,
														color: RATING_STYLES[analysis.report.readabilityRating].fg,
													}}
												>
													{analysis.report.readabilityScore}/100 · Flesch {analysis.report.fleschReadingEase}
												</span>
											</div>
											<div className="text-[11px] text-kumo-muted">
												Words: <strong>{analysis.report.wordCount}</strong> · Sentences: <strong>{analysis.report.sentenceCount}</strong>
											</div>
											<ul className="space-y-1.5 text-xs">
												{analysis.report.readabilityChecks.map((chk) => (
													<li key={chk.id} className="flex items-start gap-2">
														<span
															className="mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full"
															style={{ background: RATING_STYLES[chk.rating].fg }}
														/>
														<span>{chk.message}</span>
													</li>
												))}
											</ul>
										</div>
									</div>
								</div>
							</div>
						)}
					</>
				)}
			</div>
		</div>
	);
}

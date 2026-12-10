import * as React from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import { resolveSectionMenuLink } from "../../utils/homepage-sync";
import {
	HOMEPAGE_SECTION_LAYOUTS,
	normalizeHomepageModules,
	normalizeHomepageSectionConfig,
	type HomepageModulesConfig,
	type HomepageSectionConfig,
	type HomepageSectionKind,
	type HomepageSectionLayout,
} from "../../utils/theme-settings.mjs";

interface CatalogTaxonomyItem {
	moduleId: string;
	slug: string;
	label: string;
	menuLabel: string | null;
	count: number;
	href: string;
}

interface PopularPreviewItem {
	id: string;
	slug: string;
	title: string;
	score: number;
}

interface HomepageCatalogData {
	menuSyncedModuleIds: string[];
	menuLabels: Record<string, string>;
	categories: CatalogTaxonomyItem[];
	editorialCollections: CatalogTaxonomyItem[];
	tags: CatalogTaxonomyItem[];
	popularPreview: PopularPreviewItem[];
}

const BUILTIN_META: Record<
	string,
	{ label: string; group: string; defaultCta: string; defaultHref: string; kind: "featured" | "posts" | "custom" | "newsletter" }
> = {
	featured: { label: "Featured story", group: "Core", defaultCta: "", defaultHref: "", kind: "featured" },
	"visual-stories": { label: "Visual Stories Shelf (9:16 Stories)", group: "Core", defaultCta: "All Visual Stories", defaultHref: "/visual-stories", kind: "posts" },
	latest: { label: "Latest Stories", group: "Core", defaultCta: "View all", defaultHref: "/posts", kind: "posts" },
	popular: { label: "Popular Stories (Synced with Likes/Saves/Shares)", group: "Core", defaultCta: "View popular", defaultHref: "/posts?sort=popular", kind: "posts" },
	"topic-ai": { label: "AI & Machine Learning", group: "Topics", defaultCta: "Explore topic", defaultHref: "/category/ai-machine-learning", kind: "posts" },
	"topic-cybersecurity": { label: "Cybersecurity & Privacy", group: "Topics", defaultCta: "Explore topic", defaultHref: "/category/cybersecurity-privacy", kind: "posts" },
	"topic-software": { label: "Software & Development", group: "Topics", defaultCta: "Explore topic", defaultHref: "/category/software-development", kind: "posts" },
	"topic-cloud": { label: "Cloud & Infrastructure", group: "Topics", defaultCta: "Explore topic", defaultHref: "/category/cloud-infrastructure", kind: "posts" },
	"topic-hardware": { label: "Hardware & Devices", group: "Topics", defaultCta: "Explore topic", defaultHref: "/category/hardware-devices", kind: "posts" },
	"topic-internet": { label: "Internet & Networks", group: "Topics", defaultCta: "Explore topic", defaultHref: "/category/internet-networks", kind: "posts" },
	"topic-digital-policy": { label: "Digital Policy & Society", group: "Topics", defaultCta: "Explore topic", defaultHref: "/category/digital-policy-society", kind: "posts" },
	"editorial-analysis": { label: "Analysis", group: "Editorial formats", defaultCta: "Explore collection", defaultHref: "/editorial-collection/analysis", kind: "posts" },
	"editorial-reviews": { label: "Reviews", group: "Editorial formats", defaultCta: "Explore collection", defaultHref: "/editorial-collection/reviews", kind: "posts" },
	"editorial-guides": { label: "Guides", group: "Editorial formats", defaultCta: "Explore collection", defaultHref: "/editorial-collection/guides", kind: "posts" },
	"editorial-explainers": { label: "Explainers", group: "Editorial formats", defaultCta: "Explore collection", defaultHref: "/editorial-collection/explainers", kind: "posts" },
	"custom-html": { label: "Custom Hero / Banner HTML Block", group: "Core", defaultCta: "", defaultHref: "", kind: "custom" },
	newsletter: { label: "Newsletter", group: "Core", defaultCta: "", defaultHref: "", kind: "newsletter" },
};

const LAYOUT_LABELS: Record<HomepageSectionLayout, string> = {
	"grid-3": "3-Column Grid",
	"grid-2": "2-Column Grid",
	list: "Compact List",
};

const NEW_SECTION_TYPES: Array<{ id: HomepageSectionKind; label: string }> = [
	{ id: "custom", label: "Custom Hero / Banner HTML Block" },
	{ id: "category", label: "Category Posts Feed" },
	{ id: "tag", label: "Tag Posts Feed" },
	{ id: "editorial", label: "Editorial Collection Feed" },
	{ id: "popular", label: "Popular Stories Feed" },
	{ id: "latest", label: "Latest Stories Feed" },
];

function slugifyId(input: string, fallback: string): string {
	const clean = input
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 48);
	return clean || fallback;
}

function mergeCatalogIntoModules(modules: HomepageModulesConfig, catalog: HomepageCatalogData | null): HomepageModulesConfig {
	if (!catalog) return modules;
	const deletedSet = new Set(modules.deleted);
	const dynamicIds = [
		...catalog.categories.map((c) => c.moduleId),
		...catalog.editorialCollections.map((c) => c.moduleId),
	].filter((id) => id && !deletedSet.has(id) && !modules.order.includes(id));
	if (!dynamicIds.length) return modules;
	const nextOrder = [...modules.order];
	const newsletterIndex = nextOrder.indexOf("newsletter");
	const insertAt = newsletterIndex >= 0 ? newsletterIndex : nextOrder.length;
	nextOrder.splice(insertAt, 0, ...dynamicIds);
	const nextEnabled = { ...modules.enabled };
	const nextSections = { ...modules.sections };
	for (const id of dynamicIds) {
		if (!(id in nextEnabled)) nextEnabled[id] = true;
		if (!(id in nextSections)) nextSections[id] = normalizeHomepageSectionConfig(id, null);
	}
	return { ...modules, order: nextOrder, enabled: nextEnabled, sections: nextSections };
}

export function HomepageBuilderPage() {
	const defaults = React.useMemo(() => normalizeHomepageModules(null), []);
	const [saved, setSaved] = React.useState<HomepageModulesConfig>(defaults);
	const [draft, setDraft] = React.useState<HomepageModulesConfig>(defaults);
	const [catalog, setCatalog] = React.useState<HomepageCatalogData | null>(null);
	const [expandedId, setExpandedId] = React.useState<string | null>(null);
	const [creatorOpen, setCreatorOpen] = React.useState(false);
	const [newKind, setNewKind] = React.useState<HomepageSectionKind>("custom");
	const [newTitle, setNewTitle] = React.useState("");
	const [newSubtitle, setNewSubtitle] = React.useState("");
	const [newSourceSlug, setNewSourceSlug] = React.useState("");
	const [newLimit, setNewLimit] = React.useState(3);
	const [newLayout, setNewLayout] = React.useState<HomepageSectionLayout>("grid-3");
	const [newCtaLabel, setNewCtaLabel] = React.useState("");
	const [newCtaHref, setNewCtaHref] = React.useState("");
	const [newHtml, setNewHtml] = React.useState("");
	const [newPlacement, setNewPlacement] = React.useState<"start" | "after-featured" | "after-popular" | "before-newsletter" | "end">("after-popular");
	const [newSyncToMenu, setNewSyncToMenu] = React.useState(true);
	const [newMenuLabel, setNewMenuLabel] = React.useState("");
	const [newMenuPosition, setNewMenuPosition] = React.useState<"start" | "end">("end");
	const [loading, setLoading] = React.useState(true);
	const [syncingCatalog, setSyncingCatalog] = React.useState(false);
	const [saving, setSaving] = React.useState(false);
	const [error, setError] = React.useState("");
	const [notice, setNotice] = React.useState("");

	const load = React.useCallback(async () => {
		setLoading(true);
		setError("");
		try {
			const [settingsRes, catalogRes] = await Promise.all([
				apiFetch("/_emdash/api/plugins/mrkrn-studio/homepageSettings"),
				fetch("/api/homepage-catalog.json", { headers: { Accept: "application/json" } }).catch(() => null),
			]);
			const d = await parseApiResponse<{ modules: HomepageModulesConfig }>(settingsRes, "Could not load homepage settings");
			let loadedCatalog: HomepageCatalogData | null = null;
			if (catalogRes && catalogRes.ok) {
				const catJson = (await catalogRes.json()) as { success?: boolean; data?: HomepageCatalogData };
				if (catJson?.success && catJson.data) loadedCatalog = catJson.data;
			}
			setCatalog(loadedCatalog);
			const normalized = normalizeHomepageModules(d.modules);
			const withCatalog = normalized.autoSyncCategories ? mergeCatalogIntoModules(normalized, loadedCatalog) : normalized;
			setSaved(normalized);
			setDraft(withCatalog);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Could not load homepage settings");
		} finally {
			setLoading(false);
		}
	}, []);

	React.useEffect(() => {
		void load();
	}, [load]);

	const refreshCatalogAndSyncOrder = async () => {
		setSyncingCatalog(true);
		setError("");
		setNotice("");
		try {
			const res = await fetch("/api/homepage-catalog.json", { headers: { Accept: "application/json" } });
			if (!res.ok) throw new Error("Could not fetch live Menu, Categories & Popular catalog");
			const payload = (await res.json()) as { success?: boolean; data?: HomepageCatalogData };
			if (!payload?.success || !payload.data) throw new Error("Catalog returned invalid payload");
			const live = payload.data;
			setCatalog(live);
			setDraft((current) => {
				const withNew = mergeCatalogIntoModules(current, live);
				const head = ["featured", "latest", "popular"].filter((id) => withNew.order.includes(id));
				const synced = live.menuSyncedModuleIds.filter((id) => withNew.order.includes(id) && !head.includes(id));
				const custom = withNew.order.filter((id) => id.startsWith("sec:") && !head.includes(id) && !synced.includes(id));
				const tail = withNew.order.filter((id) => !head.includes(id) && !synced.includes(id) && !custom.includes(id) && id !== "custom-html" && id !== "newsletter");
				const ending = ["custom-html", "newsletter"].filter((id) => withNew.order.includes(id));
				return {
					...withNew,
					order: [...new Set([...head, ...custom, ...synced, ...tail, ...ending])],
				};
			});
			setNotice(
				`Synced ${live.categories.length} Categories, ${live.editorialCollections.length} Editorial collections, ${live.tags.length} Tags, and top ${live.popularPreview.length} Popular posts from live CMS data. Save to publish.`,
			);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Could not sync from Menu & Categories");
		} finally {
			setSyncingCatalog(false);
		}
	};

	const move = (id: string, delta: number) => {
		setDraft((current) => {
			const order = [...current.order];
			const i = order.indexOf(id);
			const j = i + delta;
			if (j < 0 || j >= order.length) return current;
			[order[i], order[j]] = [order[j], order[i]];
			return { ...current, order };
		});
		setNotice("");
	};

	const moveToIndex = (id: string, targetIndex: number) => {
		setDraft((current) => {
			const order = current.order.filter((x) => x !== id);
			const clamped = Math.min(order.length, Math.max(0, targetIndex));
			order.splice(clamped, 0, id);
			return { ...current, order };
		});
		setNotice("");
	};

	const deleteModule = (id: string) => {
		setDraft((current) => {
			const order = current.order.filter((x) => x !== id);
			const enabled = { ...current.enabled };
			delete enabled[id];
			const sections = { ...current.sections };
			delete sections[id];
			const deleted = id.startsWith("sec:")
				? current.deleted
				: [...new Set([...current.deleted, id])];
			return { ...current, order, enabled, sections, deleted };
		});
		if (expandedId === id) setExpandedId(null);
		setNotice(`Removed "${resolveModuleMeta(id).defaultLabel}". Save homepage layout to apply everywhere.`);
	};

	const restoreDeletedModule = (id: string) => {
		setDraft((current) => {
			const deleted = current.deleted.filter((x) => x !== id);
			const order = current.order.includes(id) ? current.order : [...current.order, id];
			return {
				...current,
				deleted,
				order,
				enabled: { ...current.enabled, [id]: true },
				sections: { ...current.sections, [id]: current.sections[id] ?? normalizeHomepageSectionConfig(id, null) },
			};
		});
		setNotice(`Restored "${resolveModuleMeta(id).defaultLabel}".`);
	};

	const createNewSection = () => {
		setError("");
		const titleTrimmed = newTitle.trim();
		const slugTrimmed = newSourceSlug.trim().toLowerCase();
		if (newKind === "category" || newKind === "editorial" || newKind === "tag") {
			if (!slugTrimmed) {
				setError(`Please select or enter a ${newKind} slug.`);
				return;
			}
		} else if (!titleTrimmed && !newHtml.trim()) {
			setError("Please enter a Section Title or Custom HTML content.");
			return;
		}
		const baseSlug = slugifyId(titleTrimmed || slugTrimmed || newKind, newKind);
		let candidateId = `sec:${baseSlug}`;
		let suffix = 2;
		while (draft.order.includes(candidateId) || candidateId in draft.sections) {
			candidateId = `sec:${baseSlug}-${suffix++}`;
		}
		const newCfg = normalizeHomepageSectionConfig(candidateId, {
			kind: newKind,
			sourceSlug: newKind === "category" || newKind === "editorial" || newKind === "tag" ? slugTrimmed : "",
			title: titleTrimmed,
			subtitle: newSubtitle.trim(),
			ctaLabel: newCtaLabel.trim(),
			ctaHref: newCtaHref.trim(),
			limit: newKind === "custom" ? 1 : newLimit,
			layout: newLayout,
			showTags: true,
			customHtml: newKind === "custom" ? newHtml : "",
			syncToMenu: newSyncToMenu,
			menuLabel: newMenuLabel.trim(),
			menuPosition: newMenuPosition,
		});

		setDraft((current) => {
			const nextOrder = [...current.order];
			let insertIdx = nextOrder.length;
			if (newPlacement === "start") insertIdx = 0;
			else if (newPlacement === "after-featured") {
				const idx = nextOrder.indexOf("featured");
				insertIdx = idx >= 0 ? idx + 1 : 0;
			} else if (newPlacement === "after-popular") {
				const idx = nextOrder.indexOf("popular");
				insertIdx = idx >= 0 ? idx + 1 : nextOrder.indexOf("latest") + 1 || 0;
			} else if (newPlacement === "before-newsletter") {
				const idx = nextOrder.indexOf("newsletter");
				insertIdx = idx >= 0 ? idx : nextOrder.length;
			}
			nextOrder.splice(insertIdx, 0, candidateId);
			return {
				...current,
				order: nextOrder,
				enabled: { ...current.enabled, [candidateId]: true },
				sections: { ...current.sections, [candidateId]: newCfg },
			};
		});

		setExpandedId(candidateId);
		setCreatorOpen(false);
		setNewTitle("");
		setNewSubtitle("");
		setNewSourceSlug("");
		setNewCtaLabel("");
		setNewCtaHref("");
		setNewHtml("");
		setNewMenuLabel("");
		setNotice(`Created "${titleTrimmed || candidateId}"! Click "Save homepage layout" to publish on homepage${newSyncToMenu ? " & Header Menu" : ""}.`);
	};

	const updateSection = (id: string, patch: Partial<HomepageSectionConfig>) => {
		setDraft((current) => {
			const existing = current.sections[id] ?? normalizeHomepageSectionConfig(id, null);
			return {
				...current,
				sections: {
					...current.sections,
					[id]: { ...existing, ...patch },
				},
			};
		});
		setNotice("");
	};

	const save = async () => {
		setSaving(true);
		setError("");
		setNotice("");
		try {
			const payloadModules = normalizeHomepageModules(draft);
			const r = await apiFetch("/_emdash/api/plugins/mrkrn-studio/saveHomepageSettings", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ modules: payloadModules }),
			});
			const d = await parseApiResponse<{ ok: boolean; modules: HomepageModulesConfig; code?: string }>(r, "Could not save homepage settings");
			if (!d.ok) throw new Error("Homepage settings were not saved.");
			const savedNormalized = normalizeHomepageModules(d.modules);
			setSaved(savedNormalized);
			setDraft(savedNormalized.autoSyncCategories ? mergeCatalogIntoModules(savedNormalized, catalog) : savedNormalized);
			setNotice("Homepage layout, created sections, deleted modules & Menu/Category sync saved!");
		} catch (e) {
			setError(e instanceof Error ? e.message : "Could not save homepage settings");
		} finally {
			setSaving(false);
		}
	};

	const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

	const resolveModuleMeta = (id: string, cfgOverride?: HomepageSectionConfig) => {
		const cfg = cfgOverride ?? draft.sections[id];
		const catItem = catalog?.categories.find((c) => c.moduleId === id || (cfg?.kind === "category" && c.slug === cfg.sourceSlug));
		const colItem = catalog?.editorialCollections.find((c) => c.moduleId === id || (cfg?.kind === "editorial" && c.slug === cfg.sourceSlug));
		const tagItem = catalog?.tags.find((t) => t.moduleId === id || (cfg?.kind === "tag" && t.slug === cfg.sourceSlug));
		const builtin = BUILTIN_META[id];
		const menuLabel = catalog?.menuLabels[id] ?? catItem?.menuLabel ?? colItem?.menuLabel ?? tagItem?.menuLabel ?? null;
		const defaultLabel = builtin?.label ?? catItem?.label ?? colItem?.label ?? tagItem?.label ?? cfg?.title ?? id;
		const group = id.startsWith("sec:")
			? "Custom Created"
			: builtin?.group ?? (id.startsWith("cat:") ? "Synced Category" : id.startsWith("col:") ? "Synced Editorial" : id.startsWith("tag:") ? "Synced Tag" : "Section");
		const kind: "featured" | "posts" | "custom" | "newsletter" =
			builtin?.kind ?? (cfg?.kind === "custom" ? "custom" : "posts");
		const count = catItem?.count ?? colItem?.count ?? tagItem?.count ?? null;
		const defaultCta = builtin?.defaultCta ?? (catItem ? "Explore topic" : colItem ? "Explore collection" : tagItem ? "Explore tag" : "");
		const defaultHref = builtin?.defaultHref ?? catItem?.href ?? colItem?.href ?? tagItem?.href ?? "";
		return { defaultLabel, menuLabel, group, kind, count, defaultCta, defaultHref };
	};

	const availableSourceTerms =
		newKind === "category"
			? catalog?.categories ?? []
			: newKind === "editorial"
				? catalog?.editorialCollections ?? []
				: newKind === "tag"
					? catalog?.tags ?? []
					: [];

	return (
		<section className="space-y-6">
			<header className="space-y-2">
				<h1 className="text-2xl font-semibold">Homepage Builder &amp; Live CMS Sync</h1>
				<p className="text-sm text-kumo-muted">
					Create new homepage sections, place any section anywhere, auto-sync with Header Navigation Menu, Categories, Tags, and Popular Stories, or delete any section cleanly.
				</p>
			</header>

			{loading ? (
				<p>Loading homepage modules &amp; live CMS catalog…</p>
			) : (
				<>
					<div className="space-y-3 rounded-xl border p-4">
						<div className="flex flex-wrap items-center justify-between gap-3">
							<div className="space-y-1">
								<h2 className="text-sm font-semibold">Live Sync &amp; Create New Section</h2>
								<p className="text-xs text-kumo-muted">
									{catalog
										? `Detected ${catalog.categories.length} Categories, ${catalog.editorialCollections.length} Collections, ${catalog.tags.length} Tags, and ${catalog.popularPreview.length} Popular Stories.`
										: "Pull latest Header Menu items, Categories, Tags, and Popular Stories ranking from EmDash."}
								</p>
							</div>
							<div className="flex flex-wrap gap-2">
								<button
									type="button"
									className="rounded-md bg-kumo-brand px-3 py-1.5 text-xs font-medium text-white"
									onClick={() => setCreatorOpen((v) => !v)}
								>
									{creatorOpen ? "Close New Section Form" : "+ Create New Section"}
								</button>
								<button
									type="button"
									className="rounded-md border px-3 py-1.5 text-xs font-medium"
									disabled={syncingCatalog || saving}
									onClick={() => void refreshCatalogAndSyncOrder()}
								>
									{syncingCatalog ? "Syncing…" : "Sync from Menu & Categories"}
								</button>
							</div>
						</div>

						<label className="flex items-center gap-2 text-xs">
							<input
								type="checkbox"
								checked={draft.autoSyncCategories}
								onChange={(e) => {
									const checked = e.currentTarget.checked;
									setDraft((cur) => {
										const updated = { ...cur, autoSyncCategories: checked };
										return checked ? mergeCatalogIntoModules(updated, catalog) : updated;
									});
									setNotice("");
								}}
							/>
							<span>Auto-include newly added Header Menu links &amp; EmDash Categories on homepage automatically</span>
						</label>

						{catalog && catalog.popularPreview.length > 0 && (
							<div className="rounded-lg border px-3 py-2 text-xs">
								<span className="font-medium">Top Popular Posts right now: </span>
								<span className="text-kumo-muted">
									{catalog.popularPreview
										.slice(0, 3)
										.map((p, idx) => `#${idx + 1} ${p.title}${p.score > 0 ? ` (${p.score} pts)` : ""}`)
										.join(" · ")}
								</span>
							</div>
						)}

						{creatorOpen && (
							<div className="space-y-3 rounded-lg border p-3">
								<div className="text-xs font-semibold uppercase tracking-wide">Create New Homepage Section</div>
								<div className="grid gap-3 md:grid-cols-2">
									<label className="grid gap-1 text-xs">
										<span className="font-medium">Section Type</span>
										<select
											className="w-full rounded-md border px-2.5 py-1.5 text-sm"
											value={newKind}
											onChange={(e) => {
												const nextKind = e.currentTarget.value as HomepageSectionKind;
												setNewKind(nextKind);
												setNewSourceSlug("");
											}}
										>
											{NEW_SECTION_TYPES.map((t) => (
												<option key={t.id} value={t.id}>
													{t.label}
												</option>
											))}
										</select>
									</label>

									<label className="grid gap-1 text-xs">
										<span className="font-medium">Place on Homepage At</span>
										<select
											className="w-full rounded-md border px-2.5 py-1.5 text-sm"
											value={newPlacement}
											onChange={(e) => setNewPlacement(e.currentTarget.value as typeof newPlacement)}
										>
											<option value="start">Top (Very First)</option>
											<option value="after-featured">Right Below Featured Story</option>
											<option value="after-popular">After Popular Stories</option>
											<option value="before-newsletter">Just Above Newsletter</option>
											<option value="end">Bottom (Last)</option>
										</select>
									</label>

									{(newKind === "category" || newKind === "editorial" || newKind === "tag") && (
										<>
											<label className="grid gap-1 text-xs">
												<span className="font-medium">Pick Live {newKind === "editorial" ? "Collection" : newKind === "tag" ? "Tag" : "Category"}</span>
												<select
													className="w-full rounded-md border px-2.5 py-1.5 text-sm"
													value={newSourceSlug}
													onChange={(e) => {
														const picked = e.currentTarget.value;
														setNewSourceSlug(picked);
														const match = availableSourceTerms.find((t) => t.slug === picked);
														if (match && !newTitle) setNewTitle(match.label);
													}}
												>
													<option value="">-- Choose or type slug below --</option>
													{availableSourceTerms.map((term) => (
														<option key={term.slug} value={term.slug}>
															{term.label} ({term.count} posts)
														</option>
													))}
												</select>
											</label>
											<label className="grid gap-1 text-xs">
												<span className="font-medium">Or Enter Slug</span>
												<input
													className="w-full rounded-md border px-2.5 py-1.5 text-sm"
													type="text"
													placeholder="e.g. llm-inference, quantum"
													value={newSourceSlug}
													onChange={(e) => setNewSourceSlug(e.currentTarget.value)}
												/>
											</label>
										</>
									)}

									<label className="grid gap-1 text-xs">
										<span className="font-medium">Section Title</span>
										<input
											className="w-full rounded-md border px-2.5 py-1.5 text-sm"
											type="text"
											maxLength={80}
											placeholder={newKind === "custom" ? "e.g. Welcome to MRKRN" : "e.g. Must-Read AI Guides"}
											value={newTitle}
											onChange={(e) => setNewTitle(e.currentTarget.value)}
										/>
									</label>
									<label className="grid gap-1 text-xs">
										<span className="font-medium">{newKind === "custom" ? "Eyebrow / Subtitle" : "Subtitle (optional)"}</span>
										<input
											className="w-full rounded-md border px-2.5 py-1.5 text-sm"
											type="text"
											maxLength={160}
											placeholder="Short tagline or description…"
											value={newSubtitle}
											onChange={(e) => setNewSubtitle(e.currentTarget.value)}
										/>
									</label>

									{newKind !== "custom" && (
										<>
											<label className="grid gap-1 text-xs">
												<span className="font-medium">Posts Count (1–12)</span>
												<input
													className="w-full rounded-md border px-2.5 py-1.5 text-sm"
													type="number"
													min={1}
													max={12}
													value={newLimit}
													onChange={(e) => setNewLimit(Math.min(12, Math.max(1, Number(e.currentTarget.value) || 3)))}
												/>
											</label>
											<label className="grid gap-1 text-xs">
												<span className="font-medium">Layout</span>
												<select
													className="w-full rounded-md border px-2.5 py-1.5 text-sm"
													value={newLayout}
													onChange={(e) => setNewLayout(e.currentTarget.value as HomepageSectionLayout)}
												>
													{HOMEPAGE_SECTION_LAYOUTS.map((layout) => (
														<option key={layout} value={layout}>
															{LAYOUT_LABELS[layout]}
														</option>
													))}
												</select>
											</label>
										</>
									)}

									<label className="grid gap-1 text-xs">
										<span className="font-medium">Button / Action Link Text (optional)</span>
										<input
											className="w-full rounded-md border px-2.5 py-1.5 text-sm"
											type="text"
											maxLength={40}
											placeholder="e.g. View all, Read now"
											value={newCtaLabel}
											onChange={(e) => setNewCtaLabel(e.currentTarget.value)}
										/>
									</label>
									<label className="grid gap-1 text-xs">
										<span className="font-medium">Button / Action Link URL (optional)</span>
										<input
											className="w-full rounded-md border px-2.5 py-1.5 text-sm"
											type="text"
											maxLength={240}
											placeholder="Blank = auto link or #section-anchor"
											value={newCtaHref}
											onChange={(e) => setNewCtaHref(e.currentTarget.value)}
										/>
									</label>

									{newKind === "custom" && (
										<label className="grid gap-1 text-xs md:col-span-2">
											<span className="font-medium">Custom HTML / Formatted Content (optional)</span>
											<textarea
												className="w-full rounded-md border px-2.5 py-2 font-mono text-xs"
												rows={3}
												maxLength={2000}
												placeholder='<p>Check out our <a href="/posts?sort=popular" style="color:#FF4500">Top Stories</a>.</p>'
												value={newHtml}
												onChange={(e) => setNewHtml(e.currentTarget.value)}
											/>
										</label>
									)}

									<div className="space-y-2 rounded-md border p-2.5 md:col-span-2">
										<label className="flex items-center gap-2 text-xs font-medium">
											<input
												type="checkbox"
												checked={newSyncToMenu}
												onChange={(e) => setNewSyncToMenu(e.currentTarget.checked)}
											/>
											<span>Auto-sync this new section to the Header Navigation Menu</span>
										</label>
										{newSyncToMenu && (
											<div className="grid gap-2 md:grid-cols-2">
												<input
													className="w-full rounded-md border px-2.5 py-1.5 text-xs"
													type="text"
													maxLength={40}
													placeholder="Header Menu link label (blank = Section Title)"
													value={newMenuLabel}
													onChange={(e) => setNewMenuLabel(e.currentTarget.value)}
												/>
												<select
													className="w-full rounded-md border px-2.5 py-1.5 text-xs"
													value={newMenuPosition}
													onChange={(e) => setNewMenuPosition(e.currentTarget.value as "start" | "end")}
												>
													<option value="end">Place at Menu End</option>
													<option value="start">Place at Menu Start (after Home)</option>
												</select>
											</div>
										)}
									</div>
								</div>

								<div className="flex flex-wrap gap-2">
									<button type="button" className="rounded-md bg-kumo-brand px-3.5 py-1.5 text-xs font-medium text-white" onClick={createNewSection}>
										Add Section to Homepage
									</button>
									<button type="button" className="rounded-md border px-3 py-1.5 text-xs" onClick={() => setCreatorOpen(false)}>
										Cancel
									</button>
								</div>
							</div>
						)}
					</div>

					<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2">
						<span className="text-xs text-kumo-muted">{dirty ? "Unsaved changes ready" : "All homepage changes saved"}</span>
						<div className="flex flex-wrap gap-2">
							<button
								type="button"
								className="rounded-md border px-3 py-1.5 text-xs"
								disabled={!dirty || saving}
								onClick={() => {
									setDraft(saved.autoSyncCategories ? mergeCatalogIntoModules(saved, catalog) : saved);
									setNotice("Reverted unsaved changes.");
								}}
							>
								Discard
							</button>
							<button
								type="button"
								className="rounded-md bg-kumo-brand px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-50"
								disabled={saving}
								onClick={() => void save()}
							>
								{saving ? "Saving…" : "Save homepage layout"}
							</button>
						</div>
					</div>

					<div className="space-y-3">
						{draft.order.map((id, index) => {
							const cfg = draft.sections[id] ?? normalizeHomepageSectionConfig(id, null);
							const meta = resolveModuleMeta(id, cfg);
							const isOpen = expandedId === id;
							const displayTitle = cfg.title || meta.menuLabel || meta.defaultLabel;
							const menuPreview = resolveSectionMenuLink(id, {
								...cfg,
								title: displayTitle,
								ctaHref: cfg.ctaHref || meta.defaultHref,
							});
							return (
								<div key={id} className="rounded-lg border p-3">
									<div className="flex flex-wrap items-center gap-2.5">
										<div className="min-w-0 flex-1">
											<div className="flex flex-wrap items-center gap-2">
												<span className="font-medium">{displayTitle}</span>
												{cfg.title && (
													<span className="rounded bg-black/5 px-1.5 py-0.5 text-[10px] dark:bg-white/10">Custom Title</span>
												)}
												{(cfg.syncToMenu || meta.menuLabel) && (
													<span className="rounded border px-1.5 py-0.5 text-[10px]">
														Menu Sync{cfg.menuLabel || meta.menuLabel ? `: ${cfg.menuLabel || meta.menuLabel}` : ""}
													</span>
												)}
											</div>
											<div className="text-xs text-kumo-muted">
												#{index + 1} · {meta.group}
												{meta.count !== null ? ` · ${meta.count} posts` : ""}
												{meta.kind === "posts" ? ` · Show ${cfg.limit} · ${LAYOUT_LABELS[cfg.layout]}` : ""}
											</div>
										</div>
										<select
											className="rounded-md border px-2 py-1 text-xs"
											aria-label={"Move " + displayTitle + " to position"}
											value={index}
											onChange={(e) => moveToIndex(id, Number(e.currentTarget.value))}
										>
											{draft.order.map((targetId, pos) => {
												const targetTitle = draft.sections[targetId]?.title || resolveModuleMeta(targetId).defaultLabel;
												return (
													<option key={targetId} value={pos}>
														Pos #{pos + 1}{pos === index ? " (Current)" : ` — ${targetTitle.slice(0, 20)}`}
													</option>
												);
											})}
										</select>
										<label className="flex items-center gap-1.5 text-sm">
											<input
												type="checkbox"
												checked={draft.enabled[id] !== false}
												onChange={(e) =>
													setDraft((v) => ({
														...v,
														enabled: { ...v.enabled, [id]: e.currentTarget.checked },
													}))
												}
											/>
											<span>Show</span>
										</label>
										<button
											type="button"
											className="rounded-md border px-2.5 py-1 text-xs font-medium"
											onClick={() => setExpandedId(isOpen ? null : id)}
										>
											{isOpen ? "Close" : "Edit"}
										</button>
										<button
											type="button"
											className="rounded-md border px-2 py-1 text-sm"
											disabled={index === 0}
											aria-label={"Move " + displayTitle + " up"}
											onClick={() => move(id, -1)}
										>
											↑
										</button>
										<button
											type="button"
											className="rounded-md border px-2 py-1 text-sm"
											disabled={index === draft.order.length - 1}
											aria-label={"Move " + displayTitle + " down"}
											onClick={() => move(id, 1)}
										>
											↓
										</button>
										<button
											type="button"
											className="rounded-md border px-2.5 py-1 text-xs text-kumo-danger"
											aria-label={"Delete " + displayTitle}
											onClick={() => deleteModule(id)}
										>
											Delete
										</button>
									</div>

									{isOpen && (
										<div className="mt-3 space-y-3 border-t pt-3 text-sm">
											{meta.kind === "newsletter" ? (
												<div className="space-y-2">
													<p className="text-xs text-kumo-muted">
														Newsletter heading, description, input bar, button sizes, and colors can be edited in{" "}
														<strong>Appearance → Global Colors &amp; Newsletter Customizer</strong>.
													</p>
												</div>
											) : meta.kind === "featured" ? (
												<label className="flex items-center gap-2 text-xs">
													<input
														type="checkbox"
														checked={cfg.showTags}
														onChange={(e) => updateSection(id, { showTags: e.currentTarget.checked })}
													/>
													<span>Show tag pills on Featured story card</span>
												</label>
											) : (
												<div className="grid gap-3 md:grid-cols-2">
													<label className="grid gap-1 text-xs">
														<span className="font-medium">{meta.kind === "custom" ? "Banner / Hero Heading" : "Section Title (blank = auto from CMS/Menu)"}</span>
														<input
															className="w-full rounded-md border px-2.5 py-1.5 text-sm"
															type="text"
															maxLength={80}
															placeholder={meta.menuLabel || meta.defaultLabel}
															value={cfg.title}
															onChange={(e) => updateSection(id, { title: e.currentTarget.value })}
														/>
													</label>
													<label className="grid gap-1 text-xs">
														<span className="font-medium">{meta.kind === "custom" ? "Eyebrow Label (optional)" : "Section Subtitle (optional)"}</span>
														<input
															className="w-full rounded-md border px-2.5 py-1.5 text-sm"
															type="text"
															maxLength={160}
															placeholder="Short description below heading…"
															value={cfg.subtitle}
															onChange={(e) => updateSection(id, { subtitle: e.currentTarget.value })}
														/>
													</label>

													{meta.kind === "posts" && (
														<>
															<label className="grid gap-1 text-xs">
																<span className="font-medium">Posts Count (1–12)</span>
																<input
																	className="w-full rounded-md border px-2.5 py-1.5 text-sm"
																	type="number"
																	min={1}
																	max={12}
																	value={cfg.limit}
																	onChange={(e) =>
																		updateSection(id, {
																			limit: Math.min(12, Math.max(1, Number(e.currentTarget.value) || 3)),
																		})
																	}
																/>
															</label>
															<label className="grid gap-1 text-xs">
																<span className="font-medium">Card Layout</span>
																<select
																	className="w-full rounded-md border px-2.5 py-1.5 text-sm"
																	value={cfg.layout}
																	onChange={(e) => updateSection(id, { layout: e.currentTarget.value as HomepageSectionLayout })}
																>
																	{HOMEPAGE_SECTION_LAYOUTS.map((layout) => (
																		<option key={layout} value={layout}>
																			{LAYOUT_LABELS[layout]}
																		</option>
																	))}
																</select>
															</label>
														</>
													)}

													<label className="grid gap-1 text-xs">
														<span className="font-medium">{meta.kind === "custom" ? "Button Label (optional)" : "Action Link Label (blank = auto)"}</span>
														<input
															className="w-full rounded-md border px-2.5 py-1.5 text-sm"
															type="text"
															maxLength={40}
															placeholder={meta.defaultCta || "e.g. Explore topic"}
															value={cfg.ctaLabel}
															onChange={(e) => updateSection(id, { ctaLabel: e.currentTarget.value })}
														/>
													</label>
													<label className="grid gap-1 text-xs">
														<span className="font-medium">{meta.kind === "custom" ? "Button Link (/path, #id or https://…)" : "Custom Link URL (blank = auto)"}</span>
														<input
															className="w-full rounded-md border px-2.5 py-1.5 text-sm"
															type="text"
															maxLength={240}
															placeholder={meta.defaultHref || "/posts"}
															value={cfg.ctaHref}
															onChange={(e) => updateSection(id, { ctaHref: e.currentTarget.value })}
														/>
													</label>

													{meta.kind === "posts" && (
														<label className="flex items-center gap-2 text-xs md:col-span-2">
															<input
																type="checkbox"
																checked={cfg.showTags}
																onChange={(e) => updateSection(id, { showTags: e.currentTarget.checked })}
															/>
															<span>Show tag pills on post cards in this section</span>
														</label>
													)}

													{meta.kind === "custom" && (
														<label className="grid gap-1 text-xs md:col-span-2">
															<span className="font-medium">Custom HTML Content (formatted text, links &amp; colors)</span>
															<textarea
																className="w-full rounded-md border px-2.5 py-2 font-mono text-xs"
																rows={4}
																maxLength={2000}
																placeholder='<p>Welcome to MRKRN — read our <a href="/posts?sort=popular" style="color:#FF4500">most popular stories</a>.</p>'
																value={cfg.customHtml}
																onChange={(e) => updateSection(id, { customHtml: e.currentTarget.value })}
															/>
														</label>
													)}
												</div>
											)}

											<div className="space-y-2 rounded-md border p-2.5">
												<label className="flex items-center gap-2 text-xs font-medium">
													<input
														type="checkbox"
														checked={cfg.syncToMenu}
														onChange={(e) => updateSection(id, { syncToMenu: e.currentTarget.checked })}
													/>
													<span>Auto-sync this section to Header Navigation Menu</span>
												</label>
												{cfg.syncToMenu && (
													<div className="grid gap-2 md:grid-cols-2">
														<input
															className="w-full rounded-md border px-2.5 py-1.5 text-xs"
															type="text"
															maxLength={40}
															placeholder={`Menu label (default: ${displayTitle})`}
															value={cfg.menuLabel}
															onChange={(e) => updateSection(id, { menuLabel: e.currentTarget.value })}
														/>
														<select
															className="w-full rounded-md border px-2.5 py-1.5 text-xs"
															value={cfg.menuPosition}
															onChange={(e) => updateSection(id, { menuPosition: e.currentTarget.value as "start" | "end" })}
														>
															<option value="end">Place at Menu End</option>
															<option value="start">Place at Menu Start (after Home)</option>
														</select>
														<p className="text-[11px] text-kumo-muted md:col-span-2">
															Header Menu link target: <code>{menuPreview.href}</code>
														</p>
													</div>
												)}
											</div>
										</div>
									)}
								</div>
							);
						})}
					</div>

					{draft.deleted.length > 0 && (
						<div className="space-y-2 rounded-lg border p-3">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<span className="text-xs font-semibold">Deleted Sections ({draft.deleted.length})</span>
								<button
									type="button"
									className="rounded-md border px-2.5 py-1 text-xs"
									onClick={() =>
										setDraft((cur) => ({
											...cur,
											deleted: [],
											order: [...new Set([...cur.order, ...cur.deleted])],
										}))
									}
								>
									Restore all deleted
								</button>
							</div>
							<div className="flex flex-wrap gap-2">
								{draft.deleted.map((delId) => (
									<button
										key={delId}
										type="button"
										className="rounded-full border px-3 py-1 text-xs"
										onClick={() => restoreDeletedModule(delId)}
									>
										+ Restore {resolveModuleMeta(delId).defaultLabel}
									</button>
								))}
							</div>
						</div>
					)}

					<div className="flex flex-wrap gap-2">
						<button type="button" className="rounded-md bg-kumo-brand px-4 py-2 text-sm font-medium text-white" disabled={saving} onClick={() => void save()}>
							{saving ? "Saving…" : "Save homepage layout"}
						</button>
						<button type="button" className="rounded-md border px-4 py-2 text-sm" disabled={saving} onClick={() => setDraft(saved)}>
							Discard
						</button>
						<button
							type="button"
							className="rounded-md border px-4 py-2 text-sm"
							disabled={saving}
							onClick={() => setDraft(mergeCatalogIntoModules(normalizeHomepageModules(null), catalog))}
						>
							Restore default order
						</button>
					</div>
				</>
			)}

			<p className="text-sm text-kumo-muted">
				Empty post sections remain hidden until published content exists. Created sections synced to Header Menu link directly to their category/feed or scroll straight to their section on the homepage.
			</p>
			{notice && (
				<p role="status" className="text-sm text-kumo-muted">
					{notice}
				</p>
			)}
			{error && (
				<p role="alert" className="text-sm text-kumo-danger">
					{error}
				</p>
			)}
		</section>
	);
}

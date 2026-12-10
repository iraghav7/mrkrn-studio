import * as React from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import { generateStoryImageFromFile } from "../../utils/brand-pack";
import {
	STORY_LAYOUT_PRESETS,
	normalizeVisualStory,
	sanitizeStorySlug,
	validateVisualStoryForDiscover,
	type StoryLayoutPreset,
	type VisualStory,
	type VisualStorySlide,
} from "../../utils/visual-stories.mjs";

interface AuditPostSummary {
	slug: string;
	title: string;
	excerpt: string;
	contentText: string;
	headings: string[];
	categories: string[];
}

function makeEmptySlide(index: number, headline = ""): VisualStorySlide {
	return {
		id: `slide-${index + 1}`,
		kicker: index === 0 ? "Cover" : `Point ${index}`,
		headline,
		caption: "",
		imageUrl: "",
		imageAlt: "",
		layout: "bottom-gradient",
		bgColor: "#0F172A",
		accentColor: "#FF4500",
		ctaLabel: "",
		ctaUrl: "",
	};
}

function makeNewStory(): VisualStory {
	const suffix = String(Date.now()).slice(-4);
	return {
		slug: `visual-story-${suffix}`,
		title: "New Visual Story",
		summary: "",
		seoTitle: "",
		metaDescription: "",
		focusKeyphrase: "",
		noindex: false,
		status: "draft",
		authorName: "MRKRN Editorial",
		category: "Technology",
		posterPortraitUrl: "",
		publishedAt: null,
		updatedAt: new Date().toISOString(),
		slides: [
			makeEmptySlide(0, "Opening Highlight"),
			makeEmptySlide(1, "Key Insight #1"),
			makeEmptySlide(2, "Key Insight #2"),
			makeEmptySlide(3, "Key Takeaway & Next Step"),
		],
	};
}

export function VisualStoriesStudioPage() {
	const [stories, setStories] = React.useState<VisualStory[]>([]);
	const [draft, setDraft] = React.useState<VisualStory>(() => makeNewStory());
	const [activeSlideIndex, setActiveSlideIndex] = React.useState(0);
	const [posts, setPosts] = React.useState<AuditPostSummary[]>([]);
	const [selectedPostSlug, setSelectedPostSlug] = React.useState("");
	const [loading, setLoading] = React.useState(true);
	const [saving, setSaving] = React.useState(false);
	const [uploadingTarget, setUploadingTarget] = React.useState<"" | "poster" | "slide">("");
	const [error, setError] = React.useState("");
	const [notice, setNotice] = React.useState("");

	const loadAll = React.useCallback(async () => {
		setLoading(true);
		setError("");
		try {
			const [storiesRes, auditRes] = await Promise.all([
				apiFetch("/_emdash/api/plugins/mrkrn-studio/visualStories"),
				fetch("/api/seo-audit.json", { credentials: "same-origin" }).catch(() => null),
			]);
			const storiesData = await parseApiResponse<{ items?: VisualStory[] }>(storiesRes, "Could not load Visual Stories");
			const list = Array.isArray(storiesData.items) ? storiesData.items : [];
			setStories(list);
			if (list.length > 0) {
				setDraft(list[0]);
				setActiveSlideIndex(0);
			}
			if (auditRes && auditRes.ok) {
				const auditJson = (await auditRes.json()) as { data?: { posts?: AuditPostSummary[] } };
				const postList = Array.isArray(auditJson?.data?.posts) ? auditJson.data.posts : [];
				setPosts(postList);
				if (postList[0]) setSelectedPostSlug(postList[0].slug);
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not load Visual Stories");
		} finally {
			setLoading(false);
		}
	}, []);

	React.useEffect(() => {
		void loadAll();
	}, [loadAll]);

	const activeSlide = draft.slides[activeSlideIndex] ?? draft.slides[0];
	const discoverCheck = React.useMemo(() => validateVisualStoryForDiscover(draft), [draft]);

	const updateSlide = (idx: number, patch: Partial<VisualStorySlide>) => {
		setDraft((prev) => ({
			...prev,
			slides: prev.slides.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
		}));
	};

	const addSlide = () => {
		if (draft.slides.length >= 20) return;
		const nextIdx = draft.slides.length;
		setDraft((prev) => ({
			...prev,
			slides: [...prev.slides, makeEmptySlide(nextIdx, `Slide ${nextIdx + 1}`)],
		}));
		setActiveSlideIndex(nextIdx);
	};

	const moveSlide = (idx: number, dir: -1 | 1) => {
		const target = idx + dir;
		if (target < 0 || target >= draft.slides.length) return;
		setDraft((prev) => {
			const copy = [...prev.slides];
			const [moved] = copy.splice(idx, 1);
			copy.splice(target, 0, moved);
			return { ...prev, slides: copy };
		});
		setActiveSlideIndex(target);
	};

	const removeSlide = (idx: number) => {
		if (draft.slides.length <= 1) return;
		setDraft((prev) => ({
			...prev,
			slides: prev.slides.filter((_, i) => i !== idx),
		}));
		setActiveSlideIndex((curr) => Math.max(0, Math.min(curr, draft.slides.length - 2)));
	};

	const uploadPortraitImage = async (target: "poster" | "slide", event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.currentTarget.files?.[0];
		event.currentTarget.value = "";
		if (!file) return;
		setUploadingTarget(target);
		setError("");
		setNotice("Optimizing 9:16 portrait image & uploading to Cloudflare R2 Media…");
		try {
			const { pngBase64 } = await generateStoryImageFromFile(file);
			const res = await apiFetch("/_emdash/api/plugins/mrkrn-studio/uploadStoryMedia", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ pngBase64 }),
			});
			const uploaded = await parseApiResponse<{ ok?: boolean; url?: string; code?: string }>(res, "Could not upload story image");
			if (!uploaded.ok || !uploaded.url) throw new Error(uploaded.code || "Upload failed");
			if (target === "poster") {
				setDraft((prev) => ({ ...prev, posterPortraitUrl: uploaded.url || "" }));
			} else {
				updateSlide(activeSlideIndex, {
					imageUrl: uploaded.url || "",
					imageAlt: activeSlide?.imageAlt || draft.title,
				});
			}
			setNotice("Uploaded portrait image to R2 Media Library!");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to upload story image.");
			setNotice("");
		} finally {
			setUploadingTarget("");
		}
	};

	const generateFromPost = () => {
		const post = posts.find((p) => p.slug === selectedPostSlug);
		if (!post) return;
		const sentences = (post.contentText || "")
			.split(/[.!?]+(?:\s+|$)/)
			.map((s) => s.trim())
			.filter((s) => s.length > 20);
		const cat = post.categories[0] || "Featured";
		const generatedSlides: VisualStorySlide[] = [
			{
				...makeEmptySlide(0, post.title.slice(0, 90)),
				kicker: cat,
				caption: (post.excerpt || sentences[0] || "").slice(0, 220),
				layout: "bottom-gradient",
			},
			{
				...makeEmptySlide(1, (post.headings[0] || "Key Context").slice(0, 90)),
				kicker: "01",
				caption: (sentences[0] || "").slice(0, 240),
				layout: "split-clean",
			},
			{
				...makeEmptySlide(2, (post.headings[1] || "Core Takeaway").slice(0, 90)),
				kicker: "02",
				caption: (sentences[1] || sentences[0] || "").slice(0, 240),
				layout: "center-spotlight",
			},
			{
				...makeEmptySlide(3, "Read the Full Deep Dive"),
				kicker: "Read Full Story",
				caption: "Tap below to open the complete analysis and references on MRKRN.",
				layout: "bottom-gradient",
				ctaLabel: "Read Full Article",
				ctaUrl: `/${post.slug}`,
			},
		];
		setDraft({
			slug: sanitizeStorySlug(`${post.slug}-story`),
			title: post.title.slice(0, 90),
			summary: (post.excerpt || sentences[0] || "").slice(0, 240),
			seoTitle: post.title.slice(0, 60),
			metaDescription: (post.excerpt || sentences[0] || "").slice(0, 160),
			focusKeyphrase: post.headings[0]?.slice(0, 80) || "",
			noindex: false,
			status: "draft",
			authorName: "MRKRN Editorial",
			category: cat.slice(0, 50),
			posterPortraitUrl: "",
			publishedAt: null,
			updatedAt: new Date().toISOString(),
			slides: generatedSlides,
		});
		setActiveSlideIndex(0);
		setNotice(`Generated 4-slide Visual Story draft from "${post.title}". Add a 9:16 Cover Poster & slide photos, then publish!`);
	};

	const saveStory = async () => {
		setSaving(true);
		setError("");
		setNotice("");
		try {
			const cleanDraft = normalizeVisualStory(draft);
			if (!cleanDraft) throw new Error("Enter a valid story title and slug (minimum 2 characters).");
			const res = await apiFetch("/_emdash/api/plugins/mrkrn-studio/saveVisualStory", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ story: cleanDraft }),
			});
			const parsed = await parseApiResponse<{ ok?: boolean; story?: VisualStory; code?: string }>(res, "Could not save Visual Story");
			if (!parsed.ok || !parsed.story) throw new Error(parsed.code || "Save failed");
			const savedStory = parsed.story;
			setDraft(savedStory);
			setStories((prev) => {
				const exists = prev.some((s) => s.slug === savedStory.slug);
				return exists ? prev.map((s) => (s.slug === savedStory.slug ? savedStory : s)) : [savedStory, ...prev];
			});
			setNotice(
				savedStory.status === "published"
					? `Published Visual Story at /visual-stories/${savedStory.slug} (synced to sitemap & Homepage Shelf).`
					: `Saved draft "${savedStory.title}".`,
			);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not save Visual Story.");
		} finally {
			setSaving(false);
		}
	};

	const deleteStory = async (slug: string) => {
		if (!window.confirm(`Delete Visual Story "/visual-stories/${slug}"?`)) return;
		setError("");
		try {
			const res = await apiFetch("/_emdash/api/plugins/mrkrn-studio/deleteVisualStory", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ slug }),
			});
			await parseApiResponse(res, "Could not delete Visual Story");
			const remaining = stories.filter((s) => s.slug !== slug);
			setStories(remaining);
			if (draft.slug === slug) {
				setDraft(remaining[0] ?? makeNewStory());
				setActiveSlideIndex(0);
			}
			setNotice(`Deleted story "${slug}".`);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not delete Visual Story.");
		}
	};

	return (
		<section className="space-y-5">
			<header className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<h1 className="text-2xl font-semibold">Visual Stories Studio</h1>
					<p className="text-sm text-kumo-muted">
						Build 9:16 full-screen Visual Stories served at <code>/visual-stories/&lt;slug&gt;</code> (media stored on Cloudflare R2, Discover &amp; sitemap synced).
					</p>
				</div>
				<div className="flex flex-wrap gap-2">
					<button
						type="button"
						className="rounded-md border px-3 py-1.5 text-xs font-semibold"
						onClick={() => {
							setDraft(makeNewStory());
							setActiveSlideIndex(0);
							setNotice("Started new Visual Story draft.");
						}}
					>
						+ New Visual Story
					</button>
					{draft.status === "published" && (
						<a
							href={`/visual-stories/${encodeURIComponent(draft.slug)}`}
							target="_blank"
							rel="noopener noreferrer"
							className="rounded-md border px-3 py-1.5 text-xs font-semibold"
						>
							Open Live Story ↗
						</a>
					)}
				</div>
			</header>

			{error && <div role="alert" className="rounded-lg border px-3 py-2 text-xs font-medium text-red-700">{error}</div>}
			{notice && <div role="status" className="rounded-lg border px-3 py-2 text-xs font-medium text-emerald-700">{notice}</div>}

			{loading ? (
				<p className="text-sm text-kumo-muted">Loading Visual Stories…</p>
			) : (
				<div className="grid gap-5 lg:grid-cols-12">
					<aside className="space-y-4 lg:col-span-4">
						<div className="space-y-3 rounded-xl border p-4">
							<h2 className="text-sm font-semibold">Stories ({stories.length})</h2>
							{stories.length === 0 ? (
								<p className="text-xs text-kumo-muted">No saved Visual Stories yet. Edit the draft or generate one from an article below.</p>
							) : (
								<ul className="space-y-2 max-h-64 overflow-y-auto pr-1">
									{stories.map((item) => {
										const active = item.slug === draft.slug;
										return (
											<li
												key={item.slug}
												className={active ? "rounded-lg border border-kumo-brand/50 bg-kumo-brand/5 p-2.5 text-xs" : "rounded-lg border p-2.5 text-xs"}
											>
												<div className="flex items-start justify-between gap-2">
													<button
														type="button"
														className="text-left font-semibold flex-1"
														onClick={() => {
															setDraft(item);
															setActiveSlideIndex(0);
															setNotice("");
														}}
													>
														{item.title}
													</button>
													<span className="rounded-full border px-1.5 py-0.5 text-[10px] uppercase">
														{item.status}
													</span>
												</div>
												<div className="mt-1 flex items-center justify-between text-kumo-muted">
													<code>/visual-stories/{item.slug}</code>
													<button type="button" className="text-red-700 hover:underline" onClick={() => void deleteStory(item.slug)}>
														Delete
													</button>
												</div>
											</li>
										);
									})}
								</ul>
							)}
						</div>

						{posts.length > 0 && (
							<div className="space-y-2.5 rounded-xl border p-4">
								<h2 className="text-sm font-semibold">1-Click Draft from Published Article</h2>
								<select
									className="w-full rounded-md border px-2.5 py-2 text-xs"
									value={selectedPostSlug}
									onChange={(e) => setSelectedPostSlug(e.currentTarget.value)}
								>
									{posts.map((p) => (
										<option key={p.slug} value={p.slug}>
											{p.title}
										</option>
									))}
								</select>
								<button type="button" className="w-full rounded-md border px-3 py-1.5 text-xs font-semibold" onClick={generateFromPost}>
									Generate 4-Slide Story Draft
								</button>
							</div>
						)}

						<div className="space-y-2.5 rounded-xl border p-4">
							<div className="flex items-center justify-between">
								<h2 className="text-sm font-semibold">Discover &amp; Format Readiness</h2>
								<span
									className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
									style={{
										background: discoverCheck.readyForDiscover ? "#15803d22" : "#dc262622",
										color: discoverCheck.readyForDiscover ? "#15803d" : "#b91c1c",
									}}
								>
									{discoverCheck.readyForDiscover ? "Ready" : `${discoverCheck.errors.length} Required`}
								</span>
							</div>
							<div className="text-xs text-kumo-muted">
								Slides: <strong>{draft.slides.length}/20</strong> · Total Swipe-Up Links: <strong>{discoverCheck.ctaCount}</strong>
							</div>
							{discoverCheck.errors.map((err, i) => (
								<div key={i} className="text-xs text-red-700">• {err}</div>
							))}
							{discoverCheck.warnings.map((warn, i) => (
								<div key={i} className="text-xs text-amber-700">• {warn}</div>
							))}
						</div>
					</aside>

					<div className="space-y-5 lg:col-span-8">
						<div className="space-y-3 rounded-xl border p-4">
							<h2 className="text-base font-semibold">Story Metadata &amp; Cover Poster (Cloudflare R2)</h2>
							<div className="grid gap-3 md:grid-cols-2">
								<label className="grid gap-1 text-sm">
									<span className="flex justify-between font-medium">
										<span>Story Title</span>
										<code className="text-xs">{draft.title.length}/90</code>
									</span>
									<input
										className="w-full rounded-md border px-3 py-2 text-sm"
										type="text"
										maxLength={90}
										value={draft.title}
										onChange={(e) => {
											const title = e.currentTarget.value;
											setDraft((p) => ({ ...p, title }));
										}}
									/>
								</label>
								<label className="grid gap-1 text-sm">
									<span className="font-medium">URL Slug (/visual-stories/&lt;slug&gt;)</span>
									<input
										className="w-full rounded-md border px-3 py-2 font-mono text-xs"
										type="text"
										maxLength={120}
										value={draft.slug}
										onChange={(e) => {
											const slug = sanitizeStorySlug(e.currentTarget.value);
											setDraft((p) => ({ ...p, slug }));
										}}
									/>
								</label>
								<label className="grid gap-1 text-sm">
									<span className="font-medium">Category</span>
									<input
										className="w-full rounded-md border px-3 py-2 text-sm"
										type="text"
										maxLength={50}
										value={draft.category}
										onChange={(e) => {
											const category = e.currentTarget.value;
											setDraft((p) => ({ ...p, category }));
										}}
									/>
								</label>
								<label className="grid gap-1 text-sm">
									<span className="font-medium">Status</span>
									<select
										className="w-full rounded-md border px-3 py-2 text-sm"
										value={draft.status}
										onChange={(e) => {
											const status = e.currentTarget.value === "published" ? "published" : "draft";
											setDraft((p) => ({ ...p, status }));
										}}
									>
										<option value="draft">Draft (hidden from public)</option>
										<option value="published">Published (live + sitemap + shelf)</option>
									</select>
								</label>
								<div className="grid gap-1 text-sm md:col-span-2">
									<span className="font-medium">Cover Poster Portrait Image (3:4 / 9:16 for Discover &amp; Homepage)</span>
									<div className="flex flex-wrap gap-2">
										<input
											className="min-w-0 flex-1 rounded-md border px-3 py-2 font-mono text-xs"
											type="text"
											placeholder="Upload portrait image to R2 or paste URL..."
											value={draft.posterPortraitUrl}
											onChange={(e) => {
												const posterPortraitUrl = e.currentTarget.value;
												setDraft((p) => ({ ...p, posterPortraitUrl }));
											}}
										/>
										<label className="inline-flex cursor-pointer items-center rounded-md border px-3 py-2 text-xs font-semibold">
											<span>{uploadingTarget === "poster" ? "Uploading…" : "Upload Poster to R2"}</span>
											<input
												type="file"
												className="sr-only"
												accept="image/png,image/jpeg,image/webp"
												disabled={Boolean(uploadingTarget)}
												onChange={(e) => void uploadPortraitImage("poster", e)}
											/>
										</label>
									</div>
								</div>
								<label className="grid gap-1 text-sm md:col-span-2">
									<span className="font-medium">Short Summary (Search &amp; Story Feed)</span>
									<input
										className="w-full rounded-md border px-3 py-2 text-sm"
										type="text"
										maxLength={240}
										value={draft.summary}
										onChange={(e) => {
											const summary = e.currentTarget.value;
											setDraft((p) => ({ ...p, summary }));
										}}
									/>
								</label>

								<div className="space-y-3 rounded-lg border p-3 md:col-span-2">
									<div className="flex flex-wrap items-center justify-between gap-2">
										<span className="text-xs font-semibold uppercase tracking-wider text-kumo-muted">
											Story SEO &amp; Social Metadata
										</span>
										<span className="text-xs text-kumo-muted">
											SERP Title: <code>{((draft.seoTitle ?? "") || draft.title).length}/60</code> · Meta:{" "}
											<code>{((draft.metaDescription ?? "") || draft.summary).length}/160</code>
										</span>
									</div>
									<div className="grid gap-3 md:grid-cols-2">
										<label className="grid gap-1 text-sm">
											<span className="font-medium">Custom SEO Title (blank = Story Title)</span>
											<input
												className="w-full rounded-md border px-3 py-2 text-sm"
												type="text"
												maxLength={90}
												placeholder={draft.title}
												value={draft.seoTitle ?? ""}
												onChange={(e) => {
													const seoTitle = e.currentTarget.value;
													setDraft((p) => ({ ...p, seoTitle }));
												}}
											/>
										</label>
										<label className="grid gap-1 text-sm">
											<span className="font-medium">Focus Keyphrase / Topic Tag</span>
											<input
												className="w-full rounded-md border px-3 py-2 text-sm"
												type="text"
												maxLength={80}
												placeholder="e.g. edge inference"
												value={draft.focusKeyphrase ?? ""}
												onChange={(e) => {
													const focusKeyphrase = e.currentTarget.value;
													setDraft((p) => ({ ...p, focusKeyphrase }));
												}}
											/>
										</label>
									</div>
									<label className="grid gap-1 text-sm">
										<span className="font-medium">Custom Meta Description (OG &amp; Search Snippet)</span>
										<textarea
											className="w-full rounded-md border px-3 py-2 text-sm"
											rows={2}
											maxLength={240}
											placeholder={draft.summary || "Write a concise search & social description (120–160 chars)..."}
											value={draft.metaDescription ?? ""}
											onChange={(e) => {
												const metaDescription = e.currentTarget.value;
												setDraft((p) => ({ ...p, metaDescription }));
											}}
										/>
									</label>
									<label className="flex items-start gap-2 text-xs">
										<input
											type="checkbox"
											className="mt-0.5"
											checked={Boolean(draft.noindex)}
											onChange={(e) => {
												const noindex = e.currentTarget.checked;
												setDraft((p) => ({ ...p, noindex }));
											}}
										/>
										<span>
											<strong className="font-semibold">Exclude Story from Search &amp; Sitemap (noindex)</strong>
											<span className="block text-kumo-muted">
												Adds noindex robots meta and omits this story from sitemap.xml and llms.txt.
											</span>
										</span>
									</label>
								</div>
							</div>
						</div>

						{activeSlide && (
							<div className="space-y-4 rounded-xl border p-4">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<h2 className="text-base font-semibold">Slides ({draft.slides.length}) — Active: Slide {activeSlideIndex + 1}</h2>
									<div className="flex flex-wrap gap-1.5 text-xs">
										<button type="button" className="rounded border px-2 py-1" onClick={() => moveSlide(activeSlideIndex, -1)} disabled={activeSlideIndex === 0}>← Move</button>
										<button type="button" className="rounded border px-2 py-1" onClick={() => moveSlide(activeSlideIndex, 1)} disabled={activeSlideIndex >= draft.slides.length - 1}>Move →</button>
										<button type="button" className="rounded border px-2 py-1 text-red-700" onClick={() => removeSlide(activeSlideIndex)} disabled={draft.slides.length <= 1}>Delete Slide</button>
										<button type="button" className="rounded border px-2.5 py-1 font-semibold" onClick={addSlide} disabled={draft.slides.length >= 20}>+ Add Slide</button>
									</div>
								</div>

								<div className="flex flex-wrap gap-1.5">
									{draft.slides.map((s, idx) => (
										<button
											key={s.id}
											type="button"
											onClick={() => setActiveSlideIndex(idx)}
											className={
												idx === activeSlideIndex
													? "rounded-md bg-kumo-brand px-2.5 py-1 text-xs font-semibold text-white"
													: "rounded-md border px-2.5 py-1 text-xs font-medium"
											}
										>
											{idx + 1}. {s.kicker || s.headline.slice(0, 12) || "Slide"}
										</button>
									))}
								</div>

								<div className="grid gap-4 md:grid-cols-12">
									<div className="space-y-3 md:col-span-7">
										<div className="grid gap-1 text-sm">
											<span className="font-medium">Slide Portrait Media (720×1280 R2 Upload)</span>
											<div className="flex flex-wrap gap-2">
												<input
													className="min-w-0 flex-1 rounded-md border px-3 py-2 font-mono text-xs"
													type="text"
													placeholder="Upload photo to R2 or paste HTTPS / /media URL..."
													value={activeSlide.imageUrl}
													onChange={(e) => updateSlide(activeSlideIndex, { imageUrl: e.currentTarget.value })}
												/>
												<label className="inline-flex cursor-pointer items-center rounded-md border px-3 py-2 text-xs font-semibold">
													<span>{uploadingTarget === "slide" ? "Uploading…" : "Upload Image"}</span>
													<input
														type="file"
														className="sr-only"
														accept="image/png,image/jpeg,image/webp"
														disabled={Boolean(uploadingTarget)}
														onChange={(e) => void uploadPortraitImage("slide", e)}
													/>
												</label>
											</div>
										</div>
										<div className="grid gap-3 sm:grid-cols-2">
											<label className="grid gap-1 text-sm">
												<span className="font-medium">Layout Style</span>
												<select
													className="w-full rounded-md border px-3 py-2 text-sm"
													value={activeSlide.layout}
													onChange={(e) => updateSlide(activeSlideIndex, { layout: e.currentTarget.value as StoryLayoutPreset })}
												>
													{STORY_LAYOUT_PRESETS.map((preset) => (
														<option key={preset} value={preset}>{preset}</option>
													))}
												</select>
											</label>
											<label className="grid gap-1 text-sm">
												<span className="font-medium">Kicker Pill</span>
												<input
													className="w-full rounded-md border px-3 py-2 text-sm"
													type="text"
													maxLength={36}
													value={activeSlide.kicker}
													onChange={(e) => updateSlide(activeSlideIndex, { kicker: e.currentTarget.value })}
												/>
											</label>
										</div>
										<label className="grid gap-1 text-sm">
											<span className="font-medium">Slide Headline (max 90 chars)</span>
											<input
												className="w-full rounded-md border px-3 py-2 text-sm"
												type="text"
												maxLength={90}
												value={activeSlide.headline}
												onChange={(e) => updateSlide(activeSlideIndex, { headline: e.currentTarget.value })}
											/>
										</label>
										<label className="grid gap-1 text-sm">
											<span className="flex justify-between font-medium">
												<span>Slide Caption</span>
												<code className="text-xs">{activeSlide.caption.length}/280</code>
											</span>
											<textarea
												className="w-full rounded-md border px-3 py-2 text-sm"
												rows={2}
												maxLength={280}
												value={activeSlide.caption}
												onChange={(e) => updateSlide(activeSlideIndex, { caption: e.currentTarget.value })}
											/>
										</label>
										<div className="grid gap-3 sm:grid-cols-2">
											<label className="grid gap-1 text-sm">
												<span className="font-medium">Swipe-Up CTA Label (max 1/slide)</span>
												<input
													className="w-full rounded-md border px-3 py-2 text-sm"
													type="text"
													maxLength={36}
													placeholder="Read Full Article"
													value={activeSlide.ctaLabel}
													onChange={(e) => updateSlide(activeSlideIndex, { ctaLabel: e.currentTarget.value })}
												/>
											</label>
											<label className="grid gap-1 text-sm">
												<span className="font-medium">Swipe-Up Destination URL</span>
												<input
													className="w-full rounded-md border px-3 py-2 font-mono text-xs"
													type="text"
													maxLength={320}
													placeholder="/article-slug or https://..."
													value={activeSlide.ctaUrl}
													onChange={(e) => updateSlide(activeSlideIndex, { ctaUrl: e.currentTarget.value })}
												/>
											</label>
										</div>
									</div>

									<div className="flex flex-col items-center justify-center rounded-xl border p-3 md:col-span-5">
										<div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-kumo-muted">9:16 Phone Preview</div>
										<div
											className="relative flex w-full max-w-[230px] flex-col justify-end overflow-hidden rounded-2xl border shadow-md"
											style={{
												aspectRatio: "9 / 16",
												background: activeSlide.imageUrl
													? `url("${activeSlide.imageUrl}") center/cover no-repeat`
													: `linear-gradient(160deg, ${activeSlide.bgColor} 0%, ${activeSlide.accentColor}66 100%)`,
											}}
										>
											<div
												className="grid gap-1.5 p-3 text-white"
												style={{ background: "linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.82) 45%)" }}
											>
												{activeSlide.kicker && (
													<span
														className="justify-self-start rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
														style={{ background: activeSlide.accentColor }}
													>
														{activeSlide.kicker}
													</span>
												)}
												<div className="text-sm font-extrabold leading-snug">{activeSlide.headline || "Headline"}</div>
												{activeSlide.caption && <div className="text-[11px] leading-relaxed text-white/90">{activeSlide.caption}</div>}
												{activeSlide.ctaUrl && (
													<div className="mt-1 rounded-full bg-white px-2.5 py-1 text-center text-[10px] font-bold text-slate-900">
														↑ {activeSlide.ctaLabel || "Read Full Story"}
													</div>
												)}
											</div>
										</div>
									</div>
								</div>
							</div>
						)}

						<div className="flex flex-wrap items-center gap-3">
							<button
								type="button"
								className="rounded-md bg-kumo-brand px-4 py-2 text-sm font-semibold text-white"
								disabled={saving}
								onClick={() => void saveStory()}
							>
								{saving ? "Saving…" : "Save Visual Story"}
							</button>
							<span className="text-xs text-kumo-muted">
								Target endpoint: <code>/visual-stories/{draft.slug}</code>
							</span>
						</div>
					</div>
				</div>
			)}
		</section>
	);
}

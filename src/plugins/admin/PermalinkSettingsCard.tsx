import * as React from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import {
	DEFAULT_PERMALINK_SETTINGS,
	PERMALINK_STRUCTURE_TAGS,
	formatCategoryPermalink,
	formatPostPermalink,
	formatTagPermalink,
	type PermalinkPreset,
	type PermalinkSettings,
	type PermalinkTrailingSlashMode,
} from "../../utils/permalinks.mjs";

const PRESET_DEFS: Array<{
	id: PermalinkPreset;
	label: string;
	pattern: string;
	hint: string;
}> = [
	{
		id: "post-name",
		label: "Post name (Recommended)",
		pattern: "/%postname%",
		hint: "Clean root-level article URLs ideal for modern publishing and SEO.",
	},
	{
		id: "day-and-name",
		label: "Day and name",
		pattern: "/%year%/%monthnum%/%day%/%postname%/",
		hint: "Full publication date prefix before the article slug.",
	},
	{
		id: "month-and-name",
		label: "Month and name",
		pattern: "/%year%/%monthnum%/%postname%/",
		hint: "Year and month archive structure before the article slug.",
	},
	{
		id: "archives",
		label: "Numeric archive",
		pattern: "/archives/%post_id%",
		hint: "Permanent archive prefix keyed by post identifier.",
	},
	{
		id: "plain",
		label: "Plain (Query ID)",
		pattern: "/?p=%post_id%",
		hint: "Minimal query-parameter permalink resolved at the site root.",
	},
	{
		id: "custom",
		label: "Custom Structure",
		pattern: "",
		hint: "Compose any path using available structure tags below.",
	},
];

const SAMPLE_POST = {
	id: "exploring-the-future",
	slug: "exploring-the-future",
	publishedAt: "2026-12-10T06:00:00.000Z",
	categorySlug: "technology",
	authorSlug: "editorial-team",
};

export function PermalinkSettingsCard({ siteOrigin }: { siteOrigin?: string }) {
	const [draft, setDraft] = React.useState<PermalinkSettings>(() => ({ ...DEFAULT_PERMALINK_SETTINGS }));
	const [saved, setSaved] = React.useState<PermalinkSettings>(() => ({ ...DEFAULT_PERMALINK_SETTINGS }));
	const [loading, setLoading] = React.useState(true);
	const [saving, setSaving] = React.useState(false);
	const [status, setStatus] = React.useState<{ type: "ok" | "error"; text: string } | null>(null);

	React.useEffect(() => {
		let active = true;
		apiFetch("/_emdash/api/plugins/mrkrn-studio/permalinkSettings")
			.then((res) => parseApiResponse<{ config?: PermalinkSettings }>(res, "Could not load permalink settings"))
			.then((payload) => {
				if (!active || !payload?.config) return;
				const next = { ...DEFAULT_PERMALINK_SETTINGS, ...payload.config };
				setDraft(next);
				setSaved(next);
			})
			.catch((err) => {
				if (!active) return;
				setStatus({
					type: "error",
					text: err instanceof Error ? err.message : "Could not load permalink settings",
				});
			})
			.finally(() => {
				if (active) setLoading(false);
			});
		return () => {
			active = false;
		};
	}, []);

	const origin = React.useMemo(() => {
		const raw = typeof siteOrigin === "string" ? siteOrigin.trim().replace(/\/+$/, "") : "";
		if (raw) return raw;
		if (typeof window !== "undefined") return window.location.origin;
		return "https://example.com";
	}, [siteOrigin]);

	const updateField = <K extends keyof PermalinkSettings>(key: K, val: PermalinkSettings[K]) => {
		setDraft((prev) => ({ ...prev, [key]: val }));
	};

	const toggleStructureTag = (tag: string) => {
		setDraft((prev) => {
			const base = prev.customStructure || "/%postname%/";
			const hasTag = base.includes(tag);
			let nextStruct: string;
			if (hasTag) {
				nextStruct = base.replace(tag, "").replace(/\/{2,}/g, "/");
				if (!nextStruct || nextStruct === "/") nextStruct = "/%postname%/";
			} else {
				const cleanBase = base.endsWith("/") ? base : `${base}/`;
				nextStruct = `${cleanBase}${tag}/`.replace(/\/{2,}/g, "/");
			}
			return { ...prev, preset: "custom", customStructure: nextStruct };
		});
	};

	const saveConfig = async (nextConfig: PermalinkSettings, okMessage: string) => {
		setSaving(true);
		setStatus(null);
		try {
			const res = await apiFetch("/_emdash/api/plugins/mrkrn-studio/savePermalinkSettings", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ config: nextConfig }),
			});
			const data = await parseApiResponse<{ ok?: boolean; config?: PermalinkSettings }>(
				res,
				"Failed to save permalink settings",
			);
			const synced = { ...DEFAULT_PERMALINK_SETTINGS, ...(data?.config || nextConfig) };
			setDraft(synced);
			setSaved(synced);
			setStatus({ type: "ok", text: okMessage });
		} catch (err) {
			setStatus({
				type: "error",
				text: err instanceof Error ? err.message : "Failed to save permalink settings",
			});
		} finally {
			setSaving(false);
		}
	};

	const isDirty = JSON.stringify(draft) !== JSON.stringify(saved);
	const samplePostUrl = `${origin}${formatPostPermalink(SAMPLE_POST, draft)}`;
	const sampleCatUrl = `${origin}${formatCategoryPermalink("ai-machine-learning", draft)}`;
	const sampleTagUrl = `${origin}${formatTagPermalink("machine-learning", draft)}`;

	return (
		<div className="space-y-4 rounded-xl border p-4">
			<div className="flex flex-wrap items-start justify-between gap-2">
				<div className="space-y-1">
					<h2 className="text-lg font-semibold">Permalink &amp; URL Structure Settings</h2>
					<p className="text-xs text-kumo-muted">
						Configure clean, SEO-friendly URL structures for published articles, categories, and tags, with automatic legacy URL redirects.
					</p>
				</div>
				{loading && <span className="text-xs text-kumo-muted">Loading…</span>}
			</div>

			{status && (
				<div
					role="status"
					className="rounded-lg border px-3 py-2 text-xs font-semibold"
					style={{
						background: status.type === "ok" ? "rgba(22, 163, 74, 0.1)" : "rgba(220, 38, 38, 0.1)",
						borderColor: status.type === "ok" ? "rgba(22, 163, 74, 0.35)" : "rgba(220, 38, 38, 0.35)",
						color: status.type === "ok" ? "#15803D" : "#B91C1C",
					}}
				>
					{status.text}
				</div>
			)}

			<div className="space-y-2">
				<span className="block text-sm font-medium">Common Settings</span>
				<div className="grid gap-2">
					{PRESET_DEFS.map((preset) => {
						const checked = draft.preset === preset.id;
						const exampleUrl = `${origin}${formatPostPermalink(SAMPLE_POST, {
							...draft,
							preset: preset.id,
						})}`;
						return (
							<label
								key={preset.id}
								className="flex flex-col gap-1.5 rounded-lg border px-3 py-2.5 text-sm md:flex-row md:items-center md:justify-between"
								style={
									checked
										? { borderColor: "var(--mrkrn-adm-accent, #FF4500)", background: "color-mix(in srgb, var(--mrkrn-adm-accent, #FF4500) 6%, transparent)" }
										: undefined
								}
							>
								<span className="flex items-start gap-2.5">
									<input
										type="radio"
										name="mrkrn-permalink-preset"
										value={preset.id}
										checked={checked}
										onChange={() => {
											setDraft((prev) => ({
												...prev,
												preset: preset.id,
												customStructure: preset.pattern || prev.customStructure,
											}));
										}}
										className="mt-1"
									/>
									<span>
										<strong className="block font-medium">{preset.label}</strong>
										<span className="block text-xs text-kumo-muted">{preset.hint}</span>
									</span>
								</span>
								<code className="break-all rounded border px-2 py-0.5 text-xs">{exampleUrl}</code>
							</label>
						);
					})}
				</div>
			</div>

			<div className="space-y-2 rounded-lg border p-3">
				<label className="grid gap-1 text-sm">
					<span className="font-medium">Custom Structure Pattern</span>
					<div className="flex flex-wrap items-center gap-2">
						<code className="text-xs text-kumo-muted">{origin}</code>
						<input
							type="text"
							aria-label="Custom Structure Pattern"
							className="min-w-[220px] flex-1 rounded-md border px-3 py-1.5 font-mono text-xs"
							maxLength={140}
							placeholder="/%year%/%monthnum%/%postname%/"
							value={draft.customStructure}
							onChange={(e) => {
								const nextPattern = e.currentTarget.value;
								setDraft((prev) => ({ ...prev, preset: "custom", customStructure: nextPattern }));
							}}
						/>
					</div>
				</label>
				<div className="space-y-1">
					<span className="block text-xs font-medium text-kumo-muted">Available Structure Tags (click to toggle)</span>
					<div className="flex flex-wrap gap-1.5">
						{PERMALINK_STRUCTURE_TAGS.map((tag) => {
							const active = draft.customStructure.includes(tag);
							return (
								<button
									key={tag}
									type="button"
									onClick={() => toggleStructureTag(tag)}
									className="rounded-md border px-2 py-1 font-mono text-xs"
									style={
										active
											? {
													background: "var(--mrkrn-adm-accent, #FF4500)",
													color: "#FFFFFF",
													borderColor: "var(--mrkrn-adm-accent, #FF4500)",
												}
											: undefined
									}
								>
									{tag}
								</button>
							);
						})}
					</div>
				</div>
			</div>

			<div className="grid gap-3 md:grid-cols-2">
				<label className="grid gap-1 text-sm">
					<span className="font-medium">Category Base (Optional)</span>
					<input
						type="text"
						className="w-full rounded-md border px-3 py-1.5 font-mono text-xs"
						maxLength={48}
						placeholder="category (leave blank for default)"
						value={draft.categoryBase}
						onChange={(e) => {
							const nextBase = e.currentTarget.value;
							updateField("categoryBase", nextBase);
						}}
					/>
					<span className="text-xs text-kumo-muted">Example: topics → /topics/ai-machine-learning</span>
				</label>
				<label className="grid gap-1 text-sm">
					<span className="font-medium">Tag Base (Optional)</span>
					<input
						type="text"
						className="w-full rounded-md border px-3 py-1.5 font-mono text-xs"
						maxLength={48}
						placeholder="tag (leave blank for default)"
						value={draft.tagBase}
						onChange={(e) => {
							const nextBase = e.currentTarget.value;
							updateField("tagBase", nextBase);
						}}
					/>
					<span className="text-xs text-kumo-muted">Example: labels → /labels/machine-learning</span>
				</label>
				<label className="grid gap-1 text-sm">
					<span className="font-medium">Trailing Slash Handling</span>
					<select
						aria-label="Trailing Slash Handling"
						className="w-full rounded-md border px-3 py-2"
						value={draft.trailingSlash}
						onChange={(e) => {
							const mode = e.currentTarget.value as PermalinkTrailingSlashMode;
							updateField("trailingSlash", mode);
						}}
					>
						<option value="preserve">Preserve Preset Style (Default)</option>
						<option value="never">No Trailing Slash (/article-slug)</option>
						<option value="always">Always Trailing Slash (/article-slug/)</option>
					</select>
				</label>
				<label className="flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm">
					<input
						type="checkbox"
						className="mt-1"
						checked={draft.redirectOldUrls}
						onChange={(e) => {
							const checked = e.currentTarget.checked;
							updateField("redirectOldUrls", checked);
						}}
					/>
					<span>
						<strong className="block font-medium">Automatically 301-redirect legacy URLs</strong>
						<span className="block text-xs text-kumo-muted">
							Redirects older post or taxonomy paths permanently to your active canonical structure.
						</span>
					</span>
				</label>
			</div>

			<div className="rounded-lg border p-3 text-xs">
				<strong className="mb-1.5 block text-sm">Live Canonical URL Preview</strong>
				<div className="grid gap-1 font-mono">
					<div>
						<span className="font-sans font-semibold text-kumo-muted">Article: </span>
						<span>{samplePostUrl}</span>
					</div>
					<div>
						<span className="font-sans font-semibold text-kumo-muted">Category: </span>
						<span>{sampleCatUrl}</span>
					</div>
					<div>
						<span className="font-sans font-semibold text-kumo-muted">Tag: </span>
						<span>{sampleTagUrl}</span>
					</div>
				</div>
			</div>

			<div className="flex flex-wrap items-center justify-end gap-2 pt-1">
				<button
					type="button"
					disabled={saving}
					onClick={() =>
						saveConfig({ ...DEFAULT_PERMALINK_SETTINGS }, "Reset permalink settings to default post-name structure.")
					}
					className="rounded-full border px-4 py-2 text-xs font-semibold"
				>
					Reset Permalinks to Default
				</button>
				<button
					type="button"
					disabled={saving}
					onClick={() => saveConfig(draft, "Saved permalink structure & URL settings.")}
					className="rounded-full px-5 py-2 text-xs font-bold text-white"
					style={{ background: "var(--mrkrn-adm-accent, #FF4500)" }}
				>
					{saving ? "Saving…" : isDirty ? "Save Permalinks *" : "Save Permalinks"}
				</button>
			</div>
		</div>
	);
}

import * as React from "react";
import type {
	BackupArchiveSummary,
	BackupScope,
	BackupValidationResult,
	CmsPlatformId,
	DuplicateStrategy,
	ExportFormat,
	ImportBatchResult,
	MigrationHistoryRecord,
	MigrationPreviewSummary,
} from "../../utils/migration/types";

type SubTabId = "import" | "export" | "backup-restore" | "history";

interface CatalogResponse {
	ok: boolean;
	site?: { title?: string; tagline?: string; url?: string };
	counts?: {
		posts: number;
		pages: number;
		categories: number;
		tags: number;
		authors: number;
		comments: number;
		media: number;
		redirects: number;
		menus: number;
		visualStories: number;
	};
	selectable?: {
		posts: Array<{ slug: string; title: string; status: string }>;
		pages: Array<{ slug: string; title: string; status: string }>;
		categories: Array<{ slug: string; label: string }>;
		tags: Array<{ slug: string; label: string }>;
	};
	backups?: BackupArchiveSummary[];
	history?: MigrationHistoryRecord[];
	error?: string;
}

const PLATFORM_OPTIONS: Array<{ id: CmsPlatformId; label: string; accept: string; hint: string }> = [
	{ id: "auto", label: "Auto-Detect CMS Format", accept: ".json,.xml,.csv,.html,.htm,.zip,.emdash", hint: "Automatically detects EmDash (backup/export/seed), WordPress WXR, Blogger Atom, Ghost, Medium, Substack, or Generic JSON/XML/CSV/ZIP." },
	{ id: "emdash", label: "EmDash Native (emdash-backup / Export / Seed)", accept: ".json,.zip,.emdash", hint: "Preserves posts, pages, Portable Text, taxonomies, bylines, comments, media, SEO, redirects, menus, and settings." },
	{ id: "wordpress", label: "WordPress (WXR .xml / JSON / ZIP)", accept: ".xml,.json,.zip", hint: "Imports posts, pages, categories/tags, authors, threaded comments, featured images, and Yoast/RankMath SEO meta." },
	{ id: "blogger", label: "Blogger / Blogspot (Atom .xml / JSON)", accept: ".xml,.json", hint: "Imports posts, standalone pages, labels as tags, authors, threaded comments, and post dates." },
	{ id: "ghost", label: "Ghost CMS (JSON / ZIP Export)", accept: ".json,.zip", hint: "Imports Ghost posts/pages, HTML/Lexical/Mobiledoc bodies, tags, authors, SEO meta, and content/images." },
	{ id: "medium", label: "Medium (Export .zip / .html)", accept: ".zip,.html,.htm", hint: "Imports Medium posts/*.html, canonical slugs, publication dates, tags, author attribution, and images." },
	{ id: "substack", label: "Substack (Export .zip / posts.csv)", accept: ".zip,.csv,.html", hint: "Imports Substack posts.csv + posts/*.html, newsletters/podcasts, publication dates, subtitles, and media." },
	{ id: "generic", label: "Generic CMS (JSON / XML / CSV / ZIP)", accept: ".json,.xml,.csv,.zip", hint: "Flexible importer for custom JSON arrays, RSS/Atom XML feeds, RFC-4180 CSV tables, or ZIP bundles." },
];

const EXPORT_FORMATS: Array<{ id: ExportFormat; label: string; desc: string }> = [
	{ id: "emdash-json", label: "EmDash Native Export (.json)", desc: "Complete EmDash portable JSON with manifest, Portable Text blocks, SEO, taxonomies, comments & settings." },
	{ id: "emdash-zip", label: "EmDash Native Package (.zip)", desc: "Native EmDash manifest + JSON files + bundled media files from R2 storage." },
	{ id: "json", label: "Generic CMS JSON (.json)", desc: "Portable JSON bundle compatible with third-party CMS tools and scripts." },
	{ id: "xml", label: "WordPress-Compatible XML (.xml)", desc: "WXR 1.2 XML containing posts, pages, categories, tags, authors, comments & SEO postmeta." },
	{ id: "zip", label: "Portable Full Export Bundle (.zip)", desc: "ZIP package containing manifest.json, emdash-export.json, export.xml, and media binaries." },
];

const BACKUP_SCOPES: Array<{ id: BackupScope; label: string; desc: string }> = [
	{ id: "full-backup", label: "Full Website Backup", desc: "All database tables (posts, pages, taxonomies, comments, SEO, users/bylines, plugin storage, MRKRN settings) + R2 media files + SHA-256 integrity manifest." },
	{ id: "database-backup", label: "Database Backup", desc: "Logical dump of all EmDash & MRKRN D1 database tables (excluding transient secrets/tokens)." },
	{ id: "media-backup", label: "Media & Uploaded Files Backup", desc: "Media catalog metadata plus actual binary assets from R2 storage." },
	{ id: "content-backup", label: "Content-Only Backup", desc: "Posts, pages, categories, tags, authors, comments, visual stories, and media references." },
	{ id: "settings-backup", label: "Settings & Customization Backup", desc: "Site Identity, MRKRN Studio appearance/theme/typography/homepage settings, menus, and redirects." },
];

function formatBytes(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function triggerBlobDownload(blob: Blob, filename: string) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function BackupMigrationPage() {
	const [subTab, setSubTab] = React.useState<SubTabId>("import");
	const [catalog, setCatalog] = React.useState<CatalogResponse | null>(null);
	const [loading, setLoading] = React.useState(true);
	const [error, setError] = React.useState("");
	const [notice, setNotice] = React.useState("");

	// Import state
	const [platform, setPlatform] = React.useState<CmsPlatformId>("auto");
	const [importFile, setImportFile] = React.useState<File | null>(null);
	const [previewing, setPreviewing] = React.useState(false);
	const [preview, setPreview] = React.useState<MigrationPreviewSummary | null>(null);
	const [duplicateStrategy, setDuplicateStrategy] = React.useState<DuplicateStrategy>("skip");
	const [batchSize, setBatchSize] = React.useState(20);
	const [importOpts, setImportOpts] = React.useState({
		createPreImportBackup: true,
		importPosts: true,
		importPages: true,
		importCategoriesAndTags: true,
		importAuthors: true,
		importComments: true,
		importMedia: true,
		importSeoAndCustomFields: true,
		importSettings: false,
		preserveDates: true,
		preserveSlugs: true,
		fetchRemoteMedia: false,
	});
	const [importing, setImporting] = React.useState(false);
	const [importProgress, setImportProgress] = React.useState<{ processed: number; total: number; batch: number } | null>(null);
	const [importResult, setImportResult] = React.useState<ImportBatchResult | null>(null);

	// Export state
	const [exportFormat, setExportFormat] = React.useState<ExportFormat>("emdash-json");
	const [exportOpts, setExportOpts] = React.useState({
		includePosts: true,
		includePages: true,
		includeCategories: true,
		includeTags: true,
		includeMedia: true,
		includeComments: true,
		includeSettings: true,
	});
	const [useGranularSelection, setUseGranularSelection] = React.useState(false);
	const [selectedPostSlugs, setSelectedPostSlugs] = React.useState<string[]>([]);
	const [selectedPageSlugs, setSelectedPageSlugs] = React.useState<string[]>([]);
	const [selectedCategorySlugs, setSelectedCategorySlugs] = React.useState<string[]>([]);
	const [selectedTagSlugs, setSelectedTagSlugs] = React.useState<string[]>([]);
	const [exporting, setExporting] = React.useState(false);

	// Backup & Restore state
	const [backupScope, setBackupScope] = React.useState<BackupScope>("full-backup");
	const [backupFormat, setBackupFormat] = React.useState<"zip" | "json" | "emdash-backup">("zip");
	const [saveToServer, setSaveToServer] = React.useState(true);
	const [downloadLocally, setDownloadLocally] = React.useState(true);
	const [creatingBackup, setCreatingBackup] = React.useState(false);

	const [restoreFile, setRestoreFile] = React.useState<File | null>(null);
	const [selectedServerBackup, setSelectedServerBackup] = React.useState("");
	const [validatingRestore, setValidatingRestore] = React.useState(false);
	const [validation, setValidation] = React.useState<BackupValidationResult | null>(null);
	const [confirmOverwrite, setConfirmOverwrite] = React.useState(false);
	const [confirmHint, setConfirmHint] = React.useState("");
	const [restoring, setRestoring] = React.useState(false);
	const [restoreMessage, setRestoreMessage] = React.useState("");
	const [clearingHistory, setClearingHistory] = React.useState(false);
	const [confirmClearHistory, setConfirmClearHistory] = React.useState(false);
	const restoreBoxRef = React.useRef<HTMLDivElement | null>(null);

	const loadCatalog = React.useCallback(async () => {
		setLoading(true);
		try {
			const res = await fetch("/api/migration/catalog", { credentials: "same-origin" });
			const json = (await res.json()) as CatalogResponse;
			if (!res.ok || !json.ok) {
				throw new Error(json.error || "Could not load Backup & Migration catalog.");
			}
			setCatalog(json);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not load catalog.");
		} finally {
			setLoading(false);
		}
	}, []);

	React.useEffect(() => {
		void loadCatalog();
	}, [loadCatalog]);

	const toggleSlug = (list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>, slug: string) => {
		setList(list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug]);
	};

	const runPreview = async () => {
		if (!importFile) return;
		setPreviewing(true);
		setError("");
		setNotice("");
		setImportResult(null);
		try {
			const fd = new FormData();
			fd.append("file", importFile);
			fd.append("platform", platform);
			const res = await fetch("/api/migration/preview", {
				method: "POST",
				credentials: "same-origin",
				body: fd,
			});
			const data = (await res.json()) as { ok: boolean; preview?: MigrationPreviewSummary; error?: string };
			if (!res.ok || !data.ok || !data.preview) {
				throw new Error(data.error || "Migration preview failed.");
			}
			setPreview(data.preview);
			setNotice(`Detected ${data.preview.detectedPlatform.toUpperCase()} (${data.preview.sourceFormat}). Ready to review duplicates & start batch import.`);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not preview migration file.");
		} finally {
			setPreviewing(false);
		}
	};

	const runBatchImport = async () => {
		if (!importFile) return;
		setImporting(true);
		setError("");
		setNotice("");
		setImportResult(null);

		const totals: ImportBatchResult["counts"] = {
			authorsCreated: 0,
			termsCreated: 0,
			mediaImported: 0,
			postsCreated: 0,
			postsUpdated: 0,
			postsMerged: 0,
			postsSkipped: 0,
			pagesCreated: 0,
			pagesUpdated: 0,
			pagesMerged: 0,
			pagesSkipped: 0,
			commentsCreated: 0,
			redirectsCreated: 0,
			settingsUpdated: 0,
		};
		const allWarnings: string[] = [];
		const allErrors: string[] = [];
		let offset = 0;
		let batch = 1;
		let preImportBackupName: string | undefined;
		let totalEntries = preview ? preview.counts.posts + preview.counts.pages : 0;

		try {
			while (true) {
				const fd = new FormData();
				fd.append("file", importFile);
				fd.append(
					"options",
					JSON.stringify({
						platform,
						duplicateStrategy,
						offset,
						batchSize,
						...importOpts,
					}),
				);
				const res = await fetch("/api/migration/import", {
					method: "POST",
					credentials: "same-origin",
					body: fd,
				});
				const data = (await res.json()) as ImportBatchResult & { error?: string };
				if (!res.ok) throw new Error(data.error || "Batch import failed.");

				if (data.preImportBackupName) preImportBackupName = data.preImportBackupName;
				totalEntries = data.totalEntries;
				setImportProgress({ processed: data.processedEntries, total: data.totalEntries, batch });

				(Object.keys(totals) as Array<keyof typeof totals>).forEach((k) => {
					totals[k] += data.counts[k] ?? 0;
				});
				allWarnings.push(...(data.warnings ?? []));
				allErrors.push(...(data.errors ?? []));

				if (data.done || data.nextOffset <= offset) {
					setImportResult({
						ok: allErrors.length === 0,
						done: true,
						nextOffset: data.nextOffset,
						totalEntries,
						processedEntries: totalEntries,
						preImportBackupName,
						counts: totals,
						warnings: allWarnings,
						errors: allErrors,
					});
					break;
				}
				offset = data.nextOffset;
				batch++;
			}
			setNotice(
				`Migration finished: ${totals.postsCreated} new / ${totals.postsUpdated} replaced / ${totals.postsMerged} merged / ${totals.postsSkipped} skipped posts, ${totals.pagesCreated + totals.pagesUpdated} pages, ${totals.commentsCreated} comments, ${totals.mediaImported} media.`,
			);
			await loadCatalog();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Migration import failed.");
		} finally {
			setImporting(false);
		}
	};

	const runExport = async () => {
		setExporting(true);
		setError("");
		setNotice("");
		try {
			const res = await fetch("/api/migration/export", {
				method: "POST",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json", "X-MRKRN-Request": "1" },
				body: JSON.stringify({
					format: exportFormat,
					...exportOpts,
					...(useGranularSelection
						? {
								selectedPostSlugs,
								selectedPageSlugs,
								selectedCategorySlugs,
								selectedTagSlugs,
							}
						: {}),
				}),
			});
			if (!res.ok) {
				const errJson = (await res.json().catch(() => ({}))) as { error?: string };
				throw new Error(errJson.error || "Content export failed.");
			}
			const disp = res.headers.get("Content-Disposition") || "";
			const fnMatch = /filename="([^"]+)"/.exec(disp);
			const ext = exportFormat.includes("zip") ? "zip" : exportFormat === "xml" ? "xml" : "json";
			const filename = fnMatch?.[1] || `mrkrn-export.${ext}`;
			const blob = await res.blob();
			triggerBlobDownload(blob, filename);
			setNotice(`Downloaded content export: ${filename}`);
			await loadCatalog();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Export failed.");
		} finally {
			setExporting(false);
		}
	};

	const runCreateBackup = async () => {
		setCreatingBackup(true);
		setError("");
		setNotice("");
		try {
			const res = await fetch("/api/migration/backup", {
				method: "POST",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json", "X-MRKRN-Request": "1" },
				body: JSON.stringify({
					scope: backupScope,
					format: backupFormat,
					saveToArchive: saveToServer,
					download: downloadLocally,
				}),
			});
			if (!res.ok) {
				const errJson = (await res.json().catch(() => ({}))) as { error?: string };
				throw new Error(errJson.error || "Backup creation failed.");
			}
			if (downloadLocally) {
				const disp = res.headers.get("Content-Disposition") || "";
				const fnMatch = /filename="([^"]+)"/.exec(disp);
				const filename = fnMatch?.[1] || `mrkrn-${backupScope}.${backupFormat}`;
				const blob = await res.blob();
				triggerBlobDownload(blob, filename);
				setNotice(`Created & downloaded backup: ${filename}`);
			} else {
				const data = (await res.json()) as { archive?: BackupArchiveSummary };
				setNotice(`Saved server backup archive: ${data.archive?.name || backupScope}`);
			}
			await loadCatalog();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Backup failed.");
		} finally {
			setCreatingBackup(false);
		}
	};

	const validateRestoreTarget = async (serverName?: string, file?: File | null) => {
		setValidatingRestore(true);
		setError("");
		setRestoreMessage("");
		setConfirmHint("");
		setValidation(null);
		setConfirmOverwrite(false);
		setTimeout(() => restoreBoxRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
		try {
			let res: Response;
			if (serverName) {
				setSelectedServerBackup(serverName);
				setRestoreFile(null);
				res = await fetch("/api/migration/validate-backup", {
					method: "POST",
					credentials: "same-origin",
					headers: { "Content-Type": "application/json", "X-MRKRN-Request": "1" },
					body: JSON.stringify({ backupName: serverName }),
				});
			} else if (file) {
				setSelectedServerBackup("");
				const fd = new FormData();
				fd.append("file", file);
				res = await fetch("/api/migration/validate-backup", {
					method: "POST",
					credentials: "same-origin",
					body: fd,
				});
			} else {
				return;
			}
			const data = (await res.json()) as { validation?: BackupValidationResult; error?: string };
			if (!data.validation) throw new Error(data.error || "Validation failed.");
			setValidation(data.validation);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Backup validation failed.");
		} finally {
			setValidatingRestore(false);
		}
	};

	const executeRestore = async () => {
		if (!confirmOverwrite) {
			setConfirmHint("Please tick the confirmation checkbox above, then click OK — Confirm & Restore Backup.");
			return;
		}
		setConfirmHint("");
		setRestoring(true);
		setError("");
		setRestoreMessage("");
		try {
			let res: Response;
			if (selectedServerBackup) {
				res = await fetch("/api/migration/restore", {
					method: "POST",
					credentials: "same-origin",
					headers: { "Content-Type": "application/json", "X-MRKRN-Request": "1" },
					body: JSON.stringify({ backupName: selectedServerBackup, confirmOverwrite: true }),
				});
			} else if (restoreFile) {
				const fd = new FormData();
				fd.append("file", restoreFile);
				fd.append("confirmOverwrite", "true");
				res = await fetch("/api/migration/restore", {
					method: "POST",
					credentials: "same-origin",
					body: fd,
				});
			} else {
				return;
			}
			const data = (await res.json()) as {
				ok: boolean;
				rolledBack?: boolean;
				preRestoreBackupName?: string | null;
				restoredRows?: number;
				restoredMediaFiles?: number;
				message?: string;
				error?: string;
			};
			if (!res.ok || !data.ok) {
				setRestoreMessage(data.message || data.error || "Restore failed.");
				if (data.rolledBack) {
					setError(data.message || "Restore failed and was automatically rolled back.");
				} else {
					setError(data.message || data.error || "Restore failed.");
				}
			} else {
				setRestoreMessage(
					`${data.message} Restored ${data.restoredRows ?? 0} database rows and ${data.restoredMediaFiles ?? 0} media files. Auto safety backup: ${data.preRestoreBackupName || "captured"}.`,
				);
				setNotice("Restore completed cleanly. Automatic pre-restore safety snapshot saved.");
				setConfirmOverwrite(false);
				await loadCatalog();
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : "Restore failed.");
		} finally {
			setRestoring(false);
		}
	};

	const deleteServerBackup = async (name: string) => {
		if (typeof window !== "undefined" && !window.confirm(`Delete stored backup archive "${name}"?`)) return;
		setError("");
		try {
			const res = await fetch("/api/migration/backup-delete", {
				method: "POST",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json", "X-MRKRN-Request": "1" },
				body: JSON.stringify({ name, confirmed: true }),
			});
			const data = (await res.json()) as { ok: boolean; error?: string };
			if (!res.ok || !data.ok) throw new Error(data.error || "Delete failed.");
			setNotice(`Deleted backup archive: ${name}`);
			await loadCatalog();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Delete failed.");
		}
	};

	const clearAuditHistory = async (id?: string) => {
		setClearingHistory(true);
		setError("");
		setNotice("");
		try {
			const res = await fetch("/api/migration/history-clear", {
				method: "POST",
				credentials: "same-origin",
				headers: { "Content-Type": "application/json", "X-MRKRN-Request": "1" },
				body: JSON.stringify({ confirmed: true, ...(id ? { id } : {}) }),
			});
			const data = (await res.json()) as { ok: boolean; error?: string };
			if (!res.ok || !data.ok) throw new Error(data.error || "Could not clear migration history.");
			setConfirmClearHistory(false);
			setNotice(id ? "Removed selected history entry." : "Cleared all import, export, backup, restore & rollback history.");
			await loadCatalog();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not clear migration history.");
		} finally {
			setClearingHistory(false);
		}
	};

	const activePlatformMeta = PLATFORM_OPTIONS.find((p) => p.id === platform) ?? PLATFORM_OPTIONS[0];

	return (
		<section className="space-y-5">
			<header className="space-y-1.5">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<h2 className="text-xl font-semibold">Universal CMS Import, Export, Backup &amp; Restore</h2>
					<span className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium text-kumo-muted">
						EmDash · WordPress · Blogger · Ghost · Medium · Substack · Generic
					</span>
				</div>
				<p className="text-sm text-kumo-muted">
					Migrate content across platforms, export selective EmDash/WXR/ZIP packages with manifests, create full-system or scoped backups, validate SHA-256 integrity, and restore safely with automatic pre-restore snapshots and rollback.
				</p>
			</header>

			{catalog?.counts && (
				<div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
					{[
						{ label: "Posts", value: catalog.counts.posts },
						{ label: "Pages", value: catalog.counts.pages },
						{ label: "Categories / Tags", value: `${catalog.counts.categories} / ${catalog.counts.tags}` },
						{ label: "Authors & Comments", value: `${catalog.counts.authors} / ${catalog.counts.comments}` },
						{ label: "Media & Stories", value: `${catalog.counts.media} / ${catalog.counts.visualStories}` },
						{ label: "Saved Backups", value: catalog.backups?.length ?? 0 },
					].map((stat) => (
						<div key={stat.label} className="rounded-lg border p-2.5">
							<div className="text-[11px] text-kumo-muted">{stat.label}</div>
							<div className="text-base font-semibold">{stat.value}</div>
						</div>
					))}
				</div>
			)}

			<div className="flex flex-wrap gap-2 rounded-xl border p-2" role="tablist" aria-label="Backup & Migration Sections">
				{([
					{ id: "import", label: "Import & Migrate" },
					{ id: "export", label: "Export Center" },
					{ id: "backup-restore", label: "Backup & Restore" },
					{ id: "history", label: `Migration History (${catalog?.history?.length ?? 0})` },
				] as const).map((tab) => {
					const active = subTab === tab.id;
					return (
						<button
							key={tab.id}
							type="button"
							role="tab"
							aria-selected={active}
							onClick={() => {
								setSubTab(tab.id);
								setError("");
								setNotice("");
							}}
							className={
								active
									? "rounded-lg bg-kumo-brand px-3 py-1.5 text-xs font-semibold text-white"
									: "rounded-lg border border-transparent px-3 py-1.5 text-xs font-medium text-kumo-muted hover:border-current/15"
							}
						>
							{tab.label}
						</button>
					);
				})}
			</div>

			{error && <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-600">{error}</div>}
			{notice && <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700">{notice}</div>}

			{loading && !catalog ? (
				<p className="text-sm text-kumo-muted">Loading migration catalog…</p>
			) : (
				<>
					{/* 1. IMPORT & MIGRATE */}
					{subTab === "import" && (
						<div className="space-y-4">
							<div className="grid gap-4 rounded-xl border p-4 md:grid-cols-2">
								<label className="grid gap-1.5 text-sm">
									<span className="font-medium">Source CMS Platform</span>
									<select
										className="rounded-md border px-3 py-2"
										value={platform}
										onChange={(e) => {
											setPlatform(e.currentTarget.value as CmsPlatformId);
											setPreview(null);
											setImportResult(null);
										}}
									>
										{PLATFORM_OPTIONS.map((opt) => (
											<option key={opt.id} value={opt.id}>
												{opt.label}
											</option>
										))}
									</select>
									<span className="text-xs text-kumo-muted">{activePlatformMeta.hint}</span>
								</label>

								<div className="grid gap-1.5 text-sm">
									<span className="font-medium">Upload Export Archive (.json, .xml, .csv, .html, .zip)</span>
									<input
										type="file"
										accept={activePlatformMeta.accept}
										className="rounded-md border px-3 py-1.5 text-xs"
										onChange={(e) => {
											const f = e.currentTarget.files?.[0] ?? null;
											setImportFile(f);
											setPreview(null);
											setImportResult(null);
										}}
									/>
									<div className="flex flex-wrap items-center gap-2 pt-1">
										<button
											type="button"
											disabled={!importFile || previewing || importing}
											onClick={() => void runPreview()}
											className="rounded-md border px-3 py-1.5 text-xs font-semibold hover:bg-black/5 disabled:opacity-50"
										>
											{previewing ? "Analyzing File…" : "1. Analyze & Preview Migration"}
										</button>
										{importFile && (
											<span className="text-xs text-kumo-muted">
												{importFile.name} ({formatBytes(importFile.size)})
											</span>
										)}
									</div>
								</div>
							</div>

							{preview && (
								<div className="space-y-4 rounded-xl border p-4">
									<div className="flex flex-wrap items-center justify-between gap-2">
										<div>
											<h3 className="text-base font-semibold">
												Migration Preview — {preview.detectedPlatform.toUpperCase()} ({preview.sourceFormat})
											</h3>
											<p className="text-xs text-kumo-muted">
												Source site: <strong>{preview.sourceSite.title}</strong> {preview.sourceSite.url ? `(${preview.sourceSite.url})` : ""}
												{preview.integrityValid !== null && (
													<> · SHA-256 Integrity: <strong>{preview.integrityValid ? "Verified ✓" : "Mismatch ✗"}</strong></>
												)}
											</p>
										</div>
										<span className="rounded-full border px-2.5 py-0.5 text-xs font-medium">
											{preview.duplicates.length} duplicate{preview.duplicates.length === 1 ? "" : "s"} detected
										</span>
									</div>

									<div className="grid gap-2 sm:grid-cols-4 lg:grid-cols-8">
										{[
											["Posts", preview.counts.posts],
											["Pages", preview.counts.pages],
											["Categories", preview.counts.categories],
											["Tags", preview.counts.tags],
											["Authors", preview.counts.authors],
											["Comments", preview.counts.comments],
											["Media", preview.counts.media],
											["SEO / Menus", `${preview.counts.redirects}r / ${preview.counts.menus}m`],
										].map(([k, v]) => (
											<div key={String(k)} className="rounded border p-2 text-center">
												<div className="text-[11px] text-kumo-muted">{k}</div>
												<div className="text-sm font-semibold">{v}</div>
											</div>
										))}
									</div>

									{preview.warnings.length > 0 && (
										<div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800">
											<strong>Warnings:</strong> {preview.warnings.join(" · ")}
										</div>
									)}

									{preview.duplicates.length > 0 && (
										<div className="space-y-2 rounded-lg border p-3">
											<div className="text-xs font-semibold">Duplicate Content Resolution ({preview.duplicates.length} matches)</div>
											<div className="flex flex-wrap gap-3 text-xs">
												{([
													{ id: "skip", label: "Skip duplicates (Keep existing untouched)" },
													{ id: "replace", label: "Replace existing (Overwrite title, body, dates, terms)" },
													{ id: "merge", label: "Merge (Keep existing content, fill missing excerpts/images & add new terms)" },
												] as const).map((opt) => (
													<label key={opt.id} className="inline-flex items-center gap-1.5 font-medium">
														<input
															type="radio"
															name="duplicateStrategy"
															checked={duplicateStrategy === opt.id}
															onChange={() => setDuplicateStrategy(opt.id)}
														/>
														<span>{opt.label}</span>
													</label>
												))}
											</div>
											<div className="max-h-36 overflow-auto text-xs">
												<table className="w-full text-left">
													<thead>
														<tr className="border-b text-kumo-muted">
															<th className="py-1 pr-2">Collection</th>
															<th className="py-1 pr-2">Incoming Slug / Title</th>
															<th className="py-1 pr-2">Match Reason</th>
															<th className="py-1">Existing Status</th>
														</tr>
													</thead>
													<tbody>
														{preview.duplicates.slice(0, 20).map((d) => (
															<tr key={`${d.collection}-${d.slug}`} className="border-b/40">
																<td className="py-1 pr-2">{d.collection}</td>
																<td className="py-1 pr-2"><code>/{d.slug}</code> — {d.title}</td>
																<td className="py-1 pr-2">{d.matchReason}</td>
																<td className="py-1">{d.existingStatus}</td>
															</tr>
														))}
													</tbody>
												</table>
											</div>
										</div>
									)}

									<div className="max-h-48 overflow-auto rounded-lg border p-3 text-xs">
										<div className="mb-1.5 font-semibold">Sample Items Preview (first {preview.sampleItems.length})</div>
										<table className="w-full text-left">
											<thead>
												<tr className="border-b text-kumo-muted">
													<th className="py-1 pr-2">Type</th>
													<th className="py-1 pr-2">Title</th>
													<th className="py-1 pr-2">Slug</th>
													<th className="py-1 pr-2">Status</th>
													<th className="py-1 pr-2">Date</th>
													<th className="py-1">SEO / Terms / Media</th>
												</tr>
											</thead>
											<tbody>
												{preview.sampleItems.map((row) => (
													<tr key={`${row.collection}:${row.slug}`} className="border-b/40">
														<td className="py-1 pr-2">{row.collection}</td>
														<td className="py-1 pr-2 font-medium">{row.title}</td>
														<td className="py-1 pr-2"><code>/{row.slug}</code></td>
														<td className="py-1 pr-2">{row.status}</td>
														<td className="py-1 pr-2">{row.publishedAt ? row.publishedAt.slice(0, 10) : "—"}</td>
														<td className="py-1">
															{row.categoriesCount}c / {row.tagsCount}t · {row.hasSeo ? "SEO✓" : "—"} · {row.hasFeaturedImage ? "Img✓" : "—"}
															{row.isDuplicate ? " · [DUP]" : ""}
														</td>
													</tr>
												))}
											</tbody>
										</table>
									</div>

									<div className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
										{([
											["importPosts", "Import posts & articles"],
											["importPages", "Import pages"],
											["importCategoriesAndTags", "Import categories & tags"],
											["importAuthors", "Import authors & bylines"],
											["importComments", "Import comments (with threading)"],
											["importMedia", "Import featured images & ZIP media"],
											["importSeoAndCustomFields", "Import SEO meta & keyphrases"],
											["preserveDates", "Preserve original publication dates"],
											["preserveSlugs", "Preserve original URLs / slugs & internal links"],
											["createPreImportBackup", "Create automatic safety backup before import"],
											["fetchRemoteMedia", "Download external HTTPS featured images into R2"],
											["importSettings", "Import compatible site/theme settings"],
										] as const).map(([key, label]) => (
											<label key={key} className="inline-flex items-center gap-2">
												<input
													type="checkbox"
													checked={importOpts[key]}
													onChange={(e) => {
														const checked = e.currentTarget.checked;
														setImportOpts((prev) => ({ ...prev, [key]: checked }));
													}}
												/>
												<span>{label}</span>
											</label>
										))}
									</div>

									<div className="flex flex-wrap items-center justify-between gap-3">
										<label className="inline-flex items-center gap-2 text-xs">
											<span>Batch Size:</span>
											<select
												className="rounded border px-2 py-1"
												value={batchSize}
												onChange={(e) => setBatchSize(Number(e.currentTarget.value))}
											>
												{[10, 20, 35, 50].map((n) => (
													<option key={n} value={n}>{n} entries / batch</option>
												))}
											</select>
										</label>

										<button
											type="button"
											disabled={importing}
											onClick={() => void runBatchImport()}
											className="rounded-lg bg-kumo-brand px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
										>
											{importing ? "Running Batch Migration…" : "2. Confirm & Start Migration Import"}
										</button>
									</div>

									{importProgress && importing && (
										<div className="space-y-1">
											<div className="flex justify-between text-xs">
												<span>Batch #{importProgress.batch}</span>
												<span>{importProgress.processed} / {importProgress.total}</span>
											</div>
											<div className="h-2 w-full overflow-hidden rounded-full bg-black/10">
												<div
													className="h-full bg-kumo-brand transition-all"
													style={{
														width: `${importProgress.total > 0 ? Math.round((importProgress.processed / importProgress.total) * 100) : 100}%`,
													}}
												/>
											</div>
										</div>
									)}

									{importResult && (
										<div className="space-y-2 rounded-lg border border-emerald-500/40 bg-emerald-500/5 p-3 text-xs">
											<div className="font-semibold">
												Migration Report {importResult.preImportBackupName ? `(Safety Snapshot: ${importResult.preImportBackupName})` : ""}
											</div>
											<div className="grid gap-1 sm:grid-cols-3">
												<div>Posts: +{importResult.counts.postsCreated} new, {importResult.counts.postsUpdated} replaced, {importResult.counts.postsMerged} merged, {importResult.counts.postsSkipped} skipped</div>
												<div>Pages: +{importResult.counts.pagesCreated} new, {importResult.counts.pagesUpdated} replaced, {importResult.counts.pagesMerged} merged, {importResult.counts.pagesSkipped} skipped</div>
												<div>Terms: +{importResult.counts.termsCreated} · Authors: +{importResult.counts.authorsCreated} · Media: +{importResult.counts.mediaImported} · Comments: +{importResult.counts.commentsCreated}</div>
											</div>
											{importResult.errors.length > 0 && (
												<div className="text-red-600">Errors: {importResult.errors.join(" | ")}</div>
											)}
										</div>
									)}
								</div>
							)}
						</div>
					)}

					{/* 2. EXPORT CENTER */}
					{subTab === "export" && (
						<div className="space-y-4 rounded-xl border p-4">
							<div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
								<strong>Content Migration Export vs. System Backup:</strong> Export generates portable content/settings packages (EmDash JSON/ZIP, Generic JSON, WXR XML) with a versioned manifest. Use the <strong>Backup &amp; Restore</strong> tab for full D1 database + R2 disaster recovery backups.
							</div>

							<div className="grid gap-4 md:grid-cols-2">
								<div className="space-y-2">
									<div className="text-sm font-medium">Export Format</div>
									{EXPORT_FORMATS.map((fmt) => (
										<label key={fmt.id} className="flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-xs">
											<input
												type="radio"
												name="exportFormat"
												checked={exportFormat === fmt.id}
												onChange={() => setExportFormat(fmt.id)}
											/>
											<div>
												<div className="font-semibold">{fmt.label}</div>
												<div className="text-kumo-muted">{fmt.desc}</div>
											</div>
										</label>
									))}
								</div>

								<div className="space-y-3">
									<div className="text-sm font-medium">What to Include</div>
									<div className="grid gap-2 rounded-lg border p-3 text-xs sm:grid-cols-2">
										{([
											["includePosts", "Posts & Articles"],
											["includePages", "Standalone Pages"],
											["includeCategories", "Categories (hierarchical)"],
											["includeTags", "Tags"],
											["includeMedia", "Media & Attachments"],
											["includeComments", "Comments & Metadata"],
											["includeSettings", "Site Config & Studio Settings"],
										] as const).map(([key, label]) => (
											<label key={key} className="inline-flex items-center gap-2">
												<input
													type="checkbox"
													checked={exportOpts[key]}
													onChange={(e) => {
														const v = e.currentTarget.checked;
														setExportOpts((prev) => ({ ...prev, [key]: v }));
													}}
												/>
												<span>{label}</span>
											</label>
										))}
									</div>

									<label className="inline-flex items-center gap-2 text-xs font-medium">
										<input
											type="checkbox"
											checked={useGranularSelection}
											onChange={(e) => setUseGranularSelection(e.currentTarget.checked)}
										/>
										<span>Select specific Posts, Pages, Categories &amp; Tags individually</span>
									</label>

									{useGranularSelection && catalog?.selectable && (
										<div className="grid gap-2 rounded-lg border p-3 text-xs md:grid-cols-2">
											<div className="max-h-36 overflow-auto space-y-1">
												<div className="font-semibold">Posts ({selectedPostSlugs.length || "All"})</div>
												{catalog.selectable.posts.map((p) => (
													<label key={p.slug} className="flex items-center gap-1.5">
														<input type="checkbox" checked={selectedPostSlugs.includes(p.slug)} onChange={() => toggleSlug(selectedPostSlugs, setSelectedPostSlugs, p.slug)} />
														<span className="truncate">{p.title}</span>
													</label>
												))}
											</div>
											<div className="max-h-36 overflow-auto space-y-1">
												<div className="font-semibold">Pages ({selectedPageSlugs.length || "All"})</div>
												{catalog.selectable.pages.map((p) => (
													<label key={p.slug} className="flex items-center gap-1.5">
														<input type="checkbox" checked={selectedPageSlugs.includes(p.slug)} onChange={() => toggleSlug(selectedPageSlugs, setSelectedPageSlugs, p.slug)} />
														<span className="truncate">{p.title}</span>
													</label>
												))}
											</div>
											<div className="max-h-28 overflow-auto space-y-1">
												<div className="font-semibold">Categories ({selectedCategorySlugs.length || "All"})</div>
												{catalog.selectable.categories.map((c) => (
													<label key={c.slug} className="flex items-center gap-1.5">
														<input type="checkbox" checked={selectedCategorySlugs.includes(c.slug)} onChange={() => toggleSlug(selectedCategorySlugs, setSelectedCategorySlugs, c.slug)} />
														<span className="truncate">{c.label}</span>
													</label>
												))}
											</div>
											<div className="max-h-28 overflow-auto space-y-1">
												<div className="font-semibold">Tags ({selectedTagSlugs.length || "All"})</div>
												{catalog.selectable.tags.map((t) => (
													<label key={t.slug} className="flex items-center gap-1.5">
														<input type="checkbox" checked={selectedTagSlugs.includes(t.slug)} onChange={() => toggleSlug(selectedTagSlugs, setSelectedTagSlugs, t.slug)} />
														<span className="truncate">{t.label}</span>
													</label>
												))}
											</div>
										</div>
									)}

									<div className="pt-2">
										<button
											type="button"
											disabled={exporting}
											onClick={() => void runExport()}
											className="rounded-lg bg-kumo-brand px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
										>
											{exporting ? "Generating Export Package…" : "Download Export Package + Manifest"}
										</button>
									</div>
								</div>
							</div>
						</div>
					)}

					{/* 3. BACKUP & RESTORE */}
					{subTab === "backup-restore" && (
						<div className="space-y-5">
							<div className="grid gap-4 rounded-xl border p-4 md:grid-cols-2">
								<div className="space-y-2.5">
									<h3 className="text-base font-semibold">Create System or Scoped Backup</h3>
									{BACKUP_SCOPES.map((s) => (
										<label key={s.id} className="flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-xs">
											<input
												type="radio"
												name="backupScope"
												checked={backupScope === s.id}
												onChange={() => setBackupScope(s.id)}
											/>
											<div>
												<div className="font-semibold">{s.label}</div>
												<div className="text-kumo-muted">{s.desc}</div>
											</div>
										</label>
									))}
								</div>

								<div className="space-y-3">
									<h3 className="text-base font-semibold">Backup Output &amp; Storage</h3>
									<label className="grid gap-1 text-xs">
										<span className="font-medium">Archive Format</span>
										<select
											className="rounded border px-3 py-2"
											value={backupFormat}
											onChange={(e) => setBackupFormat(e.currentTarget.value as "zip" | "json" | "emdash-backup")}
										>
											<option value="zip">MRKRN ZIP Archive (Recommended — bundles R2 binary files + manifest.json)</option>
											<option value="emdash-backup">EmDash Native Backup (.json — emdash-backup format)</option>
											<option value="json">MRKRN Verified JSON (Embedded base64 + SHA-256 integrity)</option>
										</select>
									</label>
									<label className="flex items-center gap-2 text-xs">
										<input type="checkbox" checked={saveToServer} onChange={(e) => setSaveToServer(e.currentTarget.checked)} />
										<span>Save copy to R2 Server Backup Archive</span>
									</label>
									<label className="flex items-center gap-2 text-xs">
										<input type="checkbox" checked={downloadLocally} onChange={(e) => setDownloadLocally(e.currentTarget.checked)} />
										<span>Download backup file locally right away</span>
									</label>
									<button
										type="button"
										disabled={creatingBackup || (!saveToServer && !downloadLocally)}
										onClick={() => void runCreateBackup()}
										className="rounded-lg bg-kumo-brand px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
									>
										{creatingBackup ? "Creating Verified Backup…" : "Create Backup"}
									</button>
								</div>
							</div>

							<div className="space-y-3 rounded-xl border p-4">
								<h3 className="text-base font-semibold">Stored Server Backups &amp; Safety Snapshots</h3>
								{!catalog?.backups?.length ? (
									<p className="text-xs text-kumo-muted">No stored backups yet. Create one above.</p>
								) : (
									<div className="overflow-auto text-xs">
										<table className="w-full text-left">
											<thead>
												<tr className="border-b text-kumo-muted">
													<th className="py-1.5 pr-3">Archive</th>
													<th className="py-1.5 pr-3">Scope</th>
													<th className="py-1.5 pr-3">Date</th>
													<th className="py-1.5 pr-3">Size</th>
													<th className="py-1.5 pr-3">Contents</th>
													<th className="py-1.5">Actions</th>
												</tr>
											</thead>
											<tbody>
												{catalog.backups.map((b) => (
													<tr key={b.name} className="border-b/40">
														<td className="py-2 pr-3 font-medium">
															<code>{b.name}</code>
															{b.isPreRestore && <span className="ml-1.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px]">Auto Safety Snapshot</span>}
														</td>
														<td className="py-2 pr-3">{b.scope}</td>
														<td className="py-2 pr-3">{new Date(b.lastModified).toLocaleString()}</td>
														<td className="py-2 pr-3">{formatBytes(b.size)}</td>
														<td className="py-2 pr-3 text-kumo-muted">
															{b.counts ? `${b.counts.posts}p / ${b.counts.pages}pg / ${b.counts.media}m` : "Full archive"}
														</td>
														<td className="py-2 flex flex-wrap gap-1.5">
															<a
																href={`/api/migration/backup-download?name=${encodeURIComponent(b.name)}`}
																className="rounded border px-2 py-1 hover:bg-black/5"
															>
																Download
															</a>
															<button
																type="button"
																onClick={() => void validateRestoreTarget(b.name)}
																className="rounded border px-2 py-1 font-medium hover:bg-black/5"
															>
																Validate &amp; Restore
															</button>
															<button
																type="button"
																onClick={() => void deleteServerBackup(b.name)}
																className="rounded border border-red-500/30 px-2 py-1 text-red-600 hover:bg-red-500/10"
															>
																Delete
															</button>
														</td>
													</tr>
												))}
											</tbody>
										</table>
									</div>
								)}
							</div>

							<div ref={restoreBoxRef} className="space-y-3 rounded-xl border p-4">
								<h3 className="text-base font-semibold">Restore from Uploaded File or Selected Archive</h3>
								<p className="text-xs text-kumo-muted">
									Supports EmDash Native Backups (<code>emdash-backup-*.json</code>), MRKRN ZIP/JSON backups, and compatible external CMS exports. Always validates integrity before restoring, creates an automatic pre-restore backup, and automatically rolls back on error.
								</p>
								<div className="flex flex-wrap items-center gap-3">
									<input
										type="file"
										accept=".json,.zip,.xml,.csv,.emdash"
										className="rounded border px-3 py-1.5 text-xs"
										onChange={(e) => {
											const f = e.currentTarget.files?.[0] ?? null;
											setRestoreFile(f);
											if (f) void validateRestoreTarget(undefined, f);
										}}
									/>
									{validatingRestore && <span className="text-xs text-kumo-muted">Validating integrity &amp; manifest…</span>}
								</div>

								{validation && (
									<div className="space-y-3 rounded-lg border p-3 text-xs">
										<div className="flex flex-wrap items-center justify-between gap-2">
											<span className="font-semibold">
												Backup Validation: {validation.filename} — {validation.valid ? "VALID ✓" : "INVALID ✗"}
											</span>
											<span className="rounded border px-2 py-0.5">
												{validation.isSystemBackup ? "System Backup" : "Content / External Archive"} · {validation.scope} ({validation.format})
											</span>
										</div>
										<div className="grid gap-1 sm:grid-cols-3 text-kumo-muted">
											<div>Date: <strong>{validation.generatedAt ? new Date(validation.generatedAt).toLocaleString() : "N/A"}</strong></div>
											<div>Size: <strong>{formatBytes(validation.sizeBytes)}</strong></div>
											<div>Integrity: <strong>{validation.integrityChecked ? (validation.integrityPassed ? "SHA-256 Verified ✓" : "Corrupted ✗") : "Format & Schema Verified ✓"}</strong></div>
											<div>Posts / Pages: <strong>{validation.counts.posts} / {validation.counts.pages}</strong></div>
											<div>Categories / Tags: <strong>{validation.counts.categories} / {validation.counts.tags}</strong></div>
											<div>Media / Tables: <strong>{validation.counts.media} / {validation.counts.databaseTables ?? 0}</strong></div>
										</div>
										{validation.warnings.length > 0 && (
											<div className="rounded border border-amber-500/30 bg-amber-500/10 p-2 text-amber-800">
												{validation.warnings.join(" · ")}
											</div>
										)}
										{validation.errors.length > 0 && (
											<div className="rounded border border-red-500/30 bg-red-500/10 p-2 text-red-600">
												{validation.errors.join(" · ")}
											</div>
										)}
										{validation.valid && (
											<div className="space-y-2.5 rounded-lg border border-red-500/30 bg-red-500/5 p-3">
												<label className="flex cursor-pointer items-start gap-2 font-medium">
													<input
														type="checkbox"
														checked={confirmOverwrite}
														onChange={(e) => {
															setConfirmOverwrite(e.currentTarget.checked);
															if (e.currentTarget.checked) setConfirmHint("");
														}}
													/>
													<span>
														I confirm restoring from <code>{validation.filename}</code> will modify/overwrite existing CMS data (an automatic pre-restore safety snapshot will be created before changes begin).
													</span>
												</label>
												{confirmHint && (
													<div className="rounded border px-2.5 py-1.5 font-medium" style={{ borderColor: "#f59e0b", backgroundColor: "rgba(245, 158, 11, 0.14)", color: "inherit" }}>
														{confirmHint}
													</div>
												)}
												<div className="flex flex-wrap items-center gap-2">
													<button
														type="button"
														disabled={restoring}
														onClick={() => void executeRestore()}
														className="rounded-lg bg-kumo-brand px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
														style={{ border: "1px solid color-mix(in srgb, var(--mrkrn-adm-btn-bg, #FF4500) 65%, transparent)", cursor: restoring ? "wait" : "pointer" }}
													>
														{restoring ? "Restoring & Verifying…" : "OK — Confirm & Restore Backup"}
													</button>
													<button
														type="button"
														disabled={restoring}
														onClick={() => {
															setValidation(null);
															setSelectedServerBackup("");
															setRestoreFile(null);
															setConfirmOverwrite(false);
															setConfirmHint("");
														}}
														className="rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-50"
													>
														Cancel
													</button>
												</div>
											</div>
										)}
									</div>
								)}

								{restoreMessage && (
									<div className="rounded-lg border p-3 text-xs font-medium">{restoreMessage}</div>
								)}
							</div>
						</div>
					)}

					{/* 4. MIGRATION HISTORY */}
					{subTab === "history" && (
						<div className="space-y-3 rounded-xl border p-4">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<div>
									<h3 className="text-base font-semibold">Backup, Restore, Import &amp; Export History</h3>
									<p className="text-xs text-kumo-muted">Audit trail of all migration imports, exports, backups, restores, and rollbacks.</p>
								</div>
								{Boolean(catalog?.history?.length) && !confirmClearHistory && (
									<button
										type="button"
										disabled={clearingHistory}
										onClick={() => setConfirmClearHistory(true)}
										className="rounded-lg border px-3 py-1.5 text-xs font-semibold hover:bg-black/5 disabled:opacity-50"
									>
										Clear All History
									</button>
								)}
							</div>
							{confirmClearHistory && (
								<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-xs" style={{ borderColor: "#f59e0b", backgroundColor: "rgba(245, 158, 11, 0.12)" }}>
									<span className="font-medium">
										Clear all recorded Import, Export, Backup, Restore &amp; Rollback history? (Actual backup files in R2 are not deleted.)
									</span>
									<div className="flex flex-wrap items-center gap-2">
										<button
											type="button"
											disabled={clearingHistory}
											onClick={() => void clearAuditHistory()}
											className="rounded-lg bg-kumo-brand px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
										>
											{clearingHistory ? "Clearing…" : "OK — Clear All History"}
										</button>
										<button
											type="button"
											disabled={clearingHistory}
											onClick={() => setConfirmClearHistory(false)}
											className="rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-50"
										>
											Cancel
										</button>
									</div>
								</div>
							)}
							{!catalog?.history?.length ? (
								<p className="text-xs text-kumo-muted">No migration, import, export, or backup history recorded.</p>
							) : (
								<div className="overflow-auto text-xs">
									<table className="w-full text-left">
										<thead>
											<tr className="border-b text-kumo-muted">
												<th className="py-1.5 pr-3">Time</th>
												<th className="py-1.5 pr-3">Action</th>
												<th className="py-1.5 pr-3">Platform / Scope</th>
												<th className="py-1.5 pr-3">Status</th>
												<th className="py-1.5 pr-3">Summary</th>
												<th className="py-1.5 pr-3">Actor</th>
												<th className="py-1.5">Delete</th>
											</tr>
										</thead>
										<tbody>
											{catalog.history.map((item) => (
												<tr key={item.id} className="border-b/40">
													<td className="py-2 pr-3">{new Date(item.createdAt).toLocaleString()}</td>
													<td className="py-2 pr-3 uppercase font-semibold">{item.kind}</td>
													<td className="py-2 pr-3">{item.platformOrScope} ({item.format})</td>
													<td className="py-2 pr-3">{item.status}</td>
													<td className="py-2 pr-3">{item.summary}</td>
													<td className="py-2 pr-3">{item.actor}</td>
													<td className="py-2">
														<button
															type="button"
															disabled={clearingHistory}
															onClick={() => void clearAuditHistory(item.id)}
															className="rounded border px-2 py-0.5 text-[11px] hover:bg-black/5 disabled:opacity-50"
														>
															Remove
														</button>
													</td>
												</tr>
											))}
										</tbody>
									</table>
								</div>
							)}
						</div>
					)}
				</>
			)}
		</section>
	);
}

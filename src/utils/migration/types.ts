export type CmsPlatformId =
	| "auto"
	| "emdash"
	| "wordpress"
	| "blogger"
	| "ghost"
	| "medium"
	| "substack"
	| "generic";

export type ResolvedCmsPlatform = Exclude<CmsPlatformId, "auto">;

export type ExportFormat = "emdash-json" | "emdash-zip" | "json" | "xml" | "zip";
export type BackupFormat = "zip" | "json" | "emdash-backup";

export type BackupScope =
	| "full-backup"
	| "database-backup"
	| "media-backup"
	| "content-backup"
	| "settings-backup";

export type DuplicateStrategy = "skip" | "replace" | "merge";

export interface PortableTextBlockNode {
	_type: string;
	_key?: string;
	[key: string]: unknown;
}

export interface NormalizedAuthor {
	sourceId?: string;
	slug: string;
	displayName: string;
	email?: string;
	bio?: string;
	websiteUrl?: string;
	avatarUrl?: string;
	isGuest?: boolean;
}

export interface NormalizedTerm {
	sourceId?: string;
	taxonomy: "category" | "tag";
	slug: string;
	label: string;
	parentSlug?: string;
	description?: string;
	sortOrder?: number;
}

export interface NormalizedMediaItem {
	sourceId?: string;
	storageKey: string;
	filename: string;
	mimeType: string;
	size?: number;
	width?: number | null;
	height?: number | null;
	alt?: string;
	caption?: string;
	sourceUrl?: string;
	archivePath?: string;
	bytesBase64?: string;
	bytes?: Uint8Array;
	createdAt?: string;
}

export interface NormalizedComment {
	sourceId?: string;
	collection: "posts" | "pages";
	entrySlug: string;
	parentSourceId?: string;
	authorName: string;
	authorEmail: string;
	body: string;
	status: "approved" | "pending" | "spam" | "trash";
	createdAt?: string;
}

export interface NormalizedSeoData {
	seoTitle?: string;
	seoDescription?: string;
	seoImage?: string;
	seoCanonical?: string;
	seoNoIndex?: boolean;
	focusKeyphrase?: string;
	secondaryKeyphrases?: string[];
	cornerstone?: boolean;
	robotsAdvanced?: string;
	ogTitle?: string;
	ogDescription?: string;
	ogImageUrl?: string;
	twitterTitle?: string;
	twitterDescription?: string;
}

export interface NormalizedEntry {
	sourceId?: string;
	collection: "posts" | "pages";
	slug: string;
	title: string;
	status: "published" | "draft" | "scheduled" | "trashed";
	excerpt?: string;
	dek?: string;
	isFeatured?: boolean;
	html?: string;
	portableText?: PortableTextBlockNode[];
	publishedAt?: string | null;
	createdAt?: string | null;
	updatedAt?: string | null;
	scheduledAt?: string | null;
	authorSlug?: string;
	authorName?: string;
	authorEmail?: string;
	categories: string[];
	tags: string[];
	featuredImageUrl?: string;
	featuredImageAlt?: string;
	featuredImageMediaKey?: string;
	locale?: string;
	seo?: NormalizedSeoData;
	customFields?: Record<string, unknown>;
	comments?: NormalizedComment[];
}

export interface NormalizedRedirect {
	source: string;
	destination: string;
	type: 301 | 302 | 307 | 308;
	isPattern?: boolean;
	enabled?: boolean;
	groupName?: string;
}

export interface NormalizedMenu {
	name: string;
	label: string;
	locale?: string;
	items: Array<{
		id?: string;
		parentId?: string | null;
		sortOrder: number;
		type: string;
		referenceCollection?: string | null;
		referenceSlug?: string | null;
		customUrl?: string | null;
		label: string;
		titleAttr?: string | null;
		target?: string | null;
		cssClasses?: string | null;
	}>;
}

export interface MigrationManifest {
	format: string;
	formatVersion: string;
	scope: "content-export" | BackupScope | "external-import";
	sourcePlatform: ResolvedCmsPlatform;
	emdashVersion?: string;
	generatedAt: string;
	siteTitle: string;
	siteUrl: string;
	counts: {
		posts: number;
		pages: number;
		categories: number;
		tags: number;
		authors: number;
		comments: number;
		media: number;
		mediaBinaries?: number;
		redirects?: number;
		menus?: number;
		settingsKeys?: number;
		databaseTables?: number;
	};
	sha256?: string;
}

export interface NormalizedMigrationBundle {
	sourcePlatform: ResolvedCmsPlatform;
	sourceFormat: string;
	sourceSite?: {
		title?: string;
		tagline?: string;
		url?: string;
		language?: string;
	};
	manifest?: MigrationManifest;
	authors: NormalizedAuthor[];
	terms: NormalizedTerm[];
	media: NormalizedMediaItem[];
	posts: NormalizedEntry[];
	pages: NormalizedEntry[];
	comments: NormalizedComment[];
	redirects: NormalizedRedirect[];
	menus: NormalizedMenu[];
	siteSettings?: Record<string, unknown>;
	pluginSettings?: Record<string, unknown>;
	visualStories?: Array<Record<string, unknown>>;
	databaseTables?: Record<string, Array<Record<string, unknown>>>;
	warnings: string[];
}

export interface DuplicateMatchItem {
	collection: "posts" | "pages";
	slug: string;
	title: string;
	existingId: string;
	existingTitle: string;
	existingStatus: string;
	matchReason: "slug" | "title";
}

export interface MigrationPreviewSummary {
	detectedPlatform: ResolvedCmsPlatform;
	sourceFormat: string;
	sourceSite: { title: string; url: string };
	counts: {
		posts: number;
		pages: number;
		categories: number;
		tags: number;
		authors: number;
		comments: number;
		media: number;
		mediaWithBinaries: number;
		redirects: number;
		menus: number;
		hasSettings: boolean;
	};
	duplicates: DuplicateMatchItem[];
	sampleItems: Array<{
		collection: "posts" | "pages";
		slug: string;
		title: string;
		status: string;
		publishedAt: string | null;
		categoriesCount: number;
		tagsCount: number;
		hasFeaturedImage: boolean;
		hasSeo: boolean;
		commentsCount: number;
		isDuplicate: boolean;
	}>;
	warnings: string[];
	integrityValid: boolean | null;
}

export interface ImportBatchResult {
	ok: boolean;
	done: boolean;
	nextOffset: number;
	totalEntries: number;
	processedEntries: number;
	preImportBackupName?: string;
	counts: {
		authorsCreated: number;
		termsCreated: number;
		mediaImported: number;
		postsCreated: number;
		postsUpdated: number;
		postsMerged: number;
		postsSkipped: number;
		pagesCreated: number;
		pagesUpdated: number;
		pagesMerged: number;
		pagesSkipped: number;
		commentsCreated: number;
		redirectsCreated: number;
		settingsUpdated: number;
	};
	warnings: string[];
	errors: string[];
}

export interface BackupArchiveSummary {
	name: string;
	size: number;
	lastModified: string;
	scope: BackupScope | "unknown";
	format: BackupFormat | "unknown";
	counts?: MigrationManifest["counts"];
	siteTitle?: string;
	isPreRestore?: boolean;
}

export interface BackupValidationResult {
	valid: boolean;
	filename: string;
	sizeBytes: number;
	format: string;
	scope: BackupScope | "content-export" | "external-import" | "external" | "unknown";
	sourcePlatform: string;
	generatedAt: string;
	siteTitle: string;
	siteUrl: string;
	integrityChecked: boolean;
	integrityPassed: boolean;
	isSystemBackup: boolean;
	counts: MigrationManifest["counts"] & { tables?: Record<string, number> };
	warnings: string[];
	errors: string[];
}

export interface MigrationHistoryRecord {
	id: string;
	kind: "import" | "export" | "backup" | "restore" | "rollback";
	platformOrScope: string;
	format: string;
	status: "success" | "partial" | "failed" | "rolled_back";
	summary: string;
	actor: string;
	createdAt: string;
	details?: Record<string, unknown>;
}

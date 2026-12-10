export type PermalinkPreset =
	| "post-name"
	| "day-and-name"
	| "month-and-name"
	| "archives"
	| "plain"
	| "custom";

export type PermalinkTrailingSlashMode = "preserve" | "always" | "never";

export interface PermalinkSettings {
	preset: PermalinkPreset;
	customStructure: string;
	trailingSlash: PermalinkTrailingSlashMode;
	categoryBase: string;
	tagBase: string;
	redirectOldUrls: boolean;
}

export const PERMALINK_PRESETS: readonly PermalinkPreset[];
export const PERMALINK_TRAILING_SLASH_MODES: readonly PermalinkTrailingSlashMode[];
export const PERMALINK_STRUCTURE_TAGS: readonly string[];
export const PRESET_TEMPLATES: Readonly<Record<string, string>>;
export const DEFAULT_PERMALINK_SETTINGS: Readonly<PermalinkSettings>;

export function sanitizePermalinkStructure(raw: unknown): string;
export function normalizePermalinkSettings(raw: unknown): PermalinkSettings;
export function getActivePermalinkTemplate(config?: Partial<PermalinkSettings> | null): string;

export function formatPostPermalink(
	postInput:
		| string
		| {
				id?: string | null;
				slug?: string | null;
				publishedAt?: Date | string | null;
				categorySlug?: string | null;
				authorSlug?: string | null;
				data?: {
					id?: string | null;
					slug?: string | null;
					publishedAt?: Date | string | null;
					terms?: Record<string, Array<{ slug?: string | null }> | undefined> | null;
					bylines?: Array<{ byline?: { slug?: string | null } | null }> | null;
				} | null;
		  },
	config?: Partial<PermalinkSettings> | null,
): string;

export function formatCategoryPermalink(slug: string, config?: Partial<PermalinkSettings> | null): string;
export function formatTagPermalink(slug: string, config?: Partial<PermalinkSettings> | null): string;

export type MatchedPermalink =
	| { kind: "category"; slug: string }
	| { kind: "tag"; slug: string }
	| {
			kind: "post";
			slug: string;
			postId: string;
			year: string;
			monthnum: string;
			day: string;
			category: string;
			author: string;
	  };

export function matchIncomingPermalink(
	pathname: string,
	config?: Partial<PermalinkSettings> | null,
): MatchedPermalink | null;

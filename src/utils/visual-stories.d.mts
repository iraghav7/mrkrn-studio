export type StoryStatus = "draft" | "published";
export type StoryLayoutPreset = "bottom-gradient" | "center-spotlight" | "top-card" | "split-clean" | "minimal-caption";

export interface VisualStorySlide {
	id: string;
	kicker: string;
	headline: string;
	caption: string;
	imageUrl: string;
	imageAlt: string;
	layout: StoryLayoutPreset;
	bgColor: string;
	accentColor: string;
	ctaLabel: string;
	ctaUrl: string;
}

export interface VisualStory {
	slug: string;
	title: string;
	summary: string;
	seoTitle: string;
	metaDescription: string;
	focusKeyphrase: string;
	noindex: boolean;
	status: StoryStatus;
	authorName: string;
	category: string;
	posterPortraitUrl: string;
	publishedAt: string | null;
	updatedAt: string;
	slides: VisualStorySlide[];
}

export const STORY_STATUS_VALUES: readonly StoryStatus[];
export const STORY_LAYOUT_PRESETS: readonly StoryLayoutPreset[];

export function sanitizeStorySlug(raw: unknown): string;
export function safeStoryUrl(raw: unknown): string;
export function normalizeVisualStorySlide(raw: unknown, index?: number): VisualStorySlide;
export function normalizeVisualStory(raw: unknown): VisualStory | null;

export function validateVisualStoryForDiscover(story: VisualStory | null | undefined): {
	readyForDiscover: boolean;
	errors: string[];
	warnings: string[];
	ctaCount: number;
};

export function renderAmpStoryHtml(
	story: VisualStory,
	siteCtx?: {
		origin?: string;
		lang?: string;
		siteTitle?: string;
		publisherLogoUrl?: string;
		googleAnalyticsEnabled?: boolean;
		googleAnalyticsMeasurementId?: string;
	},
): string;

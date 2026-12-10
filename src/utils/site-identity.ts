/** Resolved media reference from getSiteSettings() */
export interface MediaReference {
	mediaId: string;
	alt?: string;
	url?: string;
	contentType?: string;
}

export interface BlogSiteIdentitySettings {
	title?: string;
	tagline?: string;
	description?: string;
	logo?: MediaReference;
	favicon?: MediaReference;
	timezone?: string;
	dateFormat?: string;
	postsPerPage?: number;
	staging?: boolean;
	seo?: {
		titleSeparator?: string;
		defaultOgImage?: MediaReference;
		robotsTxt?: string;
		disallowAiTraining?: boolean;
		googleVerification?: string;
		bingVerification?: string;
	};
}

const DEFAULT_SITE_DESCRIPTION = "Independent technology publication.";

export function resolveBlogSiteIdentity(
	settings?: BlogSiteIdentitySettings,
	overrides?: { description?: string },
) {
	return {
		siteTitle: settings?.title?.trim() || "",
		siteTagline: settings?.tagline?.trim() || "",
		siteDescription:
			overrides?.description?.trim() || settings?.description?.trim() || DEFAULT_SITE_DESCRIPTION,
		siteLogo: settings?.logo?.url ? settings.logo : null,
		siteFavicon: settings?.favicon?.url ?? null,
		siteFaviconType: settings?.favicon?.contentType ?? null,
	};
}

/** Build the browser title from the page title and live EmDash site identity. */
export function composeDocumentTitle(
	pageTitle: string,
	siteTitle: string,
	siteTagline: string,
	customSeparator = "",
): string {
	const page = pageTitle.trim();
	const site = siteTitle.trim();
	const tagline = siteTagline.trim();
	const sep = customSeparator.trim();
	const isHomePage = !page || (site !== "" && page.toLocaleLowerCase() === site.toLocaleLowerCase());
	let fullTitle = page;

	if (!fullTitle) fullTitle = site;
	else if (site && !isHomePage && !fullTitle.toLocaleLowerCase().includes(site.toLocaleLowerCase())) {
		fullTitle = `${fullTitle} ${sep || "—"} ${site}`;
	}

	if (!isHomePage || !tagline || fullTitle.toLocaleLowerCase().endsWith(tagline.toLocaleLowerCase())) {
		return fullTitle;
	}

	const taglineSeparator = sep ? ` ${sep} ` : !site.includes("|") ? " | " : ". ";
	return `${fullTitle}${taglineSeparator}${tagline}`;
}

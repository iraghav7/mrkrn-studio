import { getI18nConfig } from "emdash";
import type { DateFormatStyle } from "./theme-settings.mjs";

/**
 * The default locale from the site's Astro `i18n` config, if it names a
 * language this runtime can format. Callers fall back to English when it's
 * undefined.
 */
export function getSiteLocale(preferred?: string): string | undefined {
	const locale = preferred?.trim() || getI18nConfig()?.defaultLocale;
	if (!locale) return undefined;
	try {
		return Intl.DateTimeFormat.supportedLocalesOf(locale)[0];
	} catch {
		// Malformed tags such as "pt_BR" throw instead of matching nothing.
		return undefined;
	}
}

const DATE_FORMATS_KEY = Symbol.for("emdash:template-blog:date-formats");
const g = globalThis as Record<symbol, unknown>;
// eslint-disable-next-line typescript/no-unsafe-type-assertion -- globalThis singleton pattern
const dateFormats = (g[DATE_FORMATS_KEY] ??= new Map()) as Map<string, Intl.DateTimeFormat>;

function getCachedFormatter(key: string, locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
	let fmt = dateFormats.get(key);
	if (!fmt) {
		try {
			fmt = new Intl.DateTimeFormat(locale, options);
		} catch {
			fmt = new Intl.DateTimeFormat("en-US", { ...options, timeZone: undefined });
		}
		dateFormats.set(key, fmt);
	}
	return fmt;
}

const RTL_LANGUAGE_CODES = new Set(["ar", "arc", "dv", "fa", "ha", "he", "khw", "ks", "ku", "ps", "sd", "ug", "ur", "yi"]);

/** Returns true when a BCP-47 language tag uses a right-to-left writing script. */
export function isRtlLanguage(langTag: string | undefined): boolean {
	if (!langTag || typeof langTag !== "string") return false;
	const base = langTag.trim().toLowerCase().split("-")[0];
	return RTL_LANGUAGE_CODES.has(base);
}

/** Formats a date using site locale, optional timezone, and theme date format presets. */
export function formatDate(
	date: Date,
	month: "long" | "short",
	options?: {
		formatStyle?: DateFormatStyle;
		locale?: string;
		timeZone?: string;
	},
): string {
	if (Number.isNaN(date.getTime())) return "Invalid Date";
	const style = options?.formatStyle ?? "auto";
	const tz = options?.timeZone?.trim() || undefined;
	const resolvedLocale =
		style === "auto" && month === "long"
			? (getSiteLocale(options?.locale) ?? "en-US")
			: (getSiteLocale(options?.locale) ?? "en-US");

	if (style === "iso") {
		const fmt = getCachedFormatter(`iso:${tz || ""}`, "en-CA", {
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			timeZone: tz,
		});
		return fmt.format(date);
	}
	if (style === "dmy") {
		const fmt = getCachedFormatter(`dmy:${tz || ""}`, "en-GB", {
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			timeZone: tz,
		});
		return fmt.format(date);
	}
	if (style === "mdy") {
		const fmt = getCachedFormatter(`mdy:${tz || ""}`, "en-US", {
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			timeZone: tz,
		});
		return fmt.format(date);
	}
	if (style === "relative") {
		const diffDays = Math.floor((Date.now() - date.getTime()) / 86_400_000);
		if (diffDays === 0) return "Today";
		if (diffDays === 1) return "Yesterday";
		if (diffDays > 1 && diffDays <= 14) return `${diffDays} days ago`;
	}

	const effectiveMonth = style === "short" ? "short" : style === "long" ? "long" : month;
	const key = `${resolvedLocale}:${effectiveMonth}:${tz || ""}`;
	const fmt = getCachedFormatter(key, resolvedLocale, {
		year: "numeric",
		month: effectiveMonth,
		day: "numeric",
		timeZone: tz,
		...(effectiveMonth === "long" ? { weekday: "long" } : {}),
	});
	return fmt.format(date);
}

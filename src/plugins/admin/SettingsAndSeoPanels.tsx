import * as React from "react";
import {
	DATE_FORMAT_STYLES,
	SEO_ARTICLE_SCHEMA_TYPES,
	SEO_ROBOTS_OPTIONS,
	SEO_SCHEMA_TYPES,
	SEO_TITLE_SEPARATORS,
	SEO_TWITTER_CARDS,
	type DateFormatStyle,
	type ThemeAppearanceSettings,
} from "../../utils/theme-settings.mjs";
import { resolveSeoTemplate } from "../../utils/seo-studio";
import { PermalinkSettingsCard } from "./PermalinkSettingsCard";
import { SeoStudioPanel } from "./SeoStudioPanel";

export interface EmDashSeoMediaRef {
	mediaId: string;
	alt: string;
	url: string;
}

export interface EmDashSiteSettingsDraft {
	title: string;
	tagline: string;
	url: string;
	staging: boolean;
	postsPerPage: number;
	dateFormat: string;
	timezone: string;
	seo: {
		titleSeparator: string;
		defaultOgImage: EmDashSeoMediaRef | null;
		robotsTxt: string;
		disallowAiTraining: boolean;
		googleVerification: string;
		bingVerification: string;
	};
}

export const DEFAULT_SITE_SETTINGS_DRAFT: EmDashSiteSettingsDraft = {
	title: "MRKRN",
	tagline: "",
	url: "",
	staging: false,
	postsPerPage: 10,
	dateFormat: "MMMM D, YYYY",
	timezone: "UTC",
	seo: {
		titleSeparator: "|",
		defaultOgImage: null,
		robotsTxt: "",
		disallowAiTraining: false,
		googleVerification: "",
		bingVerification: "",
	},
};

const DATE_STYLE_LABELS: Record<DateFormatStyle, { label: string; example: string }> = {
	auto: { label: "Theme Standard Long Format (Weekday, Month D, YYYY)", example: "Wednesday, December 9, 2026" },
	long: { label: "Full Date (F j, Y)", example: "Wednesday, December 9, 2026" },
	short: { label: "Medium Date (M j, Y)", example: "Dec 9, 2026" },
	iso: { label: "ISO Standard (Y-m-d)", example: "2026-12-09" },
	dmy: { label: "Day / Month / Year (d/m/Y)", example: "09/12/2026" },
	mdy: { label: "Month / Day / Year (m/d/Y)", example: "12/09/2026" },
	relative: { label: "Relative (Today, Yesterday, X days ago)", example: "2 days ago" },
};

const REGIONAL_AND_EXTENDED_LANGUAGES = [
	"en", "en-US", "en-GB", "en-IN", "en-AU", "en-CA", "en-NZ", "en-ZA", "en-SG", "en-IE",
	"es", "es-ES", "es-MX", "es-AR", "es-CO", "es-CL", "es-PE", "es-419",
	"fr", "fr-FR", "fr-CA", "fr-CH", "fr-BE",
	"de", "de-DE", "de-AT", "de-CH",
	"pt", "pt-BR", "pt-PT",
	"zh", "zh-Hans", "zh-Hant", "zh-CN", "zh-TW", "zh-HK", "yue",
	"ja", "ja-JP", "ko", "ko-KR",
	"ar", "ar-SA", "ar-AE", "ar-EG", "ar-MA", "ar-IQ",
	"it", "it-IT", "it-CH", "nl", "nl-NL", "nl-BE",
	"ru", "ru-RU", "uk", "uk-UA", "pl", "pl-PL", "tr", "tr-TR",
	"id", "id-ID", "ms", "ms-MY", "vi", "vi-VN", "th", "th-TH", "fil",
	"he", "he-IL", "fa", "fa-IR", "sv", "sv-SE", "da", "da-DK", "nb", "nb-NO", "fi", "fi-FI",
	"el", "el-GR", "cs", "cs-CZ", "ro", "ro-RO", "hu", "hu-HU", "bg", "hr", "sk", "sl",
	"hi", "bn", "te", "mr", "ta", "gu", "kn", "ml", "pa", "ur", "or", "as", "ne", "sa", "ks", "sd",
	"mai", "bho", "kok", "mni", "sat", "doi",
	"sr", "sr-Latn", "sr-Cyrl", "sw", "sw-KE", "am", "am-ET", "yo", "zu", "af",
	"ceb", "haw", "ast", "gsw", "sco", "kab", "fur", "nds", "scn", "vec",
];

interface LanguageEntry {
	code: string;
	group: "Major Global Languages" | "Regional & Script Variants" | "All World Languages (A–Z)";
	label: string;
}

function getAllLanguageEntries(): LanguageEntry[] {
	const seen = new Set<string>();
	const result: LanguageEntry[] = [];
	const popularSet = new Set([
		"en", "en-US", "en-GB", "es", "fr", "de", "pt", "pt-BR",
		"zh-Hans", "zh-Hant", "ja", "ko", "ar", "hi", "ru", "id", "it", "nl", "tr", "vi", "th", "pl",
	]);

	let enDisplay: Intl.DisplayNames | null = null;
	try {
		enDisplay = new Intl.DisplayNames(["en"], { type: "language" });
	} catch {
		enDisplay = null;
	}

	const formatLang = (code: string, group: LanguageEntry["group"]) => {
		if (seen.has(code)) return;
		let enName = "";
		try {
			enName = enDisplay?.of(code) ?? "";
		} catch {
			enName = "";
		}
		if (!enName || enName.toLowerCase() === code.toLowerCase() || /^unknown/i.test(enName)) return;
		let nativeName = "";
		try {
			const natDisplay = new Intl.DisplayNames([code], { type: "language" });
			const candidate = natDisplay.of(code) ?? "";
			if (candidate && candidate.toLowerCase() !== enName.toLowerCase() && candidate.toLowerCase() !== code.toLowerCase()) {
				nativeName = candidate;
			}
		} catch {
			nativeName = "";
		}
		seen.add(code);
		result.push({
			code,
			group,
			label: `${enName}${nativeName ? ` / ${nativeName}` : ""} (${code})`,
		});
	};

	for (const code of REGIONAL_AND_EXTENDED_LANGUAGES) {
		formatLang(code, popularSet.has(code) ? "Major Global Languages" : code.includes("-") ? "Regional & Script Variants" : "All World Languages (A–Z)");
	}

	const alpha = "abcdefghijklmnopqrstuvwxyz";
	const allTwoLetter: Array<{ code: string; name: string }> = [];
	for (const c1 of alpha) {
		for (const c2 of alpha) {
			const code = c1 + c2;
			if (seen.has(code)) continue;
			try {
				const name = enDisplay?.of(code) ?? "";
				if (name && name.toLowerCase() !== code && !/^unknown/i.test(name)) {
					allTwoLetter.push({ code, name });
				}
			} catch {
				/* Skip unsupported */
			}
		}
	}
	allTwoLetter.sort((a, b) => a.name.localeCompare(b.name));
	for (const item of allTwoLetter) {
		formatLang(item.code, "All World Languages (A–Z)");
	}

	return result;
}

const MANUAL_UTC_OFFSETS = [
	"-12:00", "-11:30", "-11:00", "-10:30", "-10:00", "-09:30", "-09:00", "-08:30", "-08:00",
	"-07:30", "-07:00", "-06:30", "-06:00", "-05:30", "-05:00", "-04:30", "-04:00", "-03:30",
	"-03:00", "-02:30", "-02:00", "-01:30", "-01:00", "-00:30", "+00:00", "+00:30", "+01:00",
	"+01:30", "+02:00", "+02:30", "+03:00", "+03:30", "+04:00", "+04:30", "+05:00", "+05:30",
	"+05:45", "+06:00", "+06:30", "+07:00", "+07:30", "+08:00", "+08:30", "+08:45", "+09:00",
	"+09:30", "+10:00", "+10:30", "+11:00", "+11:30", "+12:00", "+12:45", "+13:00", "+13:45",
	"+14:00",
];

const NON_COUNTRY_STANDARD_ZONES = [
	"Etc/UTC",
	"Etc/GMT",
	...Array.from({ length: 14 }, (_, idx) => `Etc/GMT-${idx + 1}`),
	...Array.from({ length: 12 }, (_, idx) => `Etc/GMT+${idx + 1}`),
	"EST",
	"EST5EDT",
	"CST6CDT",
	"MST7MDT",
	"PST8PDT",
	"CET",
	"EET",
	"WET",
	"MET",
	"HST",
];

const FALLBACK_TIMEZONES = [
	"UTC",
	"Africa/Cairo",
	"Africa/Johannesburg",
	"Africa/Lagos",
	"Africa/Nairobi",
	"America/Anchorage",
	"America/Argentina/Buenos_Aires",
	"America/Chicago",
	"America/Denver",
	"America/Los_Angeles",
	"America/Mexico_City",
	"America/New_York",
	"America/Phoenix",
	"America/Sao_Paulo",
	"America/Toronto",
	"Asia/Bangkok",
	"Asia/Colombo",
	"Asia/Dhaka",
	"Asia/Dubai",
	"Asia/Hong_Kong",
	"Asia/Jakarta",
	"Asia/Jerusalem",
	"Asia/Karachi",
	"Asia/Kathmandu",
	"Asia/Kolkata",
	"Asia/Kuala_Lumpur",
	"Asia/Manila",
	"Asia/Riyadh",
	"Asia/Seoul",
	"Asia/Shanghai",
	"Asia/Singapore",
	"Asia/Tokyo",
	"Atlantic/Reykjavik",
	"Australia/Melbourne",
	"Australia/Perth",
	"Australia/Sydney",
	"Europe/Amsterdam",
	"Europe/Berlin",
	"Europe/Dublin",
	"Europe/Istanbul",
	"Europe/London",
	"Europe/Madrid",
	"Europe/Moscow",
	"Europe/Paris",
	"Europe/Rome",
	"Europe/Zurich",
	"Pacific/Auckland",
	"Pacific/Honolulu",
];

interface TimezoneEntry {
	id: string;
	group: string;
	label: string;
	offset: string;
}

function formatTimezoneOffset(tz: string, sampleDate: Date): string {
	if (tz === "UTC" || tz === "Etc/UTC") return "UTC+0";
	try {
		const parts = new Intl.DateTimeFormat("en-US", {
			timeZone: tz,
			timeZoneName: "shortOffset",
		}).formatToParts(sampleDate);
		const raw = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
		return raw.replace(/^GMT/, "UTC") || "UTC";
	} catch {
		return "UTC";
	}
}

function isSupportedTimeZone(tz: string): boolean {
	try {
		return Boolean(new Intl.DateTimeFormat("en", { timeZone: tz }).resolvedOptions().timeZone);
	} catch {
		return false;
	}
}

function getAllTimezoneEntries(): TimezoneEntry[] {
	const supported =
		typeof Intl !== "undefined" && typeof (Intl as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf === "function"
			? (Intl as { supportedValuesOf: (key: string) => string[] }).supportedValuesOf("timeZone")
			: FALLBACK_TIMEZONES;
	const now = new Date();
	const entries: TimezoneEntry[] = [];
	const seen = new Set<string>();

	const pushEntry = (id: string, group: string, label: string, offset: string) => {
		if (seen.has(id) || !isSupportedTimeZone(id)) return;
		seen.add(id);
		entries.push({ id, group, offset, label });
	};

	// 1. Country-independent UTC & Manual Offsets
	pushEntry("UTC", "UTC & Manual Offsets (No Country)", "UTC (Coordinated Universal Time · UTC+0)", "UTC+0");
	pushEntry("GMT", "UTC & Manual Offsets (No Country)", "GMT (Greenwich Mean Time · UTC+0)", "UTC+0");
	for (const offset of MANUAL_UTC_OFFSETS) {
		pushEntry(offset, "UTC & Manual Offsets (No Country)", `UTC${offset} (Manual Offset)`, `UTC${offset}`);
	}

	// 2. Non-country standard / Etc zones & abbreviations
	for (const zoneId of NON_COUNTRY_STANDARD_ZONES) {
		const offset = formatTimezoneOffset(zoneId, now);
		pushEntry(zoneId, "Non-Country Zones (Etc & Abbreviations)", `${zoneId} (${offset})`, offset);
	}

	// 3. Regional / Country-based IANA cities
	for (const id of [...supported, ...FALLBACK_TIMEZONES]) {
		const offset = formatTimezoneOffset(id, now);
		const slash = id.indexOf("/");
		const group = slash > 0 ? id.slice(0, slash) : "Other Non-Country Zones";
		const city = slash > 0 ? id.slice(slash + 1).replace(/_/g, " ") : id;
		pushEntry(id, group, `${city} (${id} · ${offset})`, offset);
	}

	return entries;
}

type FieldDef = {
	key: keyof ThemeAppearanceSettings;
	label: string;
	type: "text" | "url" | "number" | "color" | "checkbox";
	min?: number;
	max?: number;
	maxLength?: number;
	placeholder?: string;
};

interface PanelProps {
	draft: ThemeAppearanceSettings;
	siteDraft: EmDashSiteSettingsDraft;
	setValue: (key: keyof ThemeAppearanceSettings, value: string | number | boolean) => void;
	setSiteField: <K extends keyof EmDashSiteSettingsDraft>(key: K, value: EmDashSiteSettingsDraft[K]) => void;
	setSeoField: <K extends keyof EmDashSiteSettingsDraft["seo"]>(key: K, value: EmDashSiteSettingsDraft["seo"][K]) => void;
	renderField: (field: FieldDef) => React.ReactNode;
	renderSectionSaveBar: (label: string) => React.ReactNode;
	uploadingSeoImage?: boolean;
	onUploadSeoImage?: (event: React.ChangeEvent<HTMLInputElement>) => void;
	onClearSeoImage?: () => void;
}

export function SiteSettingsFormattingPanel({
	draft,
	siteDraft,
	setValue,
	setSiteField,
	renderField,
	renderSectionSaveBar,
}: PanelProps) {
	const [langFilter, setLangFilter] = React.useState("");
	const [tzFilter, setTzFilter] = React.useState("");
	const allLanguages = React.useMemo(() => getAllLanguageEntries(), []);
	const groupedLanguages = React.useMemo(() => {
		const q = langFilter.trim().toLowerCase();
		const filtered = q
			? allLanguages.filter(
					(lang) => lang.code.toLowerCase().includes(q) || lang.label.toLowerCase().includes(q),
				)
			: allLanguages;
		const map = new Map<LanguageEntry["group"], LanguageEntry[]>();
		for (const item of filtered) {
			const bucket = map.get(item.group) ?? [];
			bucket.push(item);
			map.set(item.group, bucket);
		}
		return Array.from(map.entries());
	}, [allLanguages, langFilter]);
	const hasExactLanguage = allLanguages.some((l) => l.code === draft.siteLanguage);
	const allTimezones = React.useMemo(() => getAllTimezoneEntries(), []);
	const groupedTimezones = React.useMemo(() => {
		const q = tzFilter.trim().toLowerCase();
		const filtered = q
			? allTimezones.filter(
					(tz) =>
						tz.id.toLowerCase().includes(q) ||
						tz.label.toLowerCase().includes(q) ||
						tz.offset.toLowerCase().includes(q),
				)
			: allTimezones;
		const map = new Map<string, TimezoneEntry[]>();
		for (const item of filtered) {
			const bucket = map.get(item.group) ?? [];
			bucket.push(item);
			map.set(item.group, bucket);
		}
		return Array.from(map.entries());
	}, [allTimezones, tzFilter]);
	const hasExactTimezone = allTimezones.some((tz) => tz.id === siteDraft.timezone);

	return (
		<div className="space-y-5">
			<div className="space-y-4 rounded-xl border p-4">
				<div className="space-y-1">
					<h2 className="text-lg font-semibold">General Site Identity, Language &amp; Localization</h2>
					<p className="text-xs text-kumo-muted">Manage your Site Title, Tagline, Canonical Site URL, HTML Language, Timezone, and Search Visibility in one place.</p>
				</div>
				<div className="grid gap-3 md:grid-cols-2">
					<label className="grid gap-1 text-sm">
						<span className="font-medium">Site Title</span>
						<input
							className="w-full rounded-md border px-3 py-2"
							type="text"
							maxLength={100}
							value={siteDraft.title}
							onChange={(e) => setSiteField("title", e.currentTarget.value)}
						/>
					</label>
					<label className="grid gap-1 text-sm">
						<span className="font-medium">Tagline</span>
						<input
							className="w-full rounded-md border px-3 py-2"
							type="text"
							maxLength={160}
							placeholder="Exploring the Future"
							value={siteDraft.tagline}
							onChange={(e) => setSiteField("tagline", e.currentTarget.value)}
						/>
					</label>
					<label className="grid gap-1 text-sm">
						<span className="font-medium">Site Address (URL)</span>
						<input
							className="w-full rounded-md border px-3 py-2"
							type="url"
							placeholder="https://example.com"
							value={siteDraft.url}
							onChange={(e) => setSiteField("url", e.currentTarget.value)}
						/>
					</label>
					<div className="grid gap-1 text-sm">
						<span className="flex items-center justify-between font-medium">
							<span>Site Language (All World Languages · {allLanguages.length})</span>
							<code className="text-xs">{draft.siteLanguage || "en"}</code>
						</span>
						<input
							className="w-full rounded-md border px-3 py-1.5 text-xs"
							type="search"
							placeholder="Search language (e.g. English, Español, Français, العربية, 日本語)…"
							value={langFilter}
							onChange={(e) => setLangFilter(e.currentTarget.value)}
						/>
						<select
							className="w-full rounded-md border px-3 py-2"
							aria-label="Site Language (HTML & RSS)"
							value={hasExactLanguage ? draft.siteLanguage : "__custom__"}
							onChange={(e) => {
								if (e.currentTarget.value !== "__custom__") setValue("siteLanguage", e.currentTarget.value);
							}}
						>
							{!hasExactLanguage && (
								<option value="__custom__">Custom ({draft.siteLanguage})</option>
							)}
							{groupedLanguages.map(([groupName, entries]) => (
								<optgroup key={groupName} label={groupName}>
									{entries.map((lang) => (
										<option key={`${groupName}-${lang.code}`} value={lang.code}>{lang.label}</option>
									))}
								</optgroup>
							))}
						</select>
						<input
							className="w-full rounded-md border px-3 py-1.5 font-mono text-xs"
							type="text"
							maxLength={20}
							placeholder="Or type BCP-47 language tag (e.g. en, es, fr, de, ja, zh-Hans)"
							value={draft.siteLanguage}
							onChange={(e) => setValue("siteLanguage", e.currentTarget.value)}
						/>
					</div>
					<div className="grid gap-1 text-sm">
						<span className="flex items-center justify-between font-medium">
							<span>Timezone (Complete IANA List · {allTimezones.length})</span>
							<code className="text-xs">{siteDraft.timezone || "UTC"}</code>
						</span>
						<input
							className="w-full rounded-md border px-3 py-1.5 text-xs"
							type="search"
							placeholder="Search timezone (e.g. UTC, New York, London, Tokyo, Paris, +00:00)…"
							value={tzFilter}
							onChange={(e) => setTzFilter(e.currentTarget.value)}
						/>
						<select
							className="w-full rounded-md border px-3 py-2"
							aria-label="Timezone (Complete IANA List)"
							value={hasExactTimezone ? siteDraft.timezone : "__custom__"}
							onChange={(e) => {
								if (e.currentTarget.value !== "__custom__") setSiteField("timezone", e.currentTarget.value);
							}}
						>
							{!hasExactTimezone && (
								<option value="__custom__">Custom ({siteDraft.timezone || "UTC"})</option>
							)}
							{groupedTimezones.map(([groupName, entries]) => (
								<optgroup key={groupName} label={groupName}>
									{entries.map((tz) => (
										<option key={tz.id} value={tz.id}>{tz.label}</option>
									))}
								</optgroup>
							))}
						</select>
						<input
							className="w-full rounded-md border px-3 py-1.5 font-mono text-xs"
							type="text"
							placeholder="Or type IANA ID or Offset (e.g. UTC, America/New_York, Europe/London, +02:00)"
							value={siteDraft.timezone}
							onChange={(e) => setSiteField("timezone", e.currentTarget.value)}
						/>
					</div>
					<label className="flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm">
						<input
							type="checkbox"
							className="mt-1"
							checked={siteDraft.staging}
							onChange={(e) => setSiteField("staging", e.currentTarget.checked)}
						/>
						<span>
							<strong className="block font-medium">Search engine visibility (Discourage indexing)</strong>
							<span className="block text-xs text-kumo-muted">Adds noindex/nofollow meta &amp; blocks crawlers in robots.txt while staging.</span>
						</span>
					</label>
				</div>
				{renderSectionSaveBar("Save General Identity")}
			</div>

			<div className="space-y-4 rounded-xl border p-4">
				<div className="space-y-1">
					<h2 className="text-lg font-semibold">Date, Writing &amp; Article Formatting</h2>
					<p className="text-xs text-kumo-muted">Control how dates, reading speed, external links, archive pages, and RSS syndication format content across your site.</p>
				</div>
				<div className="grid gap-3 md:grid-cols-2">
					<label className="grid gap-1 text-sm">
						<span className="font-medium">Date Format</span>
						<select
							className="w-full rounded-md border px-3 py-2"
							value={draft.dateFormatStyle}
							onChange={(e) => {
								const nextStyle = e.currentTarget.value as DateFormatStyle;
								setValue("dateFormatStyle", nextStyle);
								setSiteField("dateFormat", DATE_STYLE_LABELS[nextStyle].example);
							}}
						>
							{DATE_FORMAT_STYLES.map((style) => (
								<option key={style} value={style}>
									{DATE_STYLE_LABELS[style].label} — e.g. {DATE_STYLE_LABELS[style].example}
								</option>
							))}
						</select>
					</label>
					{renderField({ key: "readingWordsPerMinute", label: "Reading time speed (Words / Minute, 120–350)", type: "number", min: 120, max: 350 })}
					{renderField({ key: "showReadingTime", label: "Show estimated reading time badge on cards & posts", type: "checkbox" })}
					{renderField({ key: "openExternalLinksNewTab", label: "Open external links in article content in a new tab", type: "checkbox" })}
				</div>
			</div>

			<div className="space-y-4 rounded-xl border p-4">
				<div className="space-y-1">
					<h2 className="text-lg font-semibold">Reading Experience, Archives &amp; Syndication</h2>
					<p className="text-xs text-kumo-muted">Set archive post count, sorting filter, RSS feed limits, and interactive reader controls.</p>
				</div>
				<div className="grid gap-3 md:grid-cols-2">
					<label className="grid gap-1 text-sm">
						<span className="font-medium">Blog / Archive pages show at most (Posts per page)</span>
						<input
							className="w-full rounded-md border px-3 py-2"
							type="number"
							min={4}
							max={30}
							value={draft.archivePostsPerPage}
							onChange={(e) => {
								const n = Math.min(30, Math.max(4, Number(e.currentTarget.value) || 10));
								setValue("archivePostsPerPage", n);
								setSiteField("postsPerPage", n);
							}}
						/>
					</label>
					{renderField({ key: "rssItemLimit", label: "Syndication feeds show the most recent (RSS items, 5–50)", type: "number", min: 5, max: 50 })}
					{renderField({ key: "archiveHeading", label: "Archive page heading", type: "text", maxLength: 60 })}
					{renderField({ key: "archiveSubtitle", label: "Archive page subtitle", type: "text", maxLength: 200 })}
					{renderField({ key: "archiveSortVisible", label: "Show Sort by filter on All Posts (Newest, Popular, Oldest, Title)", type: "checkbox" })}
					{renderField({ key: "rssFeedEnabled", label: "Advertise RSS feed link (<link rel='alternate'>) in HTML head", type: "checkbox" })}
					{renderField({ key: "rssIncludeExcerpts", label: "Include article excerpts in RSS feed items (unchecked = title only)", type: "checkbox" })}
				</div>

				<div className="space-y-2 border-t pt-3">
					<span className="block text-sm font-medium">Article Reader Features</span>
					<div className="grid gap-2.5 md:grid-cols-2">
						{renderField({ key: "articleTtsEnabled", label: "Listen button (Play/Pause TTS + audio options drawer)", type: "checkbox" })}
						{renderField({ key: "articleShareEnabled", label: "Share button & modern icon-row Share modal", type: "checkbox" })}
						{renderField({ key: "articleSelectionToolbarEnabled", label: "Floating Copy & Share popup when selecting text", type: "checkbox" })}
						{renderField({ key: "articleReactionsEnabled", label: "Like, Save & Author Follow buttons", type: "checkbox" })}
						{renderField({ key: "articleTocEnabled", label: "Table of Contents (desktop sidebar & mobile toggle)", type: "checkbox" })}
						{renderField({ key: "articlePrevNextEnabled", label: "Previous / Next post links below article", type: "checkbox" })}
						{renderField({ key: "articleLatestSectionEnabled", label: "Latest stories grid below article", type: "checkbox" })}
						{renderField({ key: "articlePopularSectionEnabled", label: "Popular stories grid below article", type: "checkbox" })}
					</div>
				</div>
				{renderSectionSaveBar("Save Reading & Formatting")}
			</div>

			<PermalinkSettingsCard siteOrigin={siteDraft.url} />
		</div>
	);
}

export function SeoSettingsPanel({
	draft,
	siteDraft,
	setValue,
	setSeoField,
	renderField,
	renderSectionSaveBar,
	uploadingSeoImage,
	onUploadSeoImage,
	onClearSeoImage,
}: PanelProps) {
	type SeoSubTab = "appearance" | "optimizer" | "linking" | "redirects" | "crawl";
	const [seoSubTab, setSeoSubTab] = React.useState<SeoSubTab>("appearance");
	const [requestedOptimizerSlug, setRequestedOptimizerSlug] = React.useState("");

	const activeSep = draft.seoTitleSeparator || siteDraft.seo.titleSeparator || "|";
	const previewTitle = `${siteDraft.title || "MRKRN"} ${activeSep} ${siteDraft.tagline || "Exploring the Future"}`;
	const previewPostTitle = resolveSeoTemplate(draft.seoPostTitleTemplate || "%%title%% %%sep%% %%sitename%%", {
		title: "Inside the Deterministic Inference Engine",
		sitename: siteDraft.title || "MRKRN",
		tagline: siteDraft.tagline || "Exploring the Future",
		sep: activeSep,
		category: "AI",
	});
	const previewDesc = draft.siteMetaDescription || "Independent technology publication.";
	const activeOgImageUrl = draft.seoDefaultOgImageUrl || siteDraft.seo.defaultOgImage?.url || "/og-mrkrn.svg";

	const seoTabs: Array<{ id: SeoSubTab; label: string }> = [
		{ id: "appearance", label: "Search Appearance & Templates" },
		{ id: "optimizer", label: "Post Optimizer & Keyphrases" },
		{ id: "linking", label: "Internal Links & Orphans" },
		{ id: "redirects", label: "Redirects & 404 Monitor" },
		{ id: "crawl", label: "Schema, Crawl, Robots & RSS" },
	];

	return (
		<div className="space-y-5">
			<div className="flex flex-wrap items-center gap-2 rounded-xl border p-2">
				{seoTabs.map((tab) => {
					const active = seoSubTab === tab.id;
					return (
						<button
							key={tab.id}
							type="button"
							onClick={() => setSeoSubTab(tab.id)}
							className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
							style={
								active
									? { borderColor: draft.brandAccentColor, background: `${draft.brandAccentColor}18`, color: draft.brandAccentColor }
									: undefined
							}
						>
							{tab.label}
						</button>
					);
				})}
			</div>

			{seoSubTab === "appearance" && (
				<div className="space-y-4 rounded-xl border p-4">
					<div className="space-y-1">
						<h2 className="text-lg font-semibold">Search Appearance, Title Templates &amp; Social Cards</h2>
						<p className="text-xs text-kumo-muted">
							Configure search engine title templates, separator, homepage meta description, and Open Graph defaults.
							Available tokens: <code>%%title%%</code> <code>%%sitename%%</code> <code>%%tagline%%</code> <code>%%sep%%</code> <code>%%term%%</code> <code>%%category%%</code> <code>%%year%%</code>
						</p>
					</div>

					<div className="rounded-lg border p-3.5" style={{ background: draft.lightSurface, color: draft.lightText, borderColor: draft.lightBorder }}>
						<div className="text-[11px] uppercase tracking-wider" style={{ color: draft.lightMutedText }}>Live Search Result Snippet Preview</div>
						<div className="mt-1 text-xs" style={{ color: draft.lightMutedText }}>{siteDraft.url || "https://mrkrn.com"}</div>
						<div className="text-base font-semibold" style={{ color: "#1a0dab" }}>{previewTitle}</div>
						<p className="mt-0.5 text-xs" style={{ color: draft.lightMutedText }}>{previewDesc}</p>
						<div className="mt-2 border-t pt-2 text-xs" style={{ borderColor: draft.lightBorder, color: draft.lightMutedText }}>
							Sample Article Title Preview: <strong style={{ color: draft.lightText }}>{previewPostTitle}</strong>
						</div>
					</div>

					<div className="space-y-2">
						<span className="block text-sm font-medium">Title Separator</span>
						<div className="flex flex-wrap gap-2">
							{SEO_TITLE_SEPARATORS.map((sep) => {
								const active = draft.seoTitleSeparator === sep;
								const label = sep === "" ? "Auto ( | / — )" : sep;
								return (
									<button
										key={sep || "auto"}
										type="button"
										onClick={() => {
											setValue("seoTitleSeparator", sep);
											setSeoField("titleSeparator", sep || "|");
										}}
										className="rounded-md border px-3 py-1.5 text-sm font-semibold"
										style={active ? { borderColor: draft.brandAccentColor, background: `${draft.brandAccentColor}18`, color: draft.brandAccentColor } : undefined}
									>
										{label}
									</button>
								);
							})}
						</div>
					</div>

					<div className="grid gap-3 md:grid-cols-2">
						{renderField({ key: "seoPostTitleTemplate", label: "Post Title Template", type: "text", maxLength: 140, placeholder: "%%title%% %%sep%% %%sitename%%" })}
						{renderField({ key: "seoCategoryTitleTemplate", label: "Category Archive Title Template", type: "text", maxLength: 140, placeholder: "%%term%% %%sep%% %%sitename%%" })}
						{renderField({ key: "seoTagTitleTemplate", label: "Tag Archive Title Template", type: "text", maxLength: 140, placeholder: "%%term%% Archives %%sep%% %%sitename%%" })}
						{renderField({ key: "seoArchiveTitleTemplate", label: "All Posts Archive Title Template", type: "text", maxLength: 140, placeholder: "%%title%% %%sep%% %%sitename%%" })}
					</div>

					<label className="grid gap-1 text-sm">
						<span className="flex items-center justify-between font-medium">
							<span>Homepage &amp; Fallback Meta Description</span>
							<code className="text-xs">{draft.siteMetaDescription.length}/300</code>
						</span>
						<textarea
							className="w-full rounded-md border px-3 py-2 text-sm"
							rows={2}
							maxLength={300}
							placeholder="Independent technology publication covering AI, systems, cybersecurity, cloud, and digital policy."
							value={draft.siteMetaDescription}
							onChange={(e) => setValue("siteMetaDescription", e.currentTarget.value)}
						/>
					</label>

					<div className="grid gap-3 md:grid-cols-2">
						<label className="grid gap-1 text-sm">
							<span className="font-medium">Default Search Engine Robots Meta</span>
							<select
								className="w-full rounded-md border px-3 py-2"
								value={draft.seoDefaultRobots}
								onChange={(e) => setValue("seoDefaultRobots", e.currentTarget.value)}
							>
								{SEO_ROBOTS_OPTIONS.map((opt) => (
									<option key={opt} value={opt}>{opt}</option>
								))}
							</select>
						</label>
						{renderField({ key: "seoArchiveNoindex", label: "Set archive, category, tag & search pages to noindex (prevent duplicate crawl)", type: "checkbox" })}
						<label className="grid gap-1 text-sm">
							<span className="font-medium">Twitter / X Card Type</span>
							<select
								className="w-full rounded-md border px-3 py-2"
								value={draft.seoTwitterCardType}
								onChange={(e) => setValue("seoTwitterCardType", e.currentTarget.value)}
							>
								{SEO_TWITTER_CARDS.map((card) => (
									<option key={card} value={card}>
										{card === "summary_large_image" ? "Large Image Card (summary_large_image)" : "Compact Summary Card (summary)"}
									</option>
								))}
							</select>
						</label>
						<label className="grid gap-1 text-sm md:col-span-2">
							<span className="font-medium">Default Open Graph / Social Share Image URL (optional fallback override)</span>
							<input
								className="w-full rounded-md border px-3 py-2"
								type="text"
								placeholder="Leave blank to use uploaded Social Share Image below (or /og-mrkrn.svg)"
								value={draft.seoDefaultOgImageUrl}
								onChange={(e) => setValue("seoDefaultOgImageUrl", e.currentTarget.value)}
							/>
						</label>
						<div className="space-y-2.5 rounded-lg border p-3 md:col-span-2">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<div>
									<div className="text-sm font-medium">Default Social Share / Open Graph Image (1200×630)</div>
									<p className="text-xs text-kumo-muted">Upload a PNG, JPG, WebP, or SVG image directly to the Media Library and sync it as your default SEO share image.</p>
								</div>
								<div className="flex flex-wrap gap-2">
									<label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium">
										<span>{uploadingSeoImage ? "Uploading…" : "Upload SEO Image"}</span>
										<input
											className="sr-only"
											type="file"
											accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
											disabled={Boolean(uploadingSeoImage)}
											onChange={onUploadSeoImage}
										/>
									</label>
									{siteDraft.seo.defaultOgImage && (
										<button
											type="button"
											className="rounded-md border px-2.5 py-1.5 text-xs"
											disabled={Boolean(uploadingSeoImage)}
											onClick={onClearSeoImage}
										>
											Clear Image
										</button>
									)}
								</div>
							</div>
							<div className="flex flex-wrap items-center gap-3">
								<img
									src={activeOgImageUrl}
									alt={siteDraft.seo.defaultOgImage?.alt || "SEO Social Share Preview"}
									className="rounded border object-cover"
									style={{ width: "160px", height: "84px" }}
								/>
								<div className="min-w-0 flex-1 space-y-1.5">
									<div className="text-xs text-kumo-muted">
										Active OG Source: <code>{siteDraft.seo.defaultOgImage ? `Media Library (${siteDraft.seo.defaultOgImage.mediaId})` : draft.seoDefaultOgImageUrl ? "Custom URL" : "/og-mrkrn.svg"}</code>
									</div>
									{siteDraft.seo.defaultOgImage && (
										<label className="grid gap-1 text-xs">
											<span className="font-medium">OG Image Alt Text</span>
											<input
												className="w-full rounded-md border px-2.5 py-1.5 text-sm"
												type="text"
												maxLength={160}
												placeholder="Describe the social share preview image…"
												value={siteDraft.seo.defaultOgImage.alt}
												onChange={(e) =>
													setSeoField("defaultOgImage", {
														...siteDraft.seo.defaultOgImage!,
														alt: e.currentTarget.value,
													})
												}
											/>
										</label>
									)}
								</div>
							</div>
						</div>
					</div>
					{renderSectionSaveBar("Save Search Appearance & Templates")}
				</div>
			)}

			{seoSubTab === "optimizer" && (
				<SeoStudioPanel
					mode="analyzer"
					siteTitle={siteDraft.title || "MRKRN"}
					siteTagline={siteDraft.tagline || "Exploring the Future"}
					siteUrl={siteDraft.url || "https://mrkrn.com"}
					titleSeparator={activeSep}
					postTitleTemplate={draft.seoPostTitleTemplate}
					accentColor={draft.brandAccentColor}
					lightSurface={draft.lightSurface}
					lightText={draft.lightText}
					lightMutedText={draft.lightMutedText}
					lightBorder={draft.lightBorder}
					requestedSlug={requestedOptimizerSlug}
				/>
			)}

			{seoSubTab === "linking" && (
				<SeoStudioPanel
					mode="linking"
					siteTitle={siteDraft.title || "MRKRN"}
					siteTagline={siteDraft.tagline || "Exploring the Future"}
					siteUrl={siteDraft.url || "https://mrkrn.com"}
					titleSeparator={activeSep}
					postTitleTemplate={draft.seoPostTitleTemplate}
					accentColor={draft.brandAccentColor}
					lightSurface={draft.lightSurface}
					lightText={draft.lightText}
					lightMutedText={draft.lightMutedText}
					lightBorder={draft.lightBorder}
					onOpenOptimizerForSlug={(slug) => {
						setRequestedOptimizerSlug(slug);
						setSeoSubTab("optimizer");
					}}
				/>
			)}

			{seoSubTab === "redirects" && (
				<SeoStudioPanel
					mode="redirects"
					siteTitle={siteDraft.title || "MRKRN"}
					siteTagline={siteDraft.tagline || "Exploring the Future"}
					siteUrl={siteDraft.url || "https://mrkrn.com"}
					titleSeparator={activeSep}
					postTitleTemplate={draft.seoPostTitleTemplate}
					accentColor={draft.brandAccentColor}
					lightSurface={draft.lightSurface}
					lightText={draft.lightText}
					lightMutedText={draft.lightMutedText}
					lightBorder={draft.lightBorder}
				/>
			)}

			{seoSubTab === "crawl" && (
				<div className="space-y-4 rounded-xl border p-4">
					<div className="space-y-1">
						<h2 className="text-lg font-semibold">Structured Data Schema, Rich Snippets, Crawl Rules &amp; RSS Attribution</h2>
						<p className="text-xs text-kumo-muted">Configure JSON-LD Graph types, expanded rich search previews, site verification, robots.txt, and RSS feed copyright attribution.</p>
					</div>

					<div className="grid gap-3 md:grid-cols-2">
						<label className="grid gap-1 text-sm">
							<span className="font-medium">Publisher Schema.org @type</span>
							<select
								className="w-full rounded-md border px-3 py-2"
								value={draft.seoSchemaOrgType}
								onChange={(e) => setValue("seoSchemaOrgType", e.currentTarget.value)}
							>
								{SEO_SCHEMA_TYPES.map((schemaType) => (
									<option key={schemaType} value={schemaType}>{schemaType}</option>
								))}
							</select>
						</label>
						<label className="grid gap-1 text-sm">
							<span className="font-medium">Article Schema.org @type</span>
							<select
								className="w-full rounded-md border px-3 py-2"
								value={draft.seoArticleSchemaType}
								onChange={(e) => setValue("seoArticleSchemaType", e.currentTarget.value)}
							>
								{SEO_ARTICLE_SCHEMA_TYPES.map((schemaType) => (
									<option key={schemaType} value={schemaType}>{schemaType}</option>
								))}
							</select>
						</label>
						{renderField({ key: "seoBreadcrumbSchemaEnabled", label: "Emit Schema.org BreadcrumbList JSON-LD on inner pages & articles", type: "checkbox" })}
						{renderField({ key: "seoRichSnippetMaxPreview", label: "Enable expanded rich snippets (max-image-preview:large & max-snippet:-1 robots directives)", type: "checkbox" })}
					</div>

					<div className="grid gap-3 md:grid-cols-2">
						<label className="grid gap-1 text-sm">
							<span className="font-medium">Google Site Verification Code</span>
							<input
								className="w-full rounded-md border px-3 py-2 font-mono text-xs"
								type="text"
								maxLength={100}
								placeholder="google-site-verification token"
								value={siteDraft.seo.googleVerification}
								onChange={(e) => setSeoField("googleVerification", e.currentTarget.value)}
							/>
						</label>
						<label className="grid gap-1 text-sm">
							<span className="font-medium">Bing Webmaster Verification Code</span>
							<input
								className="w-full rounded-md border px-3 py-2 font-mono text-xs"
								type="text"
								maxLength={100}
								placeholder="msvalidate.01 token"
								value={siteDraft.seo.bingVerification}
								onChange={(e) => setSeoField("bingVerification", e.currentTarget.value)}
							/>
						</label>
					</div>

					<label className="flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm">
						<input
							type="checkbox"
							className="mt-1"
							checked={siteDraft.seo.disallowAiTraining}
							onChange={(e) => setSeoField("disallowAiTraining", e.currentTarget.checked)}
						/>
						<span>
							<strong className="block font-medium">Block AI Training Crawlers in robots.txt</strong>
							<span className="block text-xs text-kumo-muted">Automatically disallows GPTBot, CCBot, ClaudeBot, Google-Extended, and anthropic-ai.</span>
						</span>
					</label>

					<label className="grid gap-1 text-sm">
						<span className="font-medium">RSS Feed Attribution Footer (anti-scraper backlink appended in /rss.xml)</span>
						<span className="text-xs text-kumo-muted">
							Tokens: <code>%%postlink%%</code> <code>%%sitename%%</code> <code>%%sitelink%%</code>
						</span>
						<textarea
							className="w-full rounded-md border px-3 py-2 font-mono text-xs"
							rows={2}
							maxLength={400}
							placeholder={"The post %%postlink%% appeared first on %%sitelink%%."}
							value={draft.seoRssFooterHtml}
							onChange={(e) => setValue("seoRssFooterHtml", e.currentTarget.value)}
						/>
					</label>

					<label className="grid gap-1 text-sm">
						<span className="font-medium">Custom robots.txt Rules (optional, blank = auto-generated)</span>
						<textarea
							className="w-full rounded-md border px-3 py-2 font-mono text-xs"
							rows={4}
							maxLength={5000}
							placeholder={"User-agent: *\nAllow: /\nDisallow: /_emdash/"}
							value={siteDraft.seo.robotsTxt}
							onChange={(e) => setSeoField("robotsTxt", e.currentTarget.value)}
						/>
					</label>
					{renderSectionSaveBar("Save Schema, Robots & RSS Settings")}
				</div>
			)}
		</div>
	);
}

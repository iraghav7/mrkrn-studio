export type SeoTrafficRating = "good" | "ok" | "bad";
export { normalizePostSeoOverride, type PostSeoOverride } from "./theme-settings.mjs";

export interface SeoCheckResult {
	id: string;
	rating: SeoTrafficRating;
	message: string;
}

export interface ContentSeoAnalysisInput {
	title: string;
	seoTitle?: string;
	slug?: string;
	metaDescription?: string;
	contentText: string;
	headings?: string[];
	internalLinksCount?: number;
	outboundLinksCount?: number;
	imagesCount?: number;
	focusKeyphrase?: string;
	synonyms?: string;
	isCornerstone?: boolean;
}

export interface ContentSeoReport {
	seoScore: number;
	seoRating: SeoTrafficRating;
	readabilityScore: number;
	readabilityRating: SeoTrafficRating;
	wordCount: number;
	sentenceCount: number;
	fleschReadingEase: number;
	keyphraseDensityPercent: number;
	seoChecks: SeoCheckResult[];
	readabilityChecks: SeoCheckResult[];
}

export interface PostLinkCorpusItem {
	slug: string;
	title: string;
	tags: string[];
	categories: string[];
	keyphrase?: string;
	cornerstone?: boolean;
	linksOut: string[];
}

const TRANSITION_WORDS = [
	"however", "moreover", "therefore", "consequently", "furthermore", "meanwhile",
	"nevertheless", "instead", "similarly", "accordingly", "additionally", "besides",
	"for example", "for instance", "in addition", "in contrast", "on the other hand",
	"as a result", "because", "although", "while", "since", "finally", "firstly",
	"secondly", "overall", "specifically", "indeed", "thus", "hence",
];

function scoreToRating(score: number): SeoTrafficRating {
	if (score >= 70) return "good";
	if (score >= 45) return "ok";
	return "bad";
}

function escapeRegExp(str: string): string {
	return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countSyllables(word: string): number {
	const cleaned = word.toLowerCase().replace(/[^a-z]/g, "");
	if (!cleaned) return 0;
	if (cleaned.length <= 3) return 1;
	const withoutSilentE = cleaned.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
	const groups = withoutSilentE.match(/[aeiouy]{1,2}/g);
	return Math.max(1, groups ? groups.length : 1);
}

/** Resolve dynamic SEO title template variables cleanly. */
export function resolveSeoTemplate(
	template: string,
	vars: {
		title?: string;
		sitename?: string;
		tagline?: string;
		sep?: string;
		term?: string;
		category?: string;
		year?: string | number;
	},
): string {
	const sep = (vars.sep ?? "|").trim() || "|";
	const replacements: Record<string, string> = {
		"%%title%%": (vars.title ?? "").trim(),
		"%%sitename%%": (vars.sitename ?? "").trim(),
		"%%tagline%%": (vars.tagline ?? "").trim(),
		"%%sep%%": sep,
		"%%term%%": (vars.term ?? vars.title ?? "").trim(),
		"%%category%%": (vars.category ?? "").trim(),
		"%%year%%": String(vars.year ?? new Date().getFullYear()),
	};
	let output = template;
	for (const [token, value] of Object.entries(replacements)) {
		output = output.replaceAll(token, value);
	}
	const escapedSep = escapeRegExp(sep);
	return output
		.replace(/\s+/g, " ")
		.replace(new RegExp(`(?:\\s*${escapedSep}\\s*){2,}`, "g"), ` ${sep} `)
		.replace(new RegExp(`^\\s*${escapedSep}\\s*|\\s*${escapedSep}\\s*$`, "g"), "")
		.trim();
}

/** Deterministic Content SEO + Readability Analyzer. */
export function analyzeContentSeo(input: ContentSeoAnalysisInput): ContentSeoReport {
	const seoChecks: SeoCheckResult[] = [];
	const readabilityChecks: SeoCheckResult[] = [];

	const effectiveTitle = (input.seoTitle?.trim() || input.title || "").trim();
	const metaDesc = (input.metaDescription || "").trim();
	const slug = (input.slug || "").trim().toLowerCase();
	const text = (input.contentText || "").trim();
	const words = text ? text.split(/\s+/).filter(Boolean) : [];
	const wordCount = words.length;
	const paragraphs = text ? text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean) : [];
	const firstParagraph = (paragraphs[0] ?? text.slice(0, 400)).toLowerCase();
	const headings = (input.headings ?? []).map((h) => h.trim()).filter(Boolean);

	const phrases = [
		...(input.focusKeyphrase?.trim() ? [input.focusKeyphrase.trim().toLowerCase()] : []),
		...(input.synonyms ? input.synonyms.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean) : []),
	];
	const primaryKeyphrase = input.focusKeyphrase?.trim().toLowerCase() ?? "";

	// 1. Keyphrase & Synonym Checks
	let keyphraseDensityPercent = 0;
	if (!primaryKeyphrase) {
		seoChecks.push({ id: "keyphrase", rating: "bad", message: "No Focus Keyphrase set yet — enter a primary keyphrase to unlock full optimization checks." });
	} else {
		const titleLower = effectiveTitle.toLowerCase();
		if (titleLower.startsWith(primaryKeyphrase)) {
			seoChecks.push({ id: "kp-title", rating: "good", message: "Focus keyphrase appears at the beginning of the SEO title." });
		} else if (phrases.some((p) => titleLower.includes(p))) {
			seoChecks.push({ id: "kp-title", rating: "good", message: "Keyphrase (or synonym) appears in the SEO title." });
		} else {
			seoChecks.push({ id: "kp-title", rating: "bad", message: `Focus keyphrase "${input.focusKeyphrase}" does not appear in the SEO title.` });
		}

		if (phrases.some((p) => metaDesc.toLowerCase().includes(p))) {
			seoChecks.push({ id: "kp-meta", rating: "good", message: "Keyphrase appears in the meta description." });
		} else if (metaDesc) {
			seoChecks.push({ id: "kp-meta", rating: "ok", message: "Include your focus keyphrase in the meta description to improve click-through rate." });
		}

		const slugWords = primaryKeyphrase.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
		if (slug && slugWords && slug.includes(slugWords)) {
			seoChecks.push({ id: "kp-slug", rating: "good", message: "Focus keyphrase is reflected in the URL slug." });
		} else if (slug) {
			seoChecks.push({ id: "kp-slug", rating: "ok", message: "Part of your keyphrase could be included cleanly in the URL slug." });
		}

		if (phrases.some((p) => firstParagraph.includes(p))) {
			seoChecks.push({ id: "kp-intro", rating: "good", message: "Keyphrase appears cleanly in the opening paragraph." });
		} else {
			seoChecks.push({ id: "kp-intro", rating: "bad", message: "Introduce your focus keyphrase within the first paragraph." });
		}

		if (headings.some((h) => phrases.some((p) => h.toLowerCase().includes(p)))) {
			seoChecks.push({ id: "kp-headings", rating: "good", message: "Keyphrase or synonym used naturally inside subheadings (H2/H3)." });
		} else if (headings.length > 0) {
			seoChecks.push({ id: "kp-headings", rating: "ok", message: "Add the focus keyphrase or a synonym to at least one H2/H3 subheading." });
		}

		let totalHits = 0;
		const lowerText = text.toLowerCase();
		for (const phrase of phrases) {
			const regex = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, "gi");
			totalHits += (lowerText.match(regex) ?? []).length;
		}
		keyphraseDensityPercent = wordCount > 0 ? Number(((totalHits / wordCount) * 100).toFixed(2)) : 0;
		if (keyphraseDensityPercent >= 0.5 && keyphraseDensityPercent <= 3.0) {
			seoChecks.push({ id: "kp-density", rating: "good", message: `Keyphrase & synonym density is optimal (${keyphraseDensityPercent}%, ${totalHits} matches).` });
		} else if (keyphraseDensityPercent > 3.0) {
			seoChecks.push({ id: "kp-density", rating: "bad", message: `Keyphrase density (${keyphraseDensityPercent}%) is high (>3%) — reduce repetition to avoid over-optimization.` });
		} else {
			seoChecks.push({ id: "kp-density", rating: "ok", message: `Keyphrase density is low (${keyphraseDensityPercent}%) — aim for 0.5%–2.5% naturally.` });
		}
	}

	// 2. Title & Meta Length
	if (effectiveTitle.length >= 35 && effectiveTitle.length <= 62) {
		seoChecks.push({ id: "title-len", rating: "good", message: `SEO title length is ideal (${effectiveTitle.length} chars).` });
	} else if (effectiveTitle.length > 62) {
		seoChecks.push({ id: "title-len", rating: "ok", message: `SEO title (${effectiveTitle.length} chars) may truncate on search results (>62 chars).` });
	} else {
		seoChecks.push({ id: "title-len", rating: "bad", message: `SEO title (${effectiveTitle.length} chars) is short (<35 chars).` });
	}

	const minMeta = input.isCornerstone ? 135 : 115;
	if (metaDesc.length >= minMeta && metaDesc.length <= 160) {
		seoChecks.push({ id: "meta-len", rating: "good", message: `Meta description length is optimal (${metaDesc.length} chars).` });
	} else if (metaDesc.length === 0) {
		seoChecks.push({ id: "meta-len", rating: "bad", message: "No meta description provided — search engines may pull random snippet text." });
	} else {
		seoChecks.push({ id: "meta-len", rating: "ok", message: `Meta description (${metaDesc.length} chars) is best between ${minMeta}–160 characters.` });
	}

	// 3. Content Depth (Cornerstone strictness)
	const minWords = input.isCornerstone ? 900 : 300;
	if (wordCount >= minWords) {
		seoChecks.push({ id: "word-count", rating: "good", message: `Content depth is strong (${wordCount} words${input.isCornerstone ? ", meets Cornerstone ≥900 standard" : ""}).` });
	} else if (wordCount >= Math.round(minWords * 0.5)) {
		seoChecks.push({ id: "word-count", rating: "ok", message: `Content has ${wordCount} words — aim for ${minWords}+ words${input.isCornerstone ? " for Cornerstone content" : ""}.` });
	} else {
		seoChecks.push({ id: "word-count", rating: "bad", message: `Thin content (${wordCount} words) — expand toward ${minWords}+ words.` });
	}

	// 4. Links & Media
	const internalLinks = input.internalLinksCount ?? 0;
	const outboundLinks = input.outboundLinksCount ?? 0;
	seoChecks.push(
		internalLinks > 0
			? { id: "internal-links", rating: "good", message: `${internalLinks} internal link(s) connect this post to other site content.` }
			: { id: "internal-links", rating: "bad", message: "No internal links found — add links to related posts or Cornerstone pages." },
	);
	seoChecks.push(
		outboundLinks > 0
			? { id: "outbound-links", rating: "good", message: `${outboundLinks} outbound reference link(s) included.` }
			: { id: "outbound-links", rating: "ok", message: "Consider adding at least 1 credible outbound reference link." },
	);
	if ((input.imagesCount ?? 0) > 0) {
		seoChecks.push({ id: "images", rating: "good", message: `${input.imagesCount} image(s) included in article.` });
	} else {
		seoChecks.push({ id: "images", rating: "ok", message: "Add at least one featured or inline image for rich search previews." });
	}

	// Readability Checks
	const rawSentences = text
		? text.split(/[.!?]+(?:\s+|$)/).map((s) => s.trim()).filter((s) => s.length > 0)
		: [];
	const sentenceCount = Math.max(1, rawSentences.length);
	const syllables = words.reduce((acc, w) => acc + countSyllables(w), 0);
	const rawFlesch = wordCount > 0 ? 206.835 - 1.015 * (wordCount / sentenceCount) - 84.6 * (syllables / wordCount) : 0;
	const fleschReadingEase = Math.max(0, Math.min(100, Math.round(rawFlesch)));

	if (fleschReadingEase >= 60) {
		readabilityChecks.push({ id: "flesch", rating: "good", message: `Flesch Reading Ease is ${fleschReadingEase}/100 (easy to read).` });
	} else if (fleschReadingEase >= 40) {
		readabilityChecks.push({ id: "flesch", rating: "ok", message: `Flesch Reading Ease is ${fleschReadingEase}/100 (fairly complex — shorten sentences if possible).` });
	} else {
		readabilityChecks.push({ id: "flesch", rating: "bad", message: `Flesch Reading Ease is ${fleschReadingEase}/100 (difficult to read).` });
	}

	const longSentences = rawSentences.filter((s) => s.split(/\s+/).filter(Boolean).length > 20).length;
	const longSentencePct = rawSentences.length > 0 ? Math.round((longSentences / rawSentences.length) * 100) : 0;
	readabilityChecks.push(
		longSentencePct <= 25
			? { id: "sentence-len", rating: "good", message: `${longSentencePct}% of sentences exceed 20 words (recommended ≤25%).` }
			: { id: "sentence-len", rating: "bad", message: `${longSentencePct}% of sentences exceed 20 words — split long sentences below 25%.` },
	);

	const transitionHits = rawSentences.filter((s) => {
		const lower = ` ${s.toLowerCase()} `;
		return TRANSITION_WORDS.some((tw) => lower.includes(` ${tw} `) || lower.startsWith(` ${tw},`) || s.toLowerCase().startsWith(`${tw} `));
	}).length;
	const transitionPct = rawSentences.length > 0 ? Math.round((transitionHits / rawSentences.length) * 100) : 0;
	readabilityChecks.push(
		transitionPct >= 25
			? { id: "transitions", rating: "good", message: `${transitionPct}% of sentences use transition words (great reading flow).` }
			: { id: "transitions", rating: "ok", message: `Only ${transitionPct}% of sentences contain transition words (aim for ≥25%).` },
	);

	const longParagraphs = paragraphs.filter((p) => p.split(/\s+/).filter(Boolean).length > 150).length;
	readabilityChecks.push(
		longParagraphs === 0
			? { id: "para-len", rating: "good", message: "All paragraphs stay well under 150 words." }
			: { id: "para-len", rating: "bad", message: `${longParagraphs} paragraph(s) exceed 150 words — break them into shorter chunks.` },
	);

	if (wordCount > 300 && headings.length === 0) {
		readabilityChecks.push({ id: "subheadings", rating: "bad", message: "Article exceeds 300 words with no H2/H3 subheadings — add headings for scanability." });
	} else if (wordCount > 0) {
		readabilityChecks.push({ id: "subheadings", rating: "good", message: `${headings.length} heading(s) structure the article cleanly.` });
	}

	let consecutive = 0;
	let lastStart = "";
	let maxConsecutive = 0;
	for (const s of rawSentences) {
		const first = (s.split(/\s+/)[0] ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
		if (first && first === lastStart) {
			consecutive++;
			if (consecutive > maxConsecutive) maxConsecutive = consecutive;
		} else {
			consecutive = 1;
			lastStart = first;
		}
	}
	if (maxConsecutive >= 3) {
		readabilityChecks.push({ id: "consecutive-starts", rating: "ok", message: `${maxConsecutive} consecutive sentences start with the same word — vary openings.` });
	} else if (rawSentences.length > 0) {
		readabilityChecks.push({ id: "consecutive-starts", rating: "good", message: "No repetitive consecutive sentence openings detected." });
	}

	const computePoints = (checks: SeoCheckResult[]) => {
		if (!checks.length) return 0;
		const sum = checks.reduce((acc, c) => acc + (c.rating === "good" ? 100 : c.rating === "ok" ? 55 : 15), 0);
		return Math.round(sum / checks.length);
	};

	const seoScore = computePoints(seoChecks);
	const readabilityScore = computePoints(readabilityChecks);

	return {
		seoScore,
		seoRating: scoreToRating(seoScore),
		readabilityScore,
		readabilityRating: scoreToRating(readabilityScore),
		wordCount,
		sentenceCount: rawSentences.length,
		fleschReadingEase,
		keyphraseDensityPercent,
		seoChecks,
		readabilityChecks,
	};
}

/** Internal Link Suggestions + Orphaned Content Detector. */
export function buildInternalLinkingReport(
	corpus: readonly PostLinkCorpusItem[],
	targetSlug: string,
): {
	suggestions: Array<{ slug: string; title: string; href: string; reason: string; cornerstone: boolean; score: number }>;
	orphanedSlugs: string[];
} {
	const inboundCounts = new Map<string, number>();
	const normalizeLinkSlug = (target: string) => target.replace(/^\/+|\/+$/g, "").replace(/^posts\//, "");
	for (const item of corpus) inboundCounts.set(item.slug, 0);
	for (const item of corpus) {
		for (const target of item.linksOut) {
			const clean = normalizeLinkSlug(target);
			if (clean !== item.slug && inboundCounts.has(clean)) {
				inboundCounts.set(clean, (inboundCounts.get(clean) ?? 0) + 1);
			}
		}
	}
	const orphanedSlugs = corpus.filter((item) => (inboundCounts.get(item.slug) ?? 0) === 0).map((item) => item.slug);

	const source = corpus.find((item) => item.slug === targetSlug);
	const alreadyLinked = new Set((source?.linksOut ?? []).map(normalizeLinkSlug));
	const sourceTags = new Set((source?.tags ?? []).map((t) => t.toLowerCase()));
	const sourceCats = new Set((source?.categories ?? []).map((c) => c.toLowerCase()));
	const sourceWords = new Set(
		`${source?.title ?? ""} ${source?.keyphrase ?? ""}`
			.toLowerCase()
			.split(/\W+/)
			.filter((w) => w.length >= 4),
	);

	const suggestions = corpus
		.filter((item) => item.slug !== targetSlug && !alreadyLinked.has(item.slug))
		.map((candidate) => {
			let score = candidate.cornerstone ? 50 : 0;
			const reasons: string[] = [];
			if (candidate.cornerstone) reasons.push("Cornerstone");
			const sharedCats = candidate.categories.filter((c) => sourceCats.has(c.toLowerCase()));
			if (sharedCats.length > 0) {
				score += sharedCats.length * 25;
				reasons.push(`Category: ${sharedCats[0]}`);
			}
			const sharedTags = candidate.tags.filter((t) => sourceTags.has(t.toLowerCase()));
			if (sharedTags.length > 0) {
				score += sharedTags.length * 20;
				reasons.push(`Tag: ${sharedTags.join(", ")}`);
			}
			const titleHits = candidate.title.toLowerCase().split(/\W+/).filter((w) => sourceWords.has(w));
			if (titleHits.length > 0) {
				score += titleHits.length * 10;
				if (!reasons.length) reasons.push(`Topic match: ${titleHits[0]}`);
			}
			if ((inboundCounts.get(candidate.slug) ?? 0) === 0) {
				score += 8;
				if (!reasons.length) reasons.push("Orphaned post needs inbound link");
			}
			return {
				slug: candidate.slug,
				title: candidate.title,
				href: `/${candidate.slug}`,
				reason: reasons.join(" · ") || "Related story",
				cornerstone: Boolean(candidate.cornerstone),
				score,
			};
		})
		.sort((a, b) => b.score - a.score)
		.slice(0, 6);

	return { suggestions, orphanedSlugs };
}

export {
	extractHeuristicSeoSuggestions,
	parseAiSeoJsonResponse,
	sanitizeAiSeoSuggestion,
	type AiSeoSuggestion,
	type HeuristicSeoInput,
} from "./seo-ai.mjs";

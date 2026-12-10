const STOP_WORDS = new Set([
	"a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are", "as", "at",
	"be", "because", "been", "before", "being", "below", "between", "both", "but", "by",
	"can", "could", "did", "do", "does", "doing", "down", "during",
	"each", "few", "for", "from", "further", "had", "has", "have", "having", "he", "her", "here", "hers", "herself", "him", "himself", "his", "how",
	"i", "if", "in", "into", "is", "it", "its", "itself", "just",
	"me", "more", "most", "my", "myself", "no", "nor", "not", "now",
	"of", "off", "on", "once", "only", "or", "other", "our", "ours", "ourselves", "out", "over", "own",
	"same", "she", "should", "so", "some", "such",
	"than", "that", "the", "their", "theirs", "them", "themselves", "then", "there", "these", "they", "this", "those", "through", "to", "too",
	"under", "until", "up", "very", "was", "we", "were", "what", "when", "where", "which", "while", "who", "whom", "why", "will", "with", "would",
	"you", "your", "yours", "yourself", "yourselves",
	"also", "article", "guide", "new", "one", "using", "used", "make", "many", "first", "like", "need", "well", "into", "across",
]);

function collapseWhitespace(value) {
	return String(value ?? "").replace(/\s+/g, " ").trim();
}

function truncateAtWordBoundary(value, maxLen) {
	const clean = collapseWhitespace(value);
	if (!clean || clean.length <= maxLen) return clean;
	const slice = clean.slice(0, maxLen).trim();
	const lastSpace = slice.lastIndexOf(" ");
	if (lastSpace > Math.floor(maxLen * 0.55)) {
		return slice.slice(0, lastSpace).replace(/[\s,.;:-]+$/, "").trim();
	}
	return slice.replace(/[\s,.;:-]+$/, "").trim();
}

function normalizeSynonymsString(raw, primaryKeyphrase = "") {
	const primaryLower = collapseWhitespace(primaryKeyphrase).toLowerCase();
	const items = Array.isArray(raw)
		? raw.map((item) => collapseWhitespace(item))
		: collapseWhitespace(raw).split(/[,;\n]/).map((item) => collapseWhitespace(item));
	const seen = new Set();
	const out = [];
	for (const item of items) {
		const clean = truncateAtWordBoundary(item, 56);
		if (!clean || clean.length < 3) continue;
		const lower = clean.toLowerCase();
		if (lower === primaryLower || seen.has(lower)) continue;
		seen.add(lower);
		out.push(clean);
		if (out.length >= 4) break;
	}
	return out.join(", ").slice(0, 240);
}

/** Sanitize and bound SEO fields returned by an LLM or heuristic analyzer. */
export function sanitizeAiSeoSuggestion(raw, fallbackTitle = "") {
	const src = raw && typeof raw === "object" ? raw : {};
	const focusKeyphrase = truncateAtWordBoundary(src.focusKeyphrase ?? src.keyphrase ?? "", 80);
	const seoTitle = truncateAtWordBoundary(src.seoTitle ?? src.title ?? fallbackTitle, 60);
	const metaDescription = truncateAtWordBoundary(src.metaDescription ?? src.description ?? "", 160);
	const synonyms = normalizeSynonymsString(src.synonyms ?? src.relatedKeywords ?? "", focusKeyphrase);
	return {
		seoTitle,
		metaDescription,
		focusKeyphrase,
		synonyms,
	};
}

function tokenizeWords(text) {
	return String(text ?? "")
		.toLowerCase()
		.replace(/[^a-z0-9\s-]/g, " ")
		.split(/\s+/)
		.map((w) => w.replace(/^-+|-+$/g, ""))
		.filter((w) => w.length >= 3 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
}

/** Deterministic SEO metadata generator from article title, excerpt, headings, tags, and body text. */
export function extractHeuristicSeoSuggestions(input) {
	const src = input && typeof input === "object" ? input : {};
	const title = collapseWhitespace(src.title ?? "");
	const excerpt = collapseWhitespace(src.excerpt ?? "");
	const contentText = collapseWhitespace(src.contentText ?? "");
	const headings = Array.isArray(src.headings) ? src.headings.map(collapseWhitespace).filter(Boolean) : [];
	const categories = Array.isArray(src.categories) ? src.categories.map(collapseWhitespace).filter(Boolean) : [];
	const tags = Array.isArray(src.tags) ? src.tags.map(collapseWhitespace).filter(Boolean) : [];

	// Score candidate 2-word phrases & single keywords weighted toward title, headings, and tags
	const unigramScores = new Map();
	const bigramScores = new Map();
	const addCorpus = (text, weight) => {
		const words = tokenizeWords(text);
		for (let i = 0; i < words.length; i++) {
			const w = words[i];
			unigramScores.set(w, (unigramScores.get(w) ?? 0) + weight);
			if (i + 1 < words.length) {
				const bg = `${w} ${words[i + 1]}`;
				bigramScores.set(bg, (bigramScores.get(bg) ?? 0) + weight * 1.4);
			}
		}
	};

	addCorpus(title, 6);
	for (const h of headings.slice(0, 8)) addCorpus(h, 3.5);
	for (const t of tags.slice(0, 10)) addCorpus(t, 4);
	addCorpus(excerpt, 2.5);
	addCorpus(contentText.slice(0, 6000), 1);

	const rankedBigrams = [...bigramScores.entries()]
		.sort((a, b) => b[1] - a[1])
		.map(([phrase]) => phrase);
	const rankedUnigrams = [...unigramScores.entries()]
		.sort((a, b) => b[1] - a[1])
		.map(([word]) => word);

	const focusKeyphrase = rankedBigrams[0] || rankedUnigrams[0] || truncateAtWordBoundary(title.toLowerCase(), 40);

	const synonymCandidates = [
		...tags.filter((t) => t.length >= 3),
		...rankedBigrams.slice(1, 5),
		...rankedUnigrams.slice(0, 5),
		...categories.filter((c) => c.length >= 3),
	];
	const synonyms = normalizeSynonymsString(synonymCandidates, focusKeyphrase);

	const rawTitle = title || headings[0] || "MRKRN Analysis";
	const seoTitle = truncateAtWordBoundary(rawTitle, 60);

	let descSource = excerpt;
	if (!descSource || descSource.length < 75) {
		const sentences = contentText
			.split(/(?<=[.!?])\s+/)
			.map(collapseWhitespace)
			.filter((s) => s.length >= 35);
		const combined = [excerpt, ...sentences.slice(0, 3)].filter(Boolean).join(" ");
		descSource = combined || rawTitle;
	}
	const metaDescription = truncateAtWordBoundary(descSource, 158);

	return sanitizeAiSeoSuggestion(
		{
			seoTitle,
			metaDescription,
			focusKeyphrase,
			synonyms,
		},
		rawTitle,
	);
}

/** Parse and validate JSON returned by an AI model, filling gaps from deterministic heuristics. */
export function parseAiSeoJsonResponse(rawText, fallbackInput = {}) {
	if (typeof rawText !== "string" || !rawText.trim()) return null;
	let candidateText = rawText.trim();
	const fenced = candidateText.match(/```(?:json)?\s*([\s\S]*?)```/i);
	if (fenced?.[1]) {
		candidateText = fenced[1].trim();
	}
	const firstBrace = candidateText.indexOf("{");
	const lastBrace = candidateText.lastIndexOf("}");
	if (firstBrace === -1 || lastBrace <= firstBrace) return null;

	try {
		const parsed = JSON.parse(candidateText.slice(firstBrace, lastBrace + 1));
		if (!parsed || typeof parsed !== "object") return null;
		const fallback = extractHeuristicSeoSuggestions(fallbackInput);
		const sanitized = sanitizeAiSeoSuggestion(parsed, fallback.seoTitle);
		return {
			seoTitle: sanitized.seoTitle || fallback.seoTitle,
			metaDescription: sanitized.metaDescription || fallback.metaDescription,
			focusKeyphrase: sanitized.focusKeyphrase || fallback.focusKeyphrase,
			synonyms: sanitized.synonyms || fallback.synonyms,
		};
	} catch {
		return null;
	}
}

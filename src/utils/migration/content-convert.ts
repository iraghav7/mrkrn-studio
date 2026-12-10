import type { PortableTextBlockNode } from "./types.ts";

const ENTITY_MAP: Record<string, string> = {
	"&amp;": "&",
	"&lt;": "<",
	"&gt;": ">",
	"&quot;": '"',
	"&#39;": "'",
	"&apos;": "'",
	"&nbsp;": " ",
	"&ndash;": "–",
	"&mdash;": "—",
	"&lsquo;": "‘",
	"&rsquo;": "’",
	"&ldquo;": "“",
	"&rdquo;": "”",
	"&hellip;": "…",
};

export function decodeEntities(value: string): string {
	return String(value || "")
		.replace(/&(?:amp|lt|gt|quot|apos|nbsp|ndash|mdash|lsquo|rsquo|ldquo|rdquo|hellip|#39);/gi, (m) => ENTITY_MAP[m.toLowerCase()] ?? m)
		.replace(/&#(\d+);/g, (_, num) => {
			const cp = Number(num);
			return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
		})
		.replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
			const cp = Number.parseInt(hex, 16);
			return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
		});
}

export function escapeXml(value: unknown): string {
	return String(value ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

export function stripHtml(html: string): string {
	return decodeEntities(
		String(html || "")
			.replace(/<script[\s\S]*?<\/script>/gi, " ")
			.replace(/<style[\s\S]*?<\/style>/gi, " ")
			.replace(/<br\s*\/?>/gi, "\n")
			.replace(/<\/(?:p|div|li|h[1-6]|blockquote|tr)>/gi, "\n")
			.replace(/<[^>]+>/g, " "),
	)
		.replace(/\s+/g, " ")
		.trim();
}

export function normalizeSlug(raw: unknown, fallback = "item"): string {
	const text = decodeEntities(String(raw ?? ""))
		.trim()
		.toLowerCase()
		.replace(/^https?:\/\/[^/]+/i, "")
		.replace(/[?#].*$/, "")
		.replace(/^\/+|\/+$/g, "")
		.split("/")
		.filter(Boolean)
		.pop() ?? "";
	const cleaned = text
		.replace(/\.(?:html?|php|aspx)$/i, "")
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[^a-z0-9\-_]+/g, "-")
		.replace(/-{2,}/g, "-")
		.replace(/^-+|-+$/g, "");
	return cleaned.slice(0, 140) || fallback;
}

export function parseDateToIso(raw: unknown): string | null {
	if (raw === null || raw === undefined) return null;
	const str = String(raw).trim();
	if (!str || str === "0000-00-00 00:00:00") return null;
	const parsed = Date.parse(str.includes("T") ? str : str.replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2})$/, "$1T$2Z"));
	if (!Number.isFinite(parsed)) return null;
	return new Date(parsed).toISOString();
}

/**
 * Rewrites old-site absolute internal links to clean root-relative paths (`/<slug>`) so
 * migrated internal navigation keeps working across domains.
 */
export function rewriteInternalHref(href: string, sourceSiteUrls: string[] = []): string {
	const raw = String(href || "").trim();
	if (!raw) return "";
	if (raw.startsWith("#") || raw.startsWith("/")) return raw;
	if (!/^https?:\/\//i.test(raw)) return raw;
	try {
		const target = new URL(raw);
		for (const base of sourceSiteUrls) {
			if (!base) continue;
			const parsedBase = new URL(base);
			if (parsedBase.hostname.toLowerCase() === target.hostname.toLowerCase()) {
				const trimmed = target.pathname.replace(/\/+$/, "");
				const segments = trimmed.split("/").filter(Boolean);
				const last = segments[segments.length - 1];
				// WordPress / Blogger date-prefixed post URLs like /2024/05/post-slug/ -> /post-slug
				if (segments.length >= 2 && /^\d{4}$/.test(segments[0]) && last) {
					return `/${normalizeSlug(last)}${target.search}${target.hash}`;
				}
				return `${trimmed || "/"}${target.search}${target.hash}`;
			}
		}
		return raw;
	} catch {
		return raw;
	}
}

function makeKey(prefix: string, idx: number): string {
	return `${prefix}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
}

function parseInlineSpans(
	html: string,
	sourceSiteUrls: string[],
): {
	children: Array<{ _type: "span"; _key: string; text: string; marks: string[] }>;
	markDefs: Array<{ _key: string; _type: "link"; href: string }>;
} {
	const children: Array<{ _type: "span"; _key: string; text: string; marks: string[] }> = [];
	const markDefs: Array<{ _key: string; _type: "link"; href: string }> = [];
	const normalized = String(html || "").replace(/<br\s*\/?>/gi, "\n");
	const tokenRe = /(<\/?(?:strong|b|em|i|code|s|del|u|a)\b[^>]*>)/gi;
	const activeMarks: string[] = [];
	const linkStack: string[] = [];

	let lastIndex = 0;
	let match: RegExpExecArray | null;
	let spanIdx = 0;

	const pushText = (rawText: string) => {
		const cleaned = decodeEntities(rawText.replace(/<[^>]+>/g, ""));
		if (!cleaned) return;
		children.push({
			_type: "span",
			_key: makeKey("sp", spanIdx++),
			text: cleaned,
			marks: [...activeMarks],
		});
	};

	while ((match = tokenRe.exec(normalized)) !== null) {
		if (match.index > lastIndex) {
			pushText(normalized.slice(lastIndex, match.index));
		}
		lastIndex = tokenRe.lastIndex;
		const tag = match[1];
		const lower = tag.toLowerCase();

		if (lower.startsWith("<a")) {
			const hrefMatch = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
			const href = rewriteInternalHref(decodeEntities(hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? ""), sourceSiteUrls);
			if (href && /^(?:https?:\/\/|\/|#|mailto:)/i.test(href)) {
				const linkKey = makeKey("lnk", markDefs.length);
				markDefs.push({ _key: linkKey, _type: "link", href });
				activeMarks.push(linkKey);
				linkStack.push(linkKey);
			}
		} else if (lower.startsWith("</a")) {
			const linkKey = linkStack.pop();
			if (linkKey) {
				const idx = activeMarks.lastIndexOf(linkKey);
				if (idx >= 0) activeMarks.splice(idx, 1);
			}
		} else if (/^<(?:strong|b)\b/.test(lower)) {
			if (!activeMarks.includes("strong")) activeMarks.push("strong");
		} else if (/^<\/(?:strong|b)\b/.test(lower)) {
			const idx = activeMarks.indexOf("strong");
			if (idx >= 0) activeMarks.splice(idx, 1);
		} else if (/^<(?:em|i)\b/.test(lower)) {
			if (!activeMarks.includes("em")) activeMarks.push("em");
		} else if (/^<\/(?:em|i)\b/.test(lower)) {
			const idx = activeMarks.indexOf("em");
			if (idx >= 0) activeMarks.splice(idx, 1);
		} else if (/^<code\b/.test(lower)) {
			if (!activeMarks.includes("code")) activeMarks.push("code");
		} else if (/^<\/code\b/.test(lower)) {
			const idx = activeMarks.indexOf("code");
			if (idx >= 0) activeMarks.splice(idx, 1);
		} else if (/^<(?:s|del)\b/.test(lower)) {
			if (!activeMarks.includes("strike-through")) activeMarks.push("strike-through");
		} else if (/^<\/(?:s|del)\b/.test(lower)) {
			const idx = activeMarks.indexOf("strike-through");
			if (idx >= 0) activeMarks.splice(idx, 1);
		}
	}

	if (lastIndex < normalized.length) {
		pushText(normalized.slice(lastIndex));
	}

	if (children.length === 0) {
		children.push({ _type: "span", _key: makeKey("sp", 0), text: "", marks: [] });
	}
	return { children, markDefs };
}

/**
 * Converts HTML article/page bodies into EmDash Portable Text blocks while preserving
 * headings, lists, blockquotes, code blocks, images, and rewritten internal links.
 */
export function htmlToPortableText(
	rawHtml: string,
	options: { sourceSiteUrls?: string[]; mediaUrlMap?: Map<string, { id: string; src: string; alt?: string }> } = {},
): PortableTextBlockNode[] {
	const cleaned = String(rawHtml || "")
		.replace(/<!--[\s\S]*?-->/g, "")
		.replace(/<script[\s\S]*?<\/script>/gi, "")
		.replace(/<style[\s\S]*?<\/style>/gi, "")
		.trim();
	if (!cleaned) return [];

	const sourceUrls = options.sourceSiteUrls ?? [];
	const blocks: PortableTextBlockNode[] = [];
	let idx = 0;

	const blockRe =
		/<(h[1-6]|p|blockquote|pre|ul|ol|figure|img)\b([^>]*)>([\s\S]*?)<\/\1>|<img\b([^>]*?)\/?>/gi;
	let lastIndex = 0;
	let match: RegExpExecArray | null;

	const pushParagraph = (innerHtml: string, style = "normal", extra: Record<string, unknown> = {}) => {
		const { children, markDefs } = parseInlineSpans(innerHtml, sourceUrls);
		const hasText = children.some((c) => c.text.trim().length > 0);
		if (!hasText) return;
		blocks.push({
			_type: "block",
			_key: makeKey("blk", idx++),
			style,
			markDefs,
			children,
			...extra,
		});
	};

	const pushImage = (imgAttrs: string, captionHtml = "") => {
		const srcMatch = /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(imgAttrs);
		const altMatch = /\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(imgAttrs);
		const rawSrc = decodeEntities(srcMatch?.[1] ?? srcMatch?.[2] ?? srcMatch?.[3] ?? "");
		if (!rawSrc) return;
		const mapped = options.mediaUrlMap?.get(rawSrc);
		const alt = decodeEntities(altMatch?.[1] ?? altMatch?.[2] ?? mapped?.alt ?? "");
		const caption = captionHtml ? stripHtml(captionHtml) : "";
		blocks.push({
			_type: "image",
			_key: makeKey("img", idx++),
			src: mapped?.src || rawSrc,
			...(mapped?.id ? { asset: { _type: "reference", _ref: mapped.id, url: mapped.src } } : {}),
			...(alt ? { alt } : {}),
			...(caption ? { caption } : {}),
		});
	};

	while ((match = blockRe.exec(cleaned)) !== null) {
		if (match.index > lastIndex) {
			const orphan = cleaned.slice(lastIndex, match.index).trim();
			if (stripHtml(orphan)) pushParagraph(orphan, "normal");
		}
		lastIndex = blockRe.lastIndex;

		if (match[4] !== undefined) {
			pushImage(match[4]);
			continue;
		}

		const tag = match[1].toLowerCase();
		const attrs = match[2] || "";
		const inner = match[3] || "";

		if (tag === "figure") {
			const imgMatch = /<img\b([^>]*)>/i.exec(inner);
			const capMatch = /<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i.exec(inner);
			if (imgMatch) {
				pushImage(imgMatch[1], capMatch?.[1] ?? "");
			} else if (stripHtml(inner)) {
				pushParagraph(inner, "normal");
			}
			continue;
		}
		if (tag === "img") {
			pushImage(attrs);
			continue;
		}
		if (tag === "pre") {
			const codeText = decodeEntities(inner.replace(/^<code\b[^>]*>|<\/code>$/gi, "").replace(/<[^>]+>/g, ""));
			if (codeText.trim()) {
				blocks.push({
					_type: "code",
					_key: makeKey("code", idx++),
					code: codeText,
				});
			}
			continue;
		}
		if (tag === "ul" || tag === "ol") {
			const listItem = tag === "ol" ? "number" : "bullet";
			const liRe = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
			let liMatch: RegExpExecArray | null;
			while ((liMatch = liRe.exec(inner)) !== null) {
				pushParagraph(liMatch[1], "normal", { listItem, level: 1 });
			}
			continue;
		}
		if (tag === "blockquote") {
			pushParagraph(inner.replace(/<\/?p\b[^>]*>/gi, " "), "blockquote");
			continue;
		}
		if (/^h[1-6]$/.test(tag)) {
			const style = tag === "h1" ? "h2" : tag === "h5" || tag === "h6" ? "h4" : tag;
			pushParagraph(inner, style);
			continue;
		}
		const nestedImg = /<img\b([^>]*)>/i.exec(inner);
		if (nestedImg) {
			pushImage(nestedImg[1]);
			const withoutImg = inner.replace(/<img\b[^>]*>/gi, "").trim();
			if (stripHtml(withoutImg)) pushParagraph(withoutImg, "normal");
		} else {
			pushParagraph(inner, "normal");
		}
	}

	if (lastIndex < cleaned.length) {
		const tail = cleaned.slice(lastIndex).trim();
		if (stripHtml(tail)) pushParagraph(tail, "normal");
	}

	if (blocks.length === 0 && stripHtml(cleaned)) {
		pushParagraph(cleaned, "normal");
	}
	return blocks;
}

export function portableTextToHtml(blocks: unknown): string {
	if (!Array.isArray(blocks)) return typeof blocks === "string" ? blocks : "";
	const htmlParts: string[] = [];
	let listTag: "ul" | "ol" | null = null;

	const closeList = () => {
		if (listTag) {
			htmlParts.push(`</${listTag}>`);
			listTag = null;
		}
	};

	for (const rawBlock of blocks) {
		if (!rawBlock || typeof rawBlock !== "object") continue;
		const block = rawBlock as PortableTextBlockNode;
		if (block._type === "image") {
			closeList();
			const src = String(block.src || (block.asset as { url?: string } | undefined)?.url || "");
			if (src) {
				const alt = escapeXml(block.alt || "");
				const cap = typeof block.caption === "string" && block.caption ? `<figcaption>${escapeXml(block.caption)}</figcaption>` : "";
				htmlParts.push(`<figure><img src="${escapeXml(src)}" alt="${alt}" />${cap}</figure>`);
			}
			continue;
		}
		if (block._type === "code") {
			closeList();
			htmlParts.push(`<pre><code>${escapeXml(block.code || "")}</code></pre>`);
			continue;
		}
		if (block._type !== "block") continue;

		const markDefs = Array.isArray(block.markDefs)
			? (block.markDefs as Array<{ _key?: string; _type?: string; href?: string }>)
			: [];
		const linkMap = new Map(markDefs.filter((d) => d._key && d.href).map((d) => [d._key!, d.href!]));
		const spans = Array.isArray(block.children)
			? (block.children as Array<{ text?: string; marks?: string[] }>)
			: [];

		const renderedInner = spans
			.map((sp) => {
				let text = escapeXml(sp.text || "");
				const marks = Array.isArray(sp.marks) ? sp.marks : [];
				for (const mark of marks) {
					if (mark === "code") text = `<code>${text}</code>`;
					else if (mark === "strong") text = `<strong>${text}</strong>`;
					else if (mark === "em") text = `<em>${text}</em>`;
					else if (mark === "strike-through") text = `<del>${text}</del>`;
					else if (linkMap.has(mark)) {
						text = `<a href="${escapeXml(linkMap.get(mark)!)}">${text}</a>`;
					}
				}
				return text;
			})
			.join("");

		if (block.listItem === "bullet" || block.listItem === "number") {
			const nextTag = block.listItem === "number" ? "ol" : "ul";
			if (listTag !== nextTag) {
				closeList();
				listTag = nextTag;
				htmlParts.push(`<${listTag}>`);
			}
			htmlParts.push(`<li>${renderedInner}</li>`);
			continue;
		}
		closeList();
		const style = typeof block.style === "string" ? block.style : "normal";
		if (style === "h2" || style === "h3" || style === "h4") {
			htmlParts.push(`<${style}>${renderedInner}</${style}>`);
		} else if (style === "blockquote") {
			htmlParts.push(`<blockquote><p>${renderedInner}</p></blockquote>`);
		} else {
			htmlParts.push(`<p>${renderedInner}</p>`);
		}
	}
	closeList();
	return htmlParts.join("\n");
}

export function portableTextToPlainText(blocks: unknown): string {
	if (!Array.isArray(blocks)) return stripHtml(String(blocks || ""));
	const out: string[] = [];
	for (const block of blocks) {
		if (!block || typeof block !== "object") continue;
		const b = block as PortableTextBlockNode;
		if (b._type === "code" && typeof b.code === "string") {
			out.push(b.code);
		} else if (Array.isArray(b.children)) {
			const line = (b.children as Array<{ text?: string }>).map((c) => c?.text || "").join("");
			if (line.trim()) out.push(line);
		}
	}
	return out.join("\n").trim();
}

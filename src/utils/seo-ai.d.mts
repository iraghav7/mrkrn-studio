export interface AiSeoSuggestion {
	seoTitle: string;
	metaDescription: string;
	focusKeyphrase: string;
	synonyms: string;
}

export interface HeuristicSeoInput {
	title?: string;
	excerpt?: string;
	contentText?: string;
	headings?: readonly string[];
	categories?: readonly string[];
	tags?: readonly string[];
}

export function sanitizeAiSeoSuggestion(raw: unknown, fallbackTitle?: string): AiSeoSuggestion;
export function extractHeuristicSeoSuggestions(input: HeuristicSeoInput): AiSeoSuggestion;
export function parseAiSeoJsonResponse(rawText: string, fallbackInput?: HeuristicSeoInput): AiSeoSuggestion | null;

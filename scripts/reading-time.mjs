/**
 * Pure static reading time estimator shared by Astro pages and Node tests.
 * Zero runtime dependencies.
 */

const CJK_CHARS_PER_MINUTE = 380;
const EN_WORDS_PER_MINUTE = 210;

const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/;
const FENCED_CODE_MARKER_RE = /^```[^\r\n]*$|^~~~[^\r\n]*$/gm;
const MD_IMAGE_RE = /!\[([^\]]*)\]\([^)]*\)/g;
const MD_LINK_RE = /\[([^\]]*)\]\([^)]*\)/g;
const HTML_TAG_RE = /<[^>]+>/g;
const INLINE_CODE_BACKTICKS_RE = /`+/g;
const CJK_CHAR_RE = /[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF]/g;
const EN_WORD_RE = /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g;

/**
 * Strip frontmatter, Markdown image/link URLs, HTML tags, and code fence markers
 * while preserving readable text content.
 */
export function stripMarkdownForReadingTime(markdownBody) {
	if (!markdownBody || typeof markdownBody !== 'string') return '';
	return markdownBody
		.replace(FRONTMATTER_RE, '')
		.replace(FENCED_CODE_MARKER_RE, ' ')
		.replace(MD_IMAGE_RE, '$1')
		.replace(MD_LINK_RE, '$1')
		.replace(HTML_TAG_RE, ' ')
		.replace(INLINE_CODE_BACKTICKS_RE, ' ');
}

/**
 * Estimate reading time in minutes from raw Markdown body text.
 * Formula: CJK chars / 380 + English words / 210, rounded to nearest integer, min 1.
 */
export function estimateReadingMinutes(markdownBody) {
	const text = stripMarkdownForReadingTime(markdownBody);
	if (!text.trim()) return 1;

	const cjkMatches = text.match(CJK_CHAR_RE);
	const cjkCount = cjkMatches ? cjkMatches.length : 0;

	const withoutCjk = text.replace(CJK_CHAR_RE, ' ');
	const enMatches = withoutCjk.match(EN_WORD_RE);
	const enWordCount = enMatches ? enMatches.length : 0;

	const totalMinutes = cjkCount / CJK_CHARS_PER_MINUTE + enWordCount / EN_WORDS_PER_MINUTE;
	return Math.max(1, Math.round(totalMinutes));
}

/**
 * Format reading minutes as localized Chinese label (e.g., "约 6 分钟").
 */
export function formatReadingTime(minutes) {
	const safeMinutes = Math.max(1, Math.round(Number(minutes) || 1));
	return `约 ${safeMinutes} 分钟`;
}

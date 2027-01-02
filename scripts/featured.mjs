/**
 * Pure static homepage featured-selection & pagination constants.
 * Shared by Astro pages and Node tests; zero runtime dependencies.
 */

export const PAGE_SIZE = 15;
export const FEATURED_COUNT = 3;

/**
 * Stable unique key for a post entry inside a category collection.
 */
export function getPostKey(item) {
	return `${item.categorySlug}:${item.post.id}`;
}

/**
 * Sort post items by pubDate descending without mutating the input array.
 */
export function sortPostsByDateDesc(posts) {
	return [...posts].sort(
		(a, b) => new Date(b.post.data.pubDate).valueOf() - new Date(a.post.data.pubDate).valueOf(),
	);
}

/**
 * Select featured posts for the homepage hero (1 lead + up to 2 secondary).
 * Priority:
 *   1. Posts with `data.featured === true` (newest first, up to `count`).
 *   2. Remaining newest public posts to fill up to `count`.
 * Returns `{ lead, secondary, all, rest }` where `rest` excludes `all`
 * while preserving `pubDate` descending order.
 */
export function selectFeaturedPosts(posts, count = FEATURED_COUNT) {
	const sorted = sortPostsByDateDesc(posts);
	const limit = Math.max(0, Math.min(count, sorted.length));

	const selected = [];
	const selectedKeys = new Set();

	for (const item of sorted) {
		if (selected.length >= limit) break;
		if (item.post?.data?.featured === true) {
			selected.push(item);
			selectedKeys.add(getPostKey(item));
		}
	}

	if (selected.length < limit) {
		for (const item of sorted) {
			if (selected.length >= limit) break;
			const key = getPostKey(item);
			if (!selectedKeys.has(key)) {
				selected.push(item);
				selectedKeys.add(key);
			}
		}
	}

	const rest = sorted.filter((item) => !selectedKeys.has(getPostKey(item)));

	return {
		lead: selected[0] ?? null,
		secondary: selected.slice(1),
		all: selected,
		rest,
	};
}

/**
 * Build category dot color (muted parchment-friendly palette).
 * Uses CSS custom properties where appropriate so dark mode adapts gracefully.
 */
const CATEGORY_DOT_COLORS = {
	AI: 'var(--accent)',
	Health: '#4c7a69',
	OS: '#8a6b48',
};
const DOT_COLOR_POOL = ['#7a5e48', '#5b6778', '#6b5c82', '#8b5c34'];

export function getCategoryDotColor(dir, index = 0) {
	if (CATEGORY_DOT_COLORS[dir]) return CATEGORY_DOT_COLORS[dir];
	return DOT_COLOR_POOL[index % DOT_COLOR_POOL.length];
}

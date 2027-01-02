import manifest from './notion-categories.json';

export interface NotionCategory {
	dir: string;
	slug: string;
	published?: boolean;
}

export const categories = manifest as NotionCategory[];
export const publicCategories = categories.filter(({ published }) => published !== false);

export interface PostRoute {
	category: string;
	slug: string;
}

export function getPostRoute(
	post: { id: string; data?: { route_category?: string; route_slug?: string } },
	fallbackCategorySlug: string,
): PostRoute {
	return {
		category: post.data?.route_category || fallbackCategorySlug,
		slug: post.data?.route_slug || post.id,
	};
}

export function getPostUrl(
	post: { id: string; data?: { route_category?: string; route_slug?: string } },
	fallbackCategorySlug: string,
): string {
	const { category, slug } = getPostRoute(post, fallbackCategorySlug);
	return `/${category}/${slug}/`;
}

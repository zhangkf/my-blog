import { getCollection } from 'astro:content';
import { publicCategories } from '../notionCategories';
import { sortPostsByDateDesc } from './featured';

export interface PostItem {
	post: any;
	categorySlug: string;
	categoryDir: string;
}

export interface CategoryFilterItem {
	dir: string;
	slug: string;
	count: number;
	href: string;
}

export async function getAllPublicPosts(): Promise<{
	allPosts: PostItem[];
	categoryCounts: CategoryFilterItem[];
}> {
	const allPosts: PostItem[] = [];
	const categoryCounts: CategoryFilterItem[] = [];

	for (const { dir, slug } of publicCategories) {
		const posts = await getCollection(slug as any);
		categoryCounts.push({
			dir,
			slug,
			count: posts.length,
			href: `/${slug}/`,
		});
		for (const post of posts) {
			allPosts.push({ post, categorySlug: slug, categoryDir: dir });
		}
	}

	return {
		allPosts: sortPostsByDateDesc(allPosts),
		categoryCounts,
	};
}

export async function getSecondBrainCount(): Promise<number> {
	const posts = await getCollection('second-brain' as any);
	return posts.length;
}

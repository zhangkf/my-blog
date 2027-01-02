import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import fs from 'node:fs';

// Schema shared by all Notion-synced collections
const notionSchema = ({ image }: { image: Function }) =>
	z.object({
		title: z.string(),
		description: z.string(),
		pubDate: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),
		heroImage: image().or(z.string().url()).optional(),
		category: z.string().optional(),
		source: z.string().optional(),
		origin_author: z.string().optional(),
		origin_title: z.string().optional(),
		origin_url: z.string().optional(),
		origin_publication: z.string().optional(),
		origin_date: z.string().optional(),
		notion_id: z.string().optional(),
		notion_parent: z.string().optional(),
		last_synced: z.string().optional(),
		archived: z.boolean().optional(),
		route_category: z.string().optional(),
		route_slug: z.string().optional(),
		featured: z.boolean().optional(),
		editor_note: z.string().optional(),
	});

// Dynamically register Notion category collections
const notionCategories: Record<string, ReturnType<typeof defineCollection>> = {};
try {
	const manifest = JSON.parse(
		fs.readFileSync('./src/notion-categories.json', 'utf-8')
	) as { dir: string; slug: string; published?: boolean }[];
	for (const { dir, slug } of manifest) {
		notionCategories[slug] = defineCollection({
			loader: glob({ base: `./src/content/${dir}`, pattern: '**/*.{md,mdx}' }),
			schema: notionSchema,
		});
	}
} catch {
	// No manifest yet – skip
}

export const collections = { ...notionCategories };

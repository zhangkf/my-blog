import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { getContentRoute, parseFrontmatterValue } from '../../scripts/content-routing.mjs';

interface ArticleFixture {
	urlPath: string;
	originTitle: string | null;
	originAuthor: string | null;
	originUrl: string | null;
	originPublication: string | null;
}

interface NotionCategory {
	dir: string;
	slug: string;
	published?: boolean;
}

function scanPublicArticles(): ArticleFixture[] {
	const repoRoot = process.cwd();
	const manifestPath = path.join(repoRoot, 'src', 'notion-categories.json');
	const contentDir = path.join(repoRoot, 'src', 'content');
	const categories = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as NotionCategory[];
	const articles: ArticleFixture[] = [];

	for (const category of categories) {
		if (category.published === false) continue;
		const dirPath = path.join(contentDir, category.dir);
		if (!fs.existsSync(dirPath)) continue;

		const files = fs
			.readdirSync(dirPath)
			.filter((name) => name.endsWith('.md'))
			.sort();

		for (const file of files) {
			const slug = file.replace(/\.md$/, '');
			const content = fs.readFileSync(path.join(dirPath, file), 'utf-8');
			const route = getContentRoute(content, category.slug, slug);
			articles.push({
				urlPath: `/${route.category}/${route.slug}/`,
				originTitle: parseFrontmatterValue(content, 'origin_title'),
				originAuthor: parseFrontmatterValue(content, 'origin_author'),
				originUrl: parseFrontmatterValue(content, 'origin_url'),
				originPublication: parseFrontmatterValue(content, 'origin_publication'),
			});
		}
	}

	return articles;
}

const publicArticles = scanPublicArticles();
const articleWithOrigin =
	publicArticles.find((a) => a.originTitle && a.originAuthor && a.originUrl) ??
	publicArticles.find((a) => a.originTitle || a.originAuthor || a.originUrl || a.originPublication) ??
	null;
const articleWithoutOrigin =
	publicArticles.find(
		(a) => !a.originTitle && !a.originAuthor && !a.originUrl && !a.originPublication,
	) ?? null;

test('页脚和关于页展示全站版权声明', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('footer')).toContainText('多数文章为中文整理译文，版权归原作者');

	await page.goto('/about/');
	await expect(page.locator('main')).toContainText('文末会标明原作者、原名和原文链接');
});

test('有出处的文章渲染统一版权栏，并隐藏原文末 callout', async ({ page }) => {
	test.skip(!articleWithOrigin, '公开分类中未找到包含出处 frontmatter 的文章');
	const article = articleWithOrigin!;

	await page.goto(article.urlPath);

	const bar = page.locator('.haodu-copyright');
	await expect(bar).toBeVisible();
	if (article.originTitle) {
		await expect(bar).toContainText(article.originTitle);
	}
	if (article.originAuthor) {
		await expect(bar).toContainText(article.originAuthor);
	}
	if (article.originUrl) {
		await expect(bar.getByRole('link', { name: '阅读原文' })).toHaveAttribute(
			'href',
			article.originUrl,
		);
	}
	await expect(bar).toContainText('中文由好读整理，版权归原作者');

	const leftover = page.locator('blockquote', { hasText: '出处' });
	await expect(leftover).toHaveCount(0);
});

test('没有出处的文章不显示版权栏', async ({ page }) => {
	test.skip(!articleWithoutOrigin, '公开分类中当前没有无出处的文章');
	const article = articleWithoutOrigin!;

	await page.goto(article.urlPath);
	await expect(page.locator('.haodu-copyright')).toBeHidden();
});

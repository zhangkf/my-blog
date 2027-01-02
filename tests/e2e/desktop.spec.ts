import fs from 'node:fs';
import path from 'node:path';
import { expect, type Page, test } from '@playwright/test';

interface NotionCategory {
	dir: string;
	slug: string;
	published?: boolean;
}

function firstPublicCategorySlug(): string | null {
	const manifestPath = path.join(process.cwd(), 'src', 'notion-categories.json');
	const categories = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as NotionCategory[];
	const first = categories.find((c) => c.published !== false);
	return first?.slug ?? null;
}

async function expectNoHorizontalOverflow(page: Page) {
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth > document.documentElement.clientWidth,
	);
	expect(overflow).toBe(false);
}

test.beforeEach(({ isMobile }) => {
	test.skip(isMobile, '桌面端基础回归测试');
});

test('桌面端首页渲染正常且无横向溢出', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('.page-header h1')).toContainText('好读');
	const links = page.locator('.article-list a');
	const count = await links.count();
	expect(count).toBeGreaterThan(0);
	await expect(page.locator('footer')).toBeVisible();
	await expectNoHorizontalOverflow(page);

	const mainText = (await page.locator('main').innerText()) || '';
	expect(mainText).not.toContain('**');
});

test('桌面端分类页渲染正常且无横向溢出', async ({ page }) => {
	const slug = firstPublicCategorySlug();
	test.skip(!slug, '未找到公开分类');

	await page.goto(`/${slug}/`);
	await expect(page.locator('main')).toBeVisible();
	await expect(page.locator('.article-list a').first()).toBeVisible();
	await expect(page.locator('footer')).toBeVisible();
	await expectNoHorizontalOverflow(page);
});

test('桌面端文章页正文完整且无残留 Markdown 加粗标记', async ({ page }) => {
	await page.goto('/');
	const articlePath = await page.locator('.article-list a').first().getAttribute('href');
	expect(articlePath).toBeTruthy();

	await page.goto(articlePath!);
	await expect(page.locator('.article-header h1')).toBeVisible();
	await expect(page.locator('.prose')).toBeVisible();
	await expect(page.locator('footer')).toBeVisible();
	await expectNoHorizontalOverflow(page);

	const proseText = (await page.locator('.prose').innerText()) || '';
	expect(proseText.trim().length).toBeGreaterThan(0);
	expect(proseText).not.toContain('**');
});

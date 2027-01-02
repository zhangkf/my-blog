import { expect, type Page, test } from '@playwright/test';

async function expectNoHorizontalOverflow(page: Page) {
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth > document.documentElement.clientWidth,
	);
	expect(overflow).toBe(false);
}

test('首页第 1 页显示精选区且主列表不重复', async ({ page }) => {
	await page.goto('/');

	const featured = page.locator('.featured-section');
	await expect(featured).toBeVisible();
	await expect(featured.locator('.featured-lead')).toHaveCount(1);
	await expect(featured.locator('.featured-sub-item')).toHaveCount(2);
	await expect(featured.locator('img')).toHaveCount(0);

	const featuredHrefs = await featured.locator('a.featured-link').evaluateAll((links) =>
		links.map((el) => el.getAttribute('href')).filter(Boolean),
	);
	expect(featuredHrefs).toHaveLength(3);

	const listHrefs = await page.locator('.article-list a').evaluateAll((links) =>
		links.map((el) => el.getAttribute('href')).filter(Boolean),
	);
	expect(listHrefs).toHaveLength(15);

	for (const href of featuredHrefs) {
		expect(listHrefs).not.toContain(href);
	}

	await expectNoHorizontalOverflow(page);
});

test('分类筛选条显示公开分类计数并支持真实静态路由跳转', async ({ page }) => {
	await page.goto('/');

	const filterNav = page.locator('.category-filter');
	await expect(filterNav).toBeVisible();
	await expect(filterNav).not.toContainText('第二大脑');

	const filterText = (await filterNav.innerText()).replace(/\s+/g, ' ').trim();
	expect(filterText).toContain('全部 85');
	expect(filterText).toContain('Health 44');
	expect(filterText).toContain('AI 38');
	expect(filterText).toContain('OS 3');

	await filterNav.getByRole('link', { name: /Health/ }).click();
	await expect(page).toHaveURL(/\/health\/$/);
	await expect(page.locator('.category-filter a.is-active')).toContainText('Health');
	await expect(page.locator('.featured-section')).toHaveCount(0);
	await expect(page.locator('.article-list a')).toHaveCount(15);
	await expectNoHorizontalOverflow(page);
});

test('首页列表展示色点、中文日期和阅读时长', async ({ page }) => {
	await page.goto('/');

	const firstItem = page.locator('.article-list li').first();
	await expect(firstItem.locator('.cat-dot')).toBeVisible();
	await expect(firstItem.locator('time')).toHaveText(/^\s*\d{4}-\d{2}-\d{2}\s*$/);
	await expect(firstItem.locator('.reading-time')).toHaveText(/^约 \d+ 分钟$/);
});

test('静态分页在桌面端与移动端正常展示且单页分类无分页器', async ({ page, isMobile }) => {
	await page.goto('/page/2/');
	await expect(page.locator('.featured-section')).toHaveCount(0);
	await expect(page.locator('.article-list a')).toHaveCount(15);

	const pagination = page.locator('nav.pagination');
	await expect(pagination).toBeVisible();

	if (isMobile) {
		await expect(pagination.locator('.page-numbers')).toBeHidden();
		await expect(pagination.locator('.page-compact')).toBeVisible();
		await expect(pagination.locator('.page-compact')).toHaveText(/^2\s*\/\s*6$/);
		const prevBox = await pagination.locator('.page-prev').boundingBox();
		expect(prevBox?.height ?? 0).toBeGreaterThanOrEqual(44);
	} else {
		await expect(pagination.locator('.page-numbers')).toBeVisible();
		await expect(pagination.locator('.page-compact')).toBeHidden();
		await expect(pagination.locator('.page-num.is-current')).toHaveText('2');
	}
	await expectNoHorizontalOverflow(page);

	// 分类第 2 页
	await page.goto('/health/page/2/');
	await expect(page.locator('.article-list a')).toHaveCount(15);
	await expect(page.locator('nav.pagination')).toBeVisible();
	await expectNoHorizontalOverflow(page);

	// 单页分类 OS 不显示分页器
	await page.goto('/os/');
	await expect(page.locator('.article-list a')).toHaveCount(3);
	await expect(page.locator('nav.pagination')).toHaveCount(0);
	await expectNoHorizontalOverflow(page);
});

test('第二大脑归档页带 noindex 且页脚与关于页保留低权重入口', async ({ page }) => {
	await page.goto('/');
	const footerLink = page.locator('footer a[href="/second-brain/"]');
	await expect(footerLink).toBeVisible();
	await expect(footerLink).toContainText('早年工具与短帖归档（第二大脑 · 32 篇）');

	await page.goto('/about/');
	const aboutLink = page.locator('main a[href="/second-brain/"]');
	await expect(aboutLink).toBeVisible();
	await expect(aboutLink).toContainText('早年工具与短帖归档（第二大脑 · 32 篇）');

	await aboutLink.click();
	await expect(page).toHaveURL(/\/second-brain\/$/);
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
	await expect(page.locator('.archive-list a')).toHaveCount(32);
	await expectNoHorizontalOverflow(page);
});

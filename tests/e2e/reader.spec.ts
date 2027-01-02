import { expect, type Page, test } from '@playwright/test';

async function findArticleByHeadingThreshold(
	page: Page,
	matcher: (count: number) => boolean,
): Promise<{ path: string; headingCount: number }> {
	await page.goto('/');
	const paths = await page.locator('.article-list a').evaluateAll((links) =>
		links
			.map((link) => link.getAttribute('href'))
			.filter((href): href is string => Boolean(href)),
	);

	for (const articlePath of paths) {
		await page.goto(articlePath);
		const count = await page.locator('.prose h2, .prose h3').count();
		if (matcher(count)) {
			return { path: articlePath, headingCount: count };
		}
	}

	throw new Error('Could not find an article matching heading count predicate');
}

function pageNumbersFromText(text?: string | null): { current: number; total: number } {
	const match = text?.match(/(\d+)\s*\/\s*(\d+)/);
	return match ? { current: Number(match[1]), total: Number(match[2]) } : { current: 0, total: 0 };
}

test('阅读时长显示在 .article-meta 末尾且日期保持 YYYY-MM-DD', async ({ page }) => {
	await page.goto('/');
	const firstHref = await page.locator('.article-list a').first().getAttribute('href');
	expect(firstHref).toBeTruthy();

	await page.goto(firstHref!);
	const metaText = (await page.locator('.article-meta').innerText()).replace(/\s+/g, ' ').trim();
	expect(metaText).toMatch(/\d{4}-\d{2}-\d{2}/);

	const match = metaText.match(/约\s*(\d+)\s*分钟/);
	expect(match).toBeTruthy();
	expect(Number(match![1])).toBeGreaterThanOrEqual(1);
});

test('全局页脚包含显性 RSS 订阅链接', async ({ page }) => {
	await page.goto('/');
	const rssLink = page.locator('footer a[href="/rss.xml"]');
	await expect(rssLink).toBeVisible();
	await expect(rssLink).toHaveText('RSS 订阅');
});

test('桌面宽屏与窄屏 TOC 形态及门槛验证', async ({ page, isMobile }) => {
	test.skip(isMobile, '桌面端 TOC 布局验证');

	const withToc = await findArticleByHeadingThreshold(page, (c) => c >= 3);

	// 宽屏 ≥1180px：右侧 sticky TOC 可见且无横向溢出
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto(withToc.path);
	const sidebar = page.locator('.toc-sidebar');
	await expect(sidebar).toBeVisible();
	await expect(page.locator('.toc-inline')).toBeHidden();
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth > document.documentElement.clientWidth,
	);
	expect(overflow).toBe(false);

	// 窄屏 721–1179px：显示默认折叠条
	await page.setViewportSize({ width: 900, height: 800 });
	await expect(sidebar).toBeHidden();
	const inlineToc = page.locator('details.toc-inline');
	await expect(inlineToc).toBeVisible();
	await expect(inlineToc.locator('summary')).toContainText(`目录 · ${withToc.headingCount} 节`);

	// 小于 3 个标题的文章不渲染任何 TOC
	const withoutToc = await findArticleByHeadingThreshold(page, (c) => c < 3);
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto(withoutToc.path);
	await expect(page.locator('.toc-sidebar')).toHaveCount(0);
	await expect(page.locator('.toc-inline')).toHaveCount(0);
	await expect(page.locator('#toc-pill-btn')).toHaveCount(0);
});

test('移动端翻页模式 TOC Bottom Sheet 与滚动模式回退及 RSS 抽屉入口', async ({
	page,
	isMobile,
}) => {
	test.skip(!isMobile, '移动端 TOC 与抽屉验证');

	const withToc = await findArticleByHeadingThreshold(page, (c) => c >= 3);
	await page.goto(withToc.path);

	// 默认进入翻页模式
	await expect(page.locator('body')).toHaveClass(/paged-mode/);
	await expect
		.poll(async () => pageNumbersFromText(await page.locator('#page-info').textContent()).total)
		.toBeGreaterThan(1);

	const pillBtn = page.locator('#toc-pill-btn');
	await expect(pillBtn).toBeVisible();
	await expect(pillBtn).toContainText('目录 ·');
	await expect(page.locator('.toc-inline')).toBeHidden();

	// 唤起 Bottom Sheet
	await pillBtn.click();
	const sheet = page.locator('#toc-sheet');
	await expect(sheet).toHaveAttribute('data-open', 'true');
	await expect(page.locator('body')).toHaveClass(/toc-open/);

	// 打开 Sheet 时按 ArrowRight 不翻页
	const beforePage = pageNumbersFromText(await page.locator('#page-info').textContent()).current;
	await page.keyboard.press('ArrowRight');
	await page.waitForTimeout(150);
	const afterKeyPage = pageNumbersFromText(await page.locator('#page-info').textContent()).current;
	expect(afterKeyPage).toBe(beforePage);

	// 点击最后一个章节应关闭 Sheet 并跳页
	await sheet.locator('.toc-link').last().click();
	await expect(sheet).toHaveAttribute('data-open', 'false');
	await expect(page.locator('body')).not.toHaveClass(/toc-open/);
	await expect
		.poll(async () => pageNumbersFromText(await page.locator('#page-info').textContent()).current)
		.toBeGreaterThanOrEqual(beforePage);

	// 切换回滚动模式，应显示头部折叠条
	await page.locator('#paged-toggle').click();
	await expect(page.locator('body')).not.toHaveClass(/paged-mode/);
	await expect(page.locator('details.toc-inline')).toBeVisible();

	// 移动端文章页抽屉内含主题切换与 RSS 订阅链接
	await page.locator('#menu-toggle').click();
	const menuPanel = page.locator('#menu-panel');
	await expect(menuPanel).toHaveAttribute('data-open', 'true');
	const menuRss = menuPanel.locator('a[href="/rss.xml"]');
	await expect(menuRss).toBeVisible();
	await expect(menuRss).toHaveText('RSS 订阅');
	await expect(menuPanel).toContainText('19:30–07:00 自动暗黑');
});

test('亮/暗模式切换：同 period 刷新保持、跨 period 恢复自动规则', async ({ page, isMobile }) => {
	await page.goto('/');
	const initialDark = await page.evaluate(() =>
		document.documentElement.classList.contains('dark-mode'),
	);

	// 切换主题
	const toggleBtn = page.locator('.nav-theme-btn');
	await expect(toggleBtn).toBeVisible();
	await toggleBtn.click();

	const toggledDark = await page.evaluate(() =>
		document.documentElement.classList.contains('dark-mode'),
	);
	expect(toggledDark).toBe(!initialDark);

	// 验证 localStorage 记录格式 { mode, period }
	const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('haodu-theme') || 'null'));
	expect(stored).toBeTruthy();
	expect(stored.mode).toBe(toggledDark ? 'dark' : 'light');
	expect(['day', 'night']).toContain(stored.period);

	// 同 period 刷新保持
	await page.reload();
	const afterReloadDark = await page.evaluate(() =>
		document.documentElement.classList.contains('dark-mode'),
	);
	expect(afterReloadDark).toBe(toggledDark);

	// 模拟跨 period（写入相反 period 与相反 mode）→ 应忽略并恢复自动规则
	const oppositePeriod = stored.period === 'day' ? 'night' : 'day';
	const oppositeOfAuto = !initialDark ? 'dark' : 'light';
	await page.evaluate(
		({ mode, period }) => {
			localStorage.setItem('haodu-theme', JSON.stringify({ mode, period }));
		},
		{ mode: oppositeOfAuto, period: oppositePeriod },
	);
	await page.reload();
	const afterBoundaryDark = await page.evaluate(() =>
		document.documentElement.classList.contains('dark-mode'),
	);
	expect(afterBoundaryDark).toBe(initialDark);

	// 移动端文章页抽屉按钮也可切换
	if (isMobile) {
		const firstHref = await page.locator('.article-list a').first().getAttribute('href');
		await page.goto(firstHref!);
		await page.locator('#menu-toggle').click();
		await page.locator('#menu-theme-btn').click();
		const articleDark = await page.evaluate(() =>
			document.documentElement.classList.contains('dark-mode'),
		);
		expect(articleDark).toBe(!initialDark);
	}
});

test('localStorage 不可用时不崩溃且会话内可切换主题', async ({ page }) => {
	await page.addInitScript(() => {
		Object.defineProperty(window, 'localStorage', {
			get() {
				throw new Error('SecurityError: localStorage blocked');
			},
		});
	});

	await page.goto('/');
	const initialDark = await page.evaluate(() =>
		document.documentElement.classList.contains('dark-mode'),
	);
	await page.locator('.nav-theme-btn').click();
	const nextDark = await page.evaluate(() =>
		document.documentElement.classList.contains('dark-mode'),
	);
	expect(nextDark).toBe(!initialDark);
});

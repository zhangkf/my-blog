import { expect, test } from '@playwright/test';

const SAMPLE_ARTICLE = '/health/life-you-are-editing-out/';

test.describe('桌面端全站搜索', () => {
	test.beforeEach(({ isMobile }) => {
		test.skip(isMobile, '桌面端搜索用例');
	});

	test('按钮打开、Esc 关闭并归还焦点', async ({ page }) => {
		await page.goto('/');
		const trigger = page.locator('.nav-search-btn');
		await expect(trigger).toBeVisible();

		await trigger.click();
		const modal = page.locator('#haodu-search-modal');
		await expect(modal).toBeVisible();
		await expect(page.locator('#haodu-search-input')).toBeFocused();
		await expect(page.locator('body')).toHaveClass(/search-open/);

		await page.keyboard.press('Escape');
		await expect(modal).toBeHidden();
		await expect(page.locator('body')).not.toHaveClass(/search-open/);
		await expect(trigger).toBeFocused();
	});

	test('/ 与 Ctrl+K 快捷键唤起', async ({ page }) => {
		await page.goto('/');
		const modal = page.locator('#haodu-search-modal');

		await page.keyboard.press('/');
		await expect(modal).toBeVisible();
		await expect(page.locator('#haodu-search-input')).toBeFocused();

		await page.keyboard.press('Escape');
		await expect(modal).toBeHidden();

		await page.keyboard.press('ControlOrMeta+k');
		await expect(modal).toBeVisible();
		await expect(page.locator('#haodu-search-input')).toBeFocused();
	});

	test('关键词检索、高亮、方向键导航、分类筛选与空态', async ({ page }) => {
		await page.goto('/');
		await page.locator('.nav-search-btn').click();
		const input = page.locator('#haodu-search-input');

		// 检索关键词出结果与高亮
		await input.fill('Agent');
		const items = page.locator('.search-result-item');
		await expect(items.first()).toBeVisible();
		await expect(page.locator('.search-result-link mark').first()).toBeVisible();

		// 方向键选中
		await page.keyboard.press('ArrowDown');
		await expect(items.first()).toHaveClass(/is-selected/);
		if ((await items.count()) > 1) {
			await page.keyboard.press('ArrowDown');
			await expect(items.nth(1)).toHaveClass(/is-selected/);
			await page.keyboard.press('ArrowUp');
			await expect(items.first()).toHaveClass(/is-selected/);
		}

		// 分类筛选：只保留 全部 / Health / AI / OS
		const pills = page.locator('.search-pill');
		const pillTexts = (await pills.allInnerTexts()).map((t) => t.trim());
		expect(pillTexts).toEqual(['全部', 'Health', 'AI', 'OS']);

		await page.locator('.search-pill', { hasText: 'AI' }).click();
		await expect(items.first()).toBeVisible();
		const cats = await page.locator('.search-result-cat').allInnerTexts();
		expect(cats.length).toBeGreaterThan(0);
		for (const c of cats) {
			expect(c.trim()).toBe('AI');
		}

		// 切换到 Health 并搜索明显不存在的词验证空态
		await page.locator('.search-pill', { hasText: 'Health' }).click();
		await input.fill('zzzxxyyqq_not_found_12345');
		await expect(page.locator('#haodu-search-status')).toContainText('未找到');
		await expect(items).toHaveCount(0);

		// 验证 Archived / 第二大脑 文章不会出现在结果中
		await page.locator('.search-pill', { hasText: '全部' }).click();
		await input.fill('LLM Wiki');
		await page.waitForTimeout(400);
		const hrefs = await page.locator('.search-result-link').evaluateAll((els) =>
			els.map((el) => el.getAttribute('href') || ''),
		);
		for (const href of hrefs) {
			expect(href).not.toMatch(/^\/(archived|second-brain|agent)\//);
		}
	});
});

test.describe('移动端与微信 WebView 搜索', () => {
	test.beforeEach(({ isMobile }) => {
		test.skip(!isMobile, '移动端搜索用例');
	});

	test('首页顶栏搜索按钮热区合规且可打开弹窗', async ({ page }) => {
		await page.goto('/');
		const btn = page.locator('.nav-search-btn');
		await expect(btn).toBeVisible();
		const box = await btn.boundingBox();
		expect(box).not.toBeNull();
		expect(box!.width).toBeGreaterThanOrEqual(44);
		expect(box!.height).toBeGreaterThanOrEqual(44);

		await btn.click();
		await expect(page.locator('#haodu-search-modal')).toBeVisible();
		await page.locator('.search-close').click();
		await expect(page.locator('#haodu-search-modal')).toBeHidden();
	});

	test('文章页抽屉内搜索：先关抽屉、再开弹窗、期间禁用翻页键', async ({ page }) => {
		await page.goto(SAMPLE_ARTICLE);
		await expect(page.locator('body')).toHaveClass(/paged-mode/);
		// 不新增右上角搜索按钮
		await expect(page.locator('.nav-search-btn')).toBeHidden();

		const indicator = page.locator('#page-info');
		await expect(indicator).toHaveText(/^1 \/ \d+$/);
		const initialPage = (await indicator.innerText()).trim();

		// 打开左上角菜单抽屉并点击「搜索文章…」
		await page.locator('#menu-toggle').click();
		const panel = page.locator('#menu-panel');
		await expect(panel).toHaveAttribute('data-open', 'true');

		const drawerSearchBtn = page.locator('#menu-search-btn');
		await expect(drawerSearchBtn).toBeVisible();
		await drawerSearchBtn.click();

		// 抽屉已关闭、搜索弹窗已打开
		await expect(panel).toHaveAttribute('data-open', 'false');
		await expect(page.locator('#haodu-search-modal')).toBeVisible();
		await expect(page.locator('body')).toHaveClass(/search-open/);

		// 弹窗打开时按 ArrowRight 不触发翻页
		await page.keyboard.press('ArrowRight');
		await expect(indicator).toHaveText(initialPage);

		// 关闭搜索弹窗后仍在原页
		await page.locator('.search-close').click();
		await expect(page.locator('#haodu-search-modal')).toBeHidden();
		await expect(indicator).toHaveText(initialPage);
	});
});

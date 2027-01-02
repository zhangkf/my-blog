import assert from 'node:assert/strict';
import test from 'node:test';
import {
	FEATURED_COUNT,
	PAGE_SIZE,
	getPostKey,
	selectFeaturedPosts,
} from './featured.mjs';

function makeItem(id, dateStr, opts = {}) {
	const { categorySlug = 'ai', categoryDir = 'AI', featured, editor_note } = opts;
	return {
		categorySlug,
		categoryDir,
		post: {
			id,
			data: {
				title: `Title ${id}`,
				pubDate: new Date(dateStr),
				...(featured !== undefined ? { featured } : {}),
				...(editor_note !== undefined ? { editor_note } : {}),
			},
		},
	};
}

test('constants match homepage design spec', () => {
	assert.equal(PAGE_SIZE, 15);
	assert.equal(FEATURED_COUNT, 3);
});

test('selectFeaturedPosts falls back to latest 3 when no featured flags exist', () => {
	const items = [
		makeItem('p1', '2026-01-01'),
		makeItem('p5', '2026-01-05'),
		makeItem('p3', '2026-01-03'),
		makeItem('p4', '2026-01-04'),
		makeItem('p2', '2026-01-02'),
	];
	const result = selectFeaturedPosts(items);

	assert.equal(result.lead?.post.id, 'p5');
	assert.deepEqual(result.secondary.map((x) => x.post.id), ['p4', 'p3']);
	assert.deepEqual(result.all.map((x) => x.post.id), ['p5', 'p4', 'p3']);
	assert.deepEqual(result.rest.map((x) => x.post.id), ['p2', 'p1']);
});

test('selectFeaturedPosts prioritizes featured=true and backfills to 3', () => {
	const items = [
		makeItem('latest', '2026-05-10'),
		makeItem('second-latest', '2026-05-09'),
		makeItem('picked-old', '2026-01-01', { featured: true, editor_note: '编辑注' }),
		makeItem('third-latest', '2026-05-08'),
		makeItem('picked-mid', '2026-03-01', { featured: true }),
	];
	const result = selectFeaturedPosts(items);

	assert.equal(result.lead?.post.id, 'picked-mid');
	assert.deepEqual(result.secondary.map((x) => x.post.id), ['picked-old', 'latest']);
	assert.deepEqual(result.rest.map((x) => x.post.id), ['second-latest', 'third-latest']);
	// Ensures original input was not mutated
	assert.equal(items[0].post.id, 'latest');
});

test('selectFeaturedPosts caps featured posts at 3 and moves extras to rest', () => {
	const items = [
		makeItem('f1', '2026-01-01', { featured: true }),
		makeItem('f2', '2026-02-01', { featured: true }),
		makeItem('f3', '2026-03-01', { featured: true }),
		makeItem('f4', '2026-04-01', { featured: true }),
		makeItem('n1', '2026-05-01'),
	];
	const result = selectFeaturedPosts(items);

	assert.deepEqual(result.all.map((x) => x.post.id), ['f4', 'f3', 'f2']);
	assert.deepEqual(result.rest.map((x) => x.post.id), ['n1', 'f1']);
});

test('selectFeaturedPosts handles fewer than 3 posts and duplicate ids across categories', () => {
	const items = [
		makeItem('same-id', '2026-02-01', { categorySlug: 'ai', categoryDir: 'AI' }),
		makeItem('same-id', '2026-01-01', { categorySlug: 'health', categoryDir: 'Health' }),
	];
	const result = selectFeaturedPosts(items);

	assert.equal(getPostKey(items[0]), 'ai:same-id');
	assert.equal(getPostKey(items[1]), 'health:same-id');
	assert.equal(result.lead?.categorySlug, 'ai');
	assert.equal(result.secondary.length, 1);
	assert.equal(result.secondary[0].categorySlug, 'health');
	assert.equal(result.rest.length, 0);
});

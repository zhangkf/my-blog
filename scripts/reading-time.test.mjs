import assert from 'node:assert/strict';
import test from 'node:test';
import {
	estimateReadingMinutes,
	formatReadingTime,
	stripMarkdownForReadingTime,
} from './reading-time.mjs';

test('empty or very short text returns minimum 1 minute', () => {
	assert.equal(estimateReadingMinutes(''), 1);
	assert.equal(estimateReadingMinutes('   \n\t  '), 1);
	assert.equal(estimateReadingMinutes('你好世界'), 1);
	assert.equal(estimateReadingMinutes('Hello world'), 1);
});

test('estimates CJK reading time at ~380 chars/min', () => {
	assert.equal(estimateReadingMinutes('字'.repeat(380)), 1);
	assert.equal(estimateReadingMinutes('字'.repeat(760)), 2);
	assert.equal(estimateReadingMinutes('字'.repeat(1900)), 5);
});

test('estimates English reading time at ~210 words/min', () => {
	assert.equal(estimateReadingMinutes('word '.repeat(210)), 1);
	assert.equal(estimateReadingMinutes('word '.repeat(420)), 2);
	assert.equal(estimateReadingMinutes('word '.repeat(840)), 4);
});

test('estimates mixed CJK and English content', () => {
	// 380 CJK chars (1 min) + 420 English words (2 min) = 3 min
	const mixed = `${'字'.repeat(380)} ${'word '.repeat(420)}`;
	assert.equal(estimateReadingMinutes(mixed), 3);
});

test('strips frontmatter, markdown URLs, HTML tags, and code fence markers', () => {
	const raw = [
		'---',
		'title: 很长的标题应该被忽略',
		'description: ' + '字'.repeat(2000),
		'---',
		'',
		'![配图说明](https://example.com/' + 'a'.repeat(500) + '.png)',
		'阅读 [好读文章](https://example.com/' + 'long-url/'.repeat(50) + ')',
		'<div class="wrapper"><span>正文</span></div>',
		'```javascript',
		'const x = 1;',
		'```',
	].join('\n');

	const stripped = stripMarkdownForReadingTime(raw);
	assert.ok(!stripped.includes('title: 很长的标题'));
	assert.ok(!stripped.includes('https://example.com'));
	assert.ok(!stripped.includes('<div'));
	assert.ok(!stripped.includes('```'));
	assert.ok(stripped.includes('好读文章'));
	assert.ok(stripped.includes('正文'));
	assert.equal(estimateReadingMinutes(raw), 1);
});

test('formatReadingTime formats label correctly', () => {
	assert.equal(formatReadingTime(0), '约 1 分钟');
	assert.equal(formatReadingTime(1), '约 1 分钟');
	assert.equal(formatReadingTime(6), '约 6 分钟');
	assert.equal(formatReadingTime(5.6), '约 6 分钟');
});

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { unified } from "unified";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import fixCjkEmphasis from "./remark-fix-cjk-emphasis.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_DIR = path.resolve(__dirname, "..", "src", "content");

function parseWithFix(markdown) {
	const processor = unified().use(remarkParse).use(remarkGfm).use(fixCjkEmphasis);
	const tree = processor.parse(markdown);
	processor.runSync(tree, markdown);
	return tree;
}

function collectText(node, out = []) {
	if (!node || typeof node !== "object") return out;
	if (node.type === "text" && typeof node.value === "string") out.push(node.value);
	if (Array.isArray(node.children)) {
		for (const child of node.children) collectText(child, out);
	}
	return out;
}

function stripFrontmatter(source) {
	if (!source.startsWith("---\n")) return source;
	const end = source.indexOf("\n---\n", 4);
	return end === -1 ? source : source.slice(end + 5);
}

function walkFiles(dir, out = []) {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) walkFiles(full, out);
		else if (entry.name.endsWith(".md") || entry.name.endsWith(".mdx")) out.push(full);
	}
	return out;
}

test("中文标点后的闭合 ** 仍可构成加粗", () => {
	const tree = parseWithFix("**内容。**它们紧接着出现。");
	const text = collectText(tree).join("");
	assert.equal(text.includes("**"), false);
	const strong = [];
	(function find(n) {
		if (!n || typeof n !== "object") return;
		if (n.type === "strong") strong.push(n);
		(n.children || []).forEach(find);
	})(tree);
	assert.equal(strong.length, 1);
	assert.equal(strong[0].children[0].value, "内容。");
});

test("** 内侧多余的空格被忽略", () => {
	const tree = parseWithFix("**劳动力市场正在分裂成两派。 **\n\n** 好的答案应当归档回 wiki。**你要的");
	const text = collectText(tree).join("");
	assert.equal(text.includes("**"), false);
});

test("glob 等非强调的 ** 保持原样", () => {
	const tree = parseWithFix('运行 `--mask "**/*.md"` 即可。');
	const codes = [];
	(function find(n) {
		if (!n || typeof n !== "object") return;
		if (n.type === "inlineCode") codes.push(n.value);
		(n.children || []).forEach(find);
	})(tree);
	assert.deepEqual(codes, ['--mask "**/*.md"']);
});

test("所有文章正文经插件后不残留成对 ** 标记", () => {
	const files = walkFiles(CONTENT_DIR);
	const problems = [];
	for (const file of files) {
		const source = stripFrontmatter(fs.readFileSync(file, "utf-8"));
		const tree = parseWithFix(source);
		const leftover = collectText(tree).filter((t) => /\*\*[^*]*\*\*/.test(t));
		if (leftover.length) {
			problems.push(`${path.relative(CONTENT_DIR, file)}: ${leftover[0].slice(0, 80)}`);
		}
	}
	assert.deepEqual(problems, []);
});

/**
 * Remark 插件：修复中文排版下未渲染的加粗标记 `**...**`
 *
 * CommonMark 的强调边界规则（flanking delimiter run）在 CJK 标点处会失效：
 *   `**内容。**它们`     —— 闭合 `**` 前是中文标点、后紧跟文字 → 不构成闭合
 *   `**内容。 **`        —— 闭合 `**` 前有空格
 *   `** 内容。**它们`    —— 开头 `**` 后有空格
 * 这些写法在 mdast 里会原样留在 text 节点，页面就把 `**` 直接显示出来。
 *
 * 本插件在 mdast 阶段把 text 节点中残留的 `**...**` 转成 strong 节点，
 * 渲染层兜底，不依赖作者或 Notion 同步时的手工修补。
 */

/**
 * @param {string} value
 * @returns {Array<{type: string, value?: string, children?: any[]}> | null}
 */
function splitEmphasis(value) {
	const re = /\*\*[ \t]*([^ \t*\n][^*\n]*?)[ \t]*\*\*/g;
	const nodes = [];
	let last = 0;
	let matched = false;
	for (const m of value.matchAll(re)) {
		matched = true;
		const start = m.index;
		const inner = m[1].trim();
		if (start > last) nodes.push({ type: "text", value: value.slice(last, start) });
		if (inner) nodes.push({ type: "strong", children: [{ type: "text", value: inner }] });
		last = start + m[0].length;
	}
	if (!matched) return null;
	if (last < value.length) nodes.push({ type: "text", value: value.slice(last) });
	return nodes;
}

function walk(node) {
	if (!node || typeof node !== "object") return;
	// 只处理普通文本节点；行内代码/代码块由各自节点类型承载，不会进来
	if (Array.isArray(node.children)) {
		const next = [];
		for (const child of node.children) {
			if (child && child.type === "text" && typeof child.value === "string" && child.value.includes("**")) {
				const fixed = splitEmphasis(child.value);
				if (fixed) {
					for (const n of fixed) next.push(n);
					continue;
				}
			}
			walk(child);
			next.push(child);
		}
		node.children = next;
	}
}

export default function fixCjkEmphasis() {
	return (tree) => walk(tree);
}

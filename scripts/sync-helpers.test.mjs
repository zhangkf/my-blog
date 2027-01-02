import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  collectArticleRoutes,
  getShanghaiDateString,
  resolveArticleDates,
} from "./sync-helpers.mjs";

test("collectArticleRoutes 保护无 notion_id 的直提交路由并保留现有 pubDate", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "haodu-routes-"));
  try {
    const aiDir = path.join(tmpDir, "AI");
    fs.mkdirSync(aiDir, { recursive: true });
    fs.writeFileSync(
      path.join(aiDir, "direct-post.md"),
      `---\ntitle: 'Direct'\npubDate: '2026-04-10'\nroute_category: 'ai'\nroute_slug: 'direct-post'\nsource: 'direct'\n---\n\nBody\n`,
      "utf-8"
    );
    fs.writeFileSync(
      path.join(aiDir, "notion-post.md"),
      `---\ntitle: 'Notion'\npubDate: '2026-03-01T00:03'\nroute_category: 'ai'\nroute_slug: 'notion-post'\nsource: notion\nnotion_id: 'page-123'\n---\n\nBody\n`,
      "utf-8"
    );

    const { byNotionId, reservedRoutes } = collectArticleRoutes(tmpDir, [
      { dir: "AI", slug: "ai", published: true },
    ]);

    assert.equal(reservedRoutes.get("/ai/direct-post/"), "local:AI/direct-post.md");
    assert.equal(reservedRoutes.get("/ai/notion-post/"), "page-123");
    assert.deepEqual(byNotionId.get("page-123"), {
      routeCategory: "ai",
      routeSlug: "notion-post",
      pubDate: "2026-03-01T00:03",
    });
    assert.equal(byNotionId.size, 1);
    assert.equal(reservedRoutes.size, 2);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("collectArticleRoutes 检测到重复 notion_id 时抛错", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "haodu-routes-dup-"));
  try {
    const aiDir = path.join(tmpDir, "AI");
    fs.mkdirSync(aiDir, { recursive: true });
    for (const file of ["a.md", "b.md"]) {
      fs.writeFileSync(
        path.join(aiDir, file),
        `---\ntitle: '${file}'\nnotion_id: 'dup-id'\n---\n`,
        "utf-8"
      );
    }

    assert.throws(
      () =>
        collectArticleRoutes(tmpDir, [{ dir: "AI", slug: "ai", published: true }]),
      /Duplicate notion_id found in local content: dup-id/
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("resolveArticleDates 已有文章保留原 pubDate，不被 originDate 或当天覆盖", () => {
  const result = resolveArticleDates({
    existingPubDate: "2025-11-20",
    originDate: "2024-08-01",
    title: "普通文章",
    syncDate: "2026-05-01",
  });
  assert.deepEqual(result, {
    pubDate: "2025-11-20",
    originDate: "2024-08-01",
  });
});

test("resolveArticleDates 已有系列文章保留原 pubDate（不重算分钟偏移）", () => {
  const result = resolveArticleDates({
    existingPubDate: "2026-02-10T00:04",
    originDate: "2026-02-10",
    title: "4. Fourth Entry",
    syncDate: "2026-05-01",
  });
  assert.deepEqual(result, {
    pubDate: "2026-02-10T00:04",
    originDate: "2026-02-10",
  });
});

test("resolveArticleDates 新文章使用北京时间当天作为 pubDate 并保留 originDate", () => {
  // 2026-05-01T18:30:00Z → 2026-05-02 02:30 in Asia/Shanghai
  const now = new Date("2026-05-01T18:30:00Z");
  assert.equal(getShanghaiDateString(now), "2026-05-02");

  const result = resolveArticleDates({
    existingPubDate: null,
    originDate: "2024-06-15",
    title: "新同步文章",
    now,
  });
  assert.deepEqual(result, {
    pubDate: "2026-05-02",
    originDate: "2024-06-15",
  });
});

test("resolveArticleDates 新系列文章基于上线当天增加分钟偏移", () => {
  const result = resolveArticleDates({
    existingPubDate: null,
    originDate: "2025-01-03",
    title: "7. Complexity",
    syncDate: "2026-05-02",
  });
  assert.deepEqual(result, {
    pubDate: "2026-05-02T00:07",
    originDate: "2025-01-03",
  });
});

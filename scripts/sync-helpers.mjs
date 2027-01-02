import fs from "node:fs";
import path from "node:path";
import { getContentRoute, parseFrontmatterValue } from "./content-routing.mjs";

export function getShanghaiDateString(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

/**
 * Scan local category directories for existing article routes.
 * Protects both Notion-synced files (keyed by notion_id) and direct-commit
 * files without notion_id (keyed by `local:<relPath>`) so a new Notion page
 * can never overwrite an existing route.
 */
export function collectArticleRoutes(contentDir, categories) {
  const byNotionId = new Map();
  const reservedRoutes = new Map();

  for (const { dir, slug: categorySlug } of categories) {
    const categoryPath = path.join(contentDir, dir);
    if (!fs.existsSync(categoryPath)) continue;

    for (const entry of fs.readdirSync(categoryPath, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.match(/\.mdx?$/)) continue;

      const relPath = path.join(dir, entry.name);
      const content = fs.readFileSync(path.join(categoryPath, entry.name), "utf-8");
      const route = getContentRoute(
        content,
        categorySlug,
        entry.name.replace(/\.mdx?$/, "")
      );
      const routeKey = `/${route.category}/${route.slug}/`;
      const notionId = parseFrontmatterValue(content, "notion_id");

      if (notionId) {
        if (byNotionId.has(notionId)) {
          throw new Error(`Duplicate notion_id found in local content: ${notionId}`);
        }
        const pubDate = parseFrontmatterValue(content, "pubDate");
        byNotionId.set(notionId, {
          routeCategory: route.category,
          routeSlug: route.slug,
          pubDate,
        });
        reservedRoutes.set(routeKey, notionId);
      } else {
        reservedRoutes.set(routeKey, `local:${relPath}`);
      }
    }
  }

  return { byNotionId, reservedRoutes };
}

/**
 * Resolve pubDate and originDate for a synced article.
 * - Existing articles keep their existing pubDate untouched (including series offsets).
 * - New articles use today's Asia/Shanghai date (or provided syncDate) as pubDate,
 *   while preserving originDate separately in origin_date.
 * - For new numbered series articles ("N. Title"), add seqNum minutes so descending
 *   sort places higher numbers first within the same sync day.
 */
export function resolveArticleDates({
  existingPubDate = null,
  originDate = null,
  title = "",
  syncDate = null,
  now = new Date(),
} = {}) {
  const resolvedOriginDate = originDate || null;

  if (existingPubDate) {
    return {
      pubDate: existingPubDate,
      originDate: resolvedOriginDate,
    };
  }

  const baseDate = syncDate || getShanghaiDateString(now);
  let pubDate = baseDate;

  const seqMatch = title.match(/^(\d+)\.\s/);
  if (seqMatch) {
    const seqNum = parseInt(seqMatch[1], 10);
    const base = new Date(`${baseDate}T00:00:00Z`);
    base.setUTCMinutes(base.getUTCMinutes() + seqNum);
    const iso = base.toISOString();
    pubDate = `${iso.split("T")[0]}T${iso.split("T")[1].slice(0, 5)}`;
  }

  return {
    pubDate,
    originDate: resolvedOriginDate,
  };
}

/**
 * @param {{ title?: string, intro?: string, body?: string, links?: { key?: string, url: string }[] }} snippet
 * @param {"markdown" | "html"} format
 */
export function composePostFromSnippet(snippet, format = "markdown") {
  const parts = [];
  if (snippet.title) parts.push(String(snippet.title).trim());
  if (snippet.intro) parts.push(String(snippet.intro).trim());
  if (snippet.body) parts.push(String(snippet.body).trim());
  for (const link of snippet.links || []) {
    const url = String(link.url || "").trim();
    if (!url) continue;
    const key = String(link.key ?? "").trim() || url;
    if (format === "html") {
      parts.push(
        `<a href="${escapeAttr(url)}" rel="nofollow noopener" target="_blank">${escapeHtml(key)}</a>`,
      );
    } else {
      parts.push(`[${key}](${url})`);
    }
  }
  return parts.filter(Boolean).join("\n\n");
}

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function escapeAttr(s) {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}
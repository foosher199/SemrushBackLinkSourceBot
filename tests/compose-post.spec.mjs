import test from "node:test";
import assert from "node:assert/strict";
import { composePostFromSnippet } from "../lib/compose-post.mjs";

test("composePostFromSnippet merges body and key/url links as markdown", () => {
  const out = composePostFromSnippet(
    {
      intro: "主推文案",
      links: [
        { key: "关键词锚", url: "https://example.com/page" },
        { key: "备用", url: "https://other.test/" },
      ],
    },
    "markdown",
  );
  assert.match(out, /主推文案/);
  assert.match(out, /\[关键词锚\]\(https:\/\/example\.com\/page\)/);
});

test("composePostFromSnippet html uses key as anchor text", () => {
  const out = composePostFromSnippet(
    { links: [{ key: "点这里", url: "https://a.b/" }] },
    "html",
  );
  assert.match(out, /<a href="https:\/\/a\.b\/"[^>]*>点这里<\/a>/);
});
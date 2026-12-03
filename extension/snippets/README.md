# 按来源域名存放的帖子素材

文件名 = **来源页域名**（不含 `www.`，小写），例如 `example.com.json`。

也可把 Semrush/业务侧提供的 Excel 放在 `sources/`，命名 **`<域名>-inner-links-value.xlsx`**，首列 `key`、次列 `url`，然后用：

```bash
node scripts/xlsx-to-snippet.mjs extension/snippets/sources/copysymbols.io-inner-links-value.xlsx
```

生成同名的 `<域名>.json` 供扩展加载。

**记录表** `sources/<域名>-inner-links-record.xlsx`：

```bash
node scripts/xlsx-record-to-json.mjs extension/snippets/sources/copysymbols.io-inner-links-record.xlsx
```

→ `extension/snippets/records/<域名>-record.json`（TARGET_URL、posted/failed 等）。详见 [docs/INNER-LINKS-FILES.md](../../docs/INNER-LINKS-FILES.md)。

选中表格行（`inner-links-value`）或记录里的 **TARGET_URL** 时，正文仍来自 **value** JSON：`key` + `url` 拼帖。

## JSON 格式

```json
{
  "title": "可选标题",
  "intro": "可选导语",
  "body": "可选正文段落（会排在链接前面）",
  "links": [
    { "key": "锚文本 A", "url": "https://your-target.com/a" },
    { "key": "锚文本 B", "url": "https://your-target.com/b" }
  ]
}
```

也可在扩展面板「帖子编排」里为某个域名 **粘贴/保存自定义 JSON**（存在浏览器本地，优先于本目录文件）。
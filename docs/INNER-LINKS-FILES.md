# inner-links-value 与 inner-links-record 两套文件

同一推广站（如 `copysymbols.io`）通常有两份 Excel：

| 文件 | 命名 | 作用 |
|------|------|------|
| **素材** | `<站名>-inner-links-value.xlsx` | 发帖**正文里的链接**：列 `key`（锚文本）、`url`（落地页） |
| **记录** | `<站名>-inner-links-record.xlsx` | **去哪发帖、是否已发**：见下表列 |

## record 表头

| 列 | 含义 |
|----|------|
| `MASTER_UUID` | 任务/主表行 ID（可与 Semrush 导出对应） |
| `TARGET_URL` | **要去留言/投稿的页面**（外链来源站上的具体 URL） |
| `POSTED_STATUS` | `posted` / `failed` |
| `PROCESSED_AT` | 处理日期 |
| `INNER_LINK_COUNT` | 该行内链条数（常与 value 里 `links` 条数一致，如 3） |
| `DETAIL` | 如 `auto_posted`、`empty_url`、`workflow_error: …` |

## 工作流程

1. Semrush 反向链接表：用 `[class*="inner-links-value"]` 对齐行，看 **内链数**。
2. **value** → 拼出要在目标站发布的正文（`[key](url)`）。
3. **record** → 记下 `TARGET_URL` 是否已 `posted`，避免重复；`empty_url` 等多半是占位失败行。

## 转换命令

```bash
node scripts/xlsx-to-snippet.mjs extension/snippets/sources/copysymbols.io-inner-links-value.xlsx
node scripts/xlsx-record-to-json.mjs extension/snippets/sources/copysymbols.io-inner-links-record.xlsx
```

生成：

- `extension/snippets/copysymbols.io.json`
- `extension/snippets/records/copysymbols.io-record.json`

扩展「帖子编排」中选 **素材站** → **加载发帖记录** → 勾选待处理 `TARGET_URL` → **生成帖子**（正文来自 value，标题附目标 URL）。
# z_backlink_data

把整目录的 Excel 放进这里（可含子文件夹），**无需逐个手动转换**。

命名约定（与素材站域名一致）：

- `<域名>-inner-links-value.xlsx` — 列 `key` | `url`
- `<域名>-inner-links-record.xlsx` — 列 `MASTER_UUID` | `TARGET_URL` | `POSTED_STATUS` | …

同步到扩展内置 JSON：

```bash
node scripts/sync-z-backlink-data.mjs
# 或
Z_BACKLINK_DATA=/你的绝对路径 node scripts/sync-z-backlink-data.mjs
```

然后重新加载 Chrome 扩展；「帖子编排」里会从 `index.json` 列出所有素材站。

> 本目录可含敏感业务数据，建议加入 `.gitignore`（仅在本地或私有仓库保留）。
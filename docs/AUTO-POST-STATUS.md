# 自动发内链 — 当前能力说明

## 已经可以做的

| 能力 | 说明 |
|------|------|
| Semrush **翻页 + 导出当前页** | 扩展「翻页导出」页签 |
| **整目录** value/record Excel | `z_backlink_data/` + `node scripts/sync-z-backlink-data.mjs` → 扩展读 `snippets/index.json` |
| **拼发帖正文** | 「帖子编排」：按素材站加载 value（key+url），按 record 勾选 TARGET_URL，生成可复制正文 |

## 尚未在本仓库实现的

**不会**自动打开 `TARGET_URL`、找留言框/投稿表单、粘贴并提交。

你 record 里的 `auto_posted`、`workflow_error: 页面还打不开，没法定位发帖框`、`no_public_form` 等，来自**另一套发帖自动化**（或手工 + 外部脚本），与当前 Chrome 扩展不是同一程序。

若要「全自动发内链」，通常还需要其中一种方案：

1. Playwright / Agent 打开 TARGET_URL，按站点类型填表并写回 record；
2. 或把现有发帖机器人接上：读取 `extension/snippets/records/<站>-record.json` 中 `postedStatus !== posted` 的行。

本仓库已统一 **数据目录与 JSON 索引**，便于上述机器人只读 `z_backlink_data` 同步结果，而不用逐个 xlsx 手工转换。

## 推荐工作流（现在）

1. 把整个 `z_backlink_data` 放到仓库目录或设置 `Z_BACKLINK_DATA`。
2. `node scripts/sync-z-backlink-data.mjs`
3. 重载扩展 → 选素材站 → **加载发帖记录** → 勾选待处理 → **生成帖子** → 复制到你现有的发帖工具/浏览器流程。

有新的 `*-inner-links-*.xlsx` 时重复步骤 2 即可。
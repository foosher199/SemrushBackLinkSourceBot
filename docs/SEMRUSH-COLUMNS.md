# Semrush 反向链接表格 · 常见列与 DOM 片段

本文说明 Backlinks 列表里与「内部链接」相关的 class 片段，便于在浏览器自动化或读 DOM 时定位。

## `*-inner-links-value` 是什么？

- **页面位置**：反向链接报告表格中，每一行表示一条外链；该行描述的是 **来源页（Source page）** 上的指标。
- **业务含义**：**Internal Links / 内部链接** —— 该来源页上，指向 **同一网站内其他页面** 的链接数量（不是指向你分析目标的站外链接数）。
- **与 `*-outer-links-value` / External 对照**：  
  - **External Links**：来源页指向 **其他网站** 的链接数。  
  - **Internal Links**：来源页指向 **本站** 的链接数。
- **`*-inner-links-value`**：Semrush 前端（Intergalactic + CSS Modules）给单元格数字用的 class **后半段**是稳定的 `inner-links-value`，前面是一段会变的哈希前缀，例如 `sc-abc123-inner-links-value`。  
  因此自动化里常用选择器：**`[class*="inner-links-value"]`**（即你说的 `*-inner-links-value`）。

### 读单元格数字示例

```javascript
function readInnerLinksFromRow(rowEl) {
  const cell = rowEl.querySelector('[class*="inner-links-value"]');
  if (!cell) return null;
  const n = parseInt(String(cell.textContent).replace(/[^\d]/g, ""), 10);
  return Number.isFinite(n) ? n : null;
}
```

导出 Excel/CSV 时，列名常为 **Internal Links**、**internal_num**（API v3）或 **internal_links_count**（API v4），与页面上该格数值一致。

## Backlinks 表常见列（语义）

| 界面 / 导出常见名 | 含义 |
|-------------------|------|
| Authority Score / page_score | 来源页权威度 |
| Source URL | 发现外链的页面 URL |
| Target URL | 外链指向的落地页 |
| Anchor | 锚文本 |
| **Internal Links** | 来源页上的站内链接数 → DOM 常对应 `*-inner-links-value` |
| **External Links** | 来源页上的外链数 → DOM 常对应 `*-outer-links-value` 或类似片段 |
| First / Last Seen | 首次 / 最近发现时间 |

## 与本仓库工具的关系

1. **翻页导出**：点击「导出当前页面」→ 翻页 → 再导出（Excel/CSV 中含 Internal Links 列）。  
2. **帖子编排**（扩展 v2.1+）：用 `[class*="inner-links-value"]` **定位表格行**，把该行 **来源页域名** 列出来供勾选；选中后读取 `extension/snippets/<域名>.json`，用文件里的 `key`（锚文本）+ `url` 拼接成 Markdown/HTML 帖子正文（见 `extension/snippets/README.md`）。

## 不稳定之处

- class 哈希前缀会变，不要写死完整 class 名，用 **`*=inner-links-value`**。  
- 列顺序、文案会随语言（中/英）变化；导出文件的列名更稳妥。  
- 镜像站 `sem.3ue.co` 与官方 Semrush 结构通常一致，但改版后需在 DevTools 里再核对一次。
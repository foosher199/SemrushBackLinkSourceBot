(function () {
  if (!/\/analytics\/backlinks/i.test(location.pathname + location.search)) return;
  if (document.getElementById("blsb-panel")) return;

  const root = document.createElement("div");
  root.id = "blsb-panel";
  root.innerHTML = `
    <style>
      #blsb-panel {
        position:fixed; right:16px; bottom:16px; z-index:2147483647; width:320px;
        font:13px/1.45 system-ui,sans-serif; color:#1f2937;
        background:#ffffff; border:1px solid #e5e7eb; border-radius:12px;
        box-shadow:0 4px 24px rgba(15,23,42,.08), 0 1px 3px rgba(15,23,42,.06);
      }
      #blsb-panel .hd {
        padding:10px 12px; font-weight:600; color:#111827;
        border-bottom:1px solid #f3f4f6; display:flex; justify-content:space-between; align-items:center;
      }
      #blsb-panel .tabs { display:flex; gap:4px; padding:8px 12px 0; border-bottom:1px solid #f3f4f6; }
      #blsb-panel .tabs button {
        flex:1; padding:6px 8px; border:0; border-radius:8px 8px 0 0; cursor:pointer;
        background:#f9fafb; color:#6b7280; font-size:12px; font-weight:600;
      }
      #blsb-panel .tabs button.on { background:#fff; color:#7c3aed; box-shadow:inset 0 -2px 0 #7c3aed; }
      #blsb-panel .pane { display:none; padding:10px 12px; }
      #blsb-panel .pane.on { display:block; }
      #blsb-panel label { font-size:11px; color:#6b7280; display:block; margin-top:6px; }
      #blsb-panel input, #blsb-panel select, #blsb-panel textarea {
        width:100%; margin-top:4px; padding:7px 8px;
        background:#f9fafb; border:1px solid #d1d5db; color:#111827; border-radius:8px;
        box-sizing:border-box;
      }
      #blsb-panel textarea { min-height:72px; font-family:ui-monospace, monospace; font-size:11px; resize:vertical; }
      #blsb-panel input:focus, #blsb-panel select:focus, #blsb-panel textarea:focus {
        outline:2px solid #c4b5fd; border-color:#a78bfa; background:#fff;
      }
      #blsb-panel .row { display:flex; gap:8px; margin-top:10px; }
      #blsb-panel button.primary { flex:1; padding:8px; border:0; border-radius:8px; font-weight:600; cursor:pointer; }
      #blsb-panel .go { background:#7c3aed; color:#fff; }
      #blsb-panel .go:hover { background:#6d28d9; }
      #blsb-panel .stop { background:#f3f4f6; color:#374151; border:1px solid #e5e7eb; }
      #blsb-panel .stop:hover { background:#e5e7eb; }
      #blsb-panel .ghost { background:#fff; color:#4b5563; border:1px solid #e5e7eb; font-size:12px; padding:6px 8px; border-radius:8px; cursor:pointer; }
      #blsb-panel .log {
        margin-top:8px; max-height:120px; overflow:auto; font-size:11px;
        background:#f9fafb; border:1px solid #f3f4f6; padding:8px; border-radius:8px; color:#4b5563;
      }
      #blsb-panel .domain-list {
        margin-top:8px; max-height:140px; overflow:auto; border:1px solid #f3f4f6; border-radius:8px; padding:6px;
        background:#fafafa; font-size:11px;
      }
      #blsb-panel .domain-list label { display:flex; gap:8px; align-items:flex-start; margin:4px 0; color:#374151; cursor:pointer; }
      #blsb-panel .domain-list .d { font-weight:600; color:#111827; }
      #blsb-panel .domain-list .meta { color:#6b7280; font-size:10px; }
      #blsb-panel .st-posted { color:#047857; font-weight:600; }
      #blsb-panel .st-failed { color:#b45309; font-weight:600; }
      #blsb-panel .section { font-size:10px; font-weight:700; color:#9ca3af; margin:10px 0 4px; text-transform:uppercase; letter-spacing:.04em; }
      #blsb-panel .tag { font-size:10px; padding:2px 8px; border-radius:999px; background:#f3f4f6; color:#6b7280; }
      #blsb-panel .tag.run { background:#d1fae5; color:#047857; }
      #blsb-panel .preview { margin-top:8px; min-height:80px; max-height:120px; overflow:auto; white-space:pre-wrap; font-size:11px; }
    </style>
    <div class="hd"><span>BackLinkSourceBot</span><span class="tag" data-st>就绪</span></div>
    <div class="tabs">
      <button type="button" class="on" data-tab="export">翻页导出</button>
      <button type="button" data-tab="post">帖子编排</button>
    </div>
    <div class="pane on" data-pane="export">
      <p style="margin:0 0 8px;font-size:11px;color:#6b7280;line-height:1.45">在 iframe 内点「导出当前页面」并翻页。</p>
      <label>导出格式</label><select data-fmt><option value="xls">Excel</option><option value="csv">CSV</option></select>
      <label>导出后等待 ms</label><input type="number" data-de value="5500" min="1000" step="500">
      <label>翻页后等待 ms</label><input type="number" data-dn value="6000" min="1000" step="500">
      <div class="row"><button type="button" class="primary go" data-go>开始</button><button type="button" class="primary stop" data-stop>停止</button></div>
      <div class="log" data-log></div>
    </div>
    <div class="pane" data-pane="post">
      <p style="margin:0 0 6px;font-size:11px;color:#6b7280;line-height:1.45">
        <strong>value</strong> 文件拼正文（key+url）；<strong>record</strong> 文件列出 TARGET_URL 与发帖状态。
      </p>
      <label>素材站（z_backlink_data 同步索引）</label>
      <select data-campaign-select></select>
      <div class="row" style="margin-top:6px">
        <button type="button" class="ghost" data-load-record>加载发帖记录</button>
        <label style="margin:0;display:flex;align-items:center;gap:4px;font-size:10px"><input type="checkbox" data-pending-only checked style="width:auto;margin:0">仅待处理</label>
      </div>
      <div class="domain-list" data-record-list><div class="meta">记录：TARGET_URL · 状态 · 内链数</div></div>
      <div class="section">Semrush 当前页（可选对照）</div>
      <button type="button" class="ghost" data-refresh-domains style="width:100%;margin-top:2px">刷新表格来源域名</button>
      <div class="domain-list" data-domain-list style="max-height:80px"><div class="meta">可选</div></div>
      <label>输出格式</label>
      <select data-post-fmt><option value="markdown">Markdown [锚](url)</option><option value="html">HTML &lt;a&gt;</option></select>
      <div class="row">
        <button type="button" class="primary go" data-compose-post>生成帖子</button>
        <button type="button" class="primary stop" data-copy-post>复制</button>
      </div>
      <div class="preview log" data-post-preview></div>
      <label>为选中域名保存 JSON（key=锚文本, url=链接）</label>
      <textarea data-snippet-json placeholder='{"intro":"导语","links":[{"key":"锚文本","url":"https://..."}]}'></textarea>
      <button type="button" class="ghost" data-save-snippet style="width:100%;margin-top:6px">保存到浏览器（覆盖同名域名）</button>
    </div>`;
  document.documentElement.appendChild(root);

  const logEl = root.querySelector("[data-log]");
  const stEl = root.querySelector("[data-st]");
  const log = (line) => {
    const d = document.createElement("div");
    d.textContent = "[" + new Date().toLocaleTimeString() + "] " + line;
    logEl.appendChild(d);
    logEl.scrollTop = logEl.scrollHeight;
  };

  let domainItems = [];
  let recordRows = [];
  let lastPost = "";

  function campaignName() {
    const el = root.querySelector("[data-campaign-select]");
    return (el?.value || "").trim().toLowerCase().replace(/^www\./, "");
  }

  async function loadCampaignOptions() {
    const sel = root.querySelector("[data-campaign-select]");
    const res = await sendBg({ type: "load-campaign-index" });
    const list = res?.index?.campaigns?.map((c) => c.campaign).filter(Boolean) || [];
    if (!list.length) list.push("copysymbols.io");
    const prev = campaignName();
    sel.innerHTML = list.map((d) => `<option value="${escapeAttr(d)}">${escapeHtml(d)}</option>`).join("");
    if (prev && list.includes(prev)) sel.value = prev;
    else if (list.includes("copysymbols.io")) sel.value = "copysymbols.io";
  }
  loadCampaignOptions().catch(() => {});

  function sendBg(msg) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(msg, (res) => {
        resolve(res ?? { ok: false, reason: chrome.runtime.lastError?.message });
      });
    });
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type !== "log") return;
    log(msg.line);
    if (msg.status === "run") { stEl.textContent = "运行中…"; stEl.classList.add("run"); }
    if (msg.status === "idle") { stEl.textContent = "就绪"; stEl.classList.remove("run"); }
  });

  root.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const t = btn.getAttribute("data-tab");
      root.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("on", b === btn));
      root.querySelectorAll("[data-pane]").forEach((p) => p.classList.toggle("on", p.getAttribute("data-pane") === t));
    });
  });

  function prefs() {
    return {
      format: root.querySelector("[data-fmt]").value,
      delayAfterExportMs: Number(root.querySelector("[data-de]").value) || 5500,
      delayAfterNextMs: Number(root.querySelector("[data-dn]").value) || 6000,
      maxPages: 500,
    };
  }

  root.querySelector("[data-go]").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "start-loop", prefs: prefs() });
    log("已请求后台开始（自动选 iframe）");
  });
  root.querySelector("[data-stop]").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "stop-loop" });
    log("正在停止…");
  });

  function selectedDomains() {
    const out = [];
    root.querySelectorAll("[data-domain-list] input[type=checkbox]:checked").forEach((cb) => {
      const domain = cb.getAttribute("data-domain");
      if (domain) out.push(domain);
    });
    return [...new Set(out)];
  }

  function renderDomainList(items) {
    const wrap = root.querySelector("[data-domain-list]");
    if (!items.length) {
      wrap.innerHTML = '<div class="meta">未解析到行（确认表格已加载且在含表格的 iframe 页）</div>';
      return;
    }
    wrap.innerHTML = items
      .map((it) => {
        const inner = it.innerLinks != null ? `内链数 ${it.innerLinks}` : (it.innerLinksLabel || "内链列");
        return (
          `<label><input type="checkbox" data-domain="${escapeAttr(it.domain)}" checked>` +
          `<span><span class="d">${escapeHtml(it.domain)}</span>` +
          `<span class="meta"> · ${escapeHtml(inner)} · ${escapeHtml(truncate(it.sourceUrl, 48))}</span></span></label>`
        );
      })
      .join("");
  }

  function hostFromUrl(href) {
    try {
      return new URL(href).hostname.replace(/^www\./i, "");
    } catch {
      return href;
    }
  }

  function isPendingRecord(row) {
    if (!row.targetUrl) return false;
    return row.postedStatus !== "posted";
  }

  function renderRecordList(rows) {
    const wrap = root.querySelector("[data-record-list]");
    const pendingOnly = root.querySelector("[data-pending-only]").checked;
    const list = pendingOnly ? rows.filter(isPendingRecord) : rows.filter((r) => r.targetUrl || r.detail);
    if (!rows.length) {
      wrap.innerHTML = '<div class="meta">无记录，请先生成 JSON 或检查素材站名称</div>';
      return;
    }
    if (!list.length) {
      wrap.innerHTML = '<div class="meta">无待处理 TARGET_URL（可取消「仅待处理」查看全部）</div>';
      return;
    }
    wrap.innerHTML = list
      .map((r) => {
        const label = r.targetUrl ? hostFromUrl(r.targetUrl) : `行 ${r.rowIndex}`;
        const stCls = r.postedStatus === "posted" ? "st-posted" : "st-failed";
        const inner = r.innerLinkCount ? `内链 ${r.innerLinkCount}` : "内链 -";
        const checked = isPendingRecord(r) ? "checked" : "";
        const id = r.masterUuid || String(r.rowIndex);
        return (
          `<label><input type="checkbox" data-record-id="${escapeAttr(id)}" data-target-url="${escapeAttr(r.targetUrl)}" ${checked}>` +
          `<span><span class="d">${escapeHtml(label)}</span>` +
          `<span class="meta"> · <span class="${stCls}">${escapeHtml(r.postedStatus || "?")}</span>` +
          ` · ${escapeHtml(inner)}` +
          (r.masterUuid ? ` · #${escapeHtml(r.masterUuid)}` : "") +
          `</span></span></label>`
        );
      })
      .join("");
  }

  root.querySelector("[data-load-record]").addEventListener("click", async () => {
    const campaign = campaignName();
    if (!campaign) return;
    const res = await sendBg({ type: "load-record", campaign });
    if (!res?.ok) {
      root.querySelector("[data-record-list]").innerHTML =
        `<div class="meta">${escapeHtml(res?.reason || "加载失败")}</div>`;
      recordRows = [];
      return;
    }
    recordRows = res.record?.rows || [];
    renderRecordList(recordRows);
  });

  root.querySelector("[data-pending-only]").addEventListener("change", () => {
    if (recordRows.length) renderRecordList(recordRows);
  });

  function selectedRecordTargets() {
    const out = [];
    root.querySelectorAll("[data-record-list] input[type=checkbox]:checked").forEach((cb) => {
      const url = cb.getAttribute("data-target-url");
      if (url) out.push(url);
    });
    return out;
  }

  root.querySelector("[data-refresh-domains]").addEventListener("click", async () => {
    const res = await sendBg({ type: "list-domains" });
    if (!res?.ok) {
      root.querySelector("[data-domain-list]").innerHTML =
        `<div class="meta">${escapeHtml(res?.reason || "刷新失败")}</div>`;
      return;
    }
    domainItems = res.items || [];
    renderDomainList(domainItems);
  });

  root.querySelector("[data-compose-post]").addEventListener("click", async () => {
    const campaign = campaignName();
    if (!campaign) {
      root.querySelector("[data-post-preview]").textContent = "请填写素材站域名";
      return;
    }
    const targets = selectedRecordTargets();
    const domains = selectedDomains();
    const fmt = root.querySelector("[data-post-fmt]").value;
    const res = await sendBg({ type: "load-snippet", domain: campaign });
    if (!res?.ok) {
      root.querySelector("[data-post-preview]").textContent = res?.reason || "素材加载失败";
      return;
    }
    const body = composeLocal(res.snippet, fmt, campaign);
    const blocks = [];
    if (targets.length) {
      for (const targetUrl of targets) {
        blocks.push(
          `### 发帖目标\n${targetUrl}\n\n### 正文（${campaign}）\n\n${body}`,
        );
      }
    } else if (domains.length) {
      for (const d of domains) {
        blocks.push(`### Semrush 来源 ${d}\n\n${body}`);
      }
    } else {
      blocks.push(body);
    }
    lastPost = blocks.join("\n\n---\n\n");
    root.querySelector("[data-post-preview]").textContent = lastPost;
  });

  root.querySelector("[data-copy-post]").addEventListener("click", () => {
    if (!lastPost) return;
    navigator.clipboard.writeText(lastPost).catch(() => {});
  });

  root.querySelector("[data-save-snippet]").addEventListener("click", () => {
    const campaign = campaignName();
    if (!campaign) {
      root.querySelector("[data-post-preview]").textContent = "请填写素材站域名";
      return;
    }
    let snippet;
    try {
      snippet = JSON.parse(root.querySelector("[data-snippet-json]").value || "{}");
    } catch {
      root.querySelector("[data-post-preview]").textContent = "JSON 格式无效";
      return;
    }
    chrome.runtime.sendMessage(
      { type: "save-snippet", domain: campaign, snippet },
      (res) => {
        root.querySelector("[data-post-preview]").textContent = res?.ok
          ? `已保存 snippets 到浏览器: ${campaign}`
          : `保存失败: ${res?.reason || "unknown"}`;
      },
    );
  });

  function composeLocal(snippet, format, domain) {
    const head = snippet.title ? `## ${snippet.title}\n\n` : `## ${domain}\n\n`;
    const parts = [];
    if (snippet.intro) parts.push(String(snippet.intro).trim());
    if (snippet.body) parts.push(String(snippet.body).trim());
    for (const link of snippet.links || []) {
      const url = String(link.url || "").trim();
      if (!url) continue;
      const key = String(link.key ?? "").trim() || url;
      if (format === "html") {
        parts.push(`<a href="${escapeAttr(url)}">${escapeHtml(key)}</a>`);
      } else {
        parts.push(`[${key}](${url})`);
      }
    }
    return head + parts.filter(Boolean).join("\n\n");
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function escapeAttr(s) {
    return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  }
  function truncate(s, n) {
    s = String(s || "");
    return s.length > n ? s.slice(0, n - 1) + "…" : s;
  }

  log("扩展面板就绪。翻页导出 · 帖子编排");
})();
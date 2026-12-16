/** @type {Map<number, Map<number, { score: number, href: string, t: number }>>} */
const frameRegistry = new Map();
/** @type {Map<number, { running: boolean, stop: boolean }>} */
const tabRuns = new Map();

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "loading") frameRegistry.delete(tabId);
  if (changeInfo.status === "complete") resumePersistedRun(tabId);
});

function runStorageKey(tabId) {
  return `blsbActiveRun_${tabId}`;
}

async function resumePersistedRun(tabId) {
  const current = tabRuns.get(tabId);
  if (current?.running) return;
  const key = runStorageKey(tabId);
  const saved = (await chrome.storage.local.get(key))[key];
  if (!saved?.prefs) return;
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab || !/\/analytics\/backlinks/i.test(tab.url || "")) return;
  startLoop(tabId, saved.prefs, saved.domainIndex || 0).catch((error) => {
    const run = tabRuns.get(tabId);
    if (run) run.running = false;
    chrome.storage.local.remove(key);
    broadcast(tabId, `恢复任务失败: ${error.message}`, { status: "idle" });
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "frame-report" && sender.tab?.id != null) {
    const tabId = sender.tab.id;
    const frameId = sender.frameId ?? 0;
    if (!frameRegistry.has(tabId)) frameRegistry.set(tabId, new Map());
    frameRegistry.get(tabId).set(frameId, {
      score: msg.score,
      href: msg.href,
      t: Date.now(),
    });
    return;
  }
  if (msg.type === "get-run-state") {
    const tabId = msg.tabId ?? sender.tab?.id;
    const run = tabId != null ? tabRuns.get(tabId) : null;
    sendResponse({
      running: !!run?.running,
      line: run?.lastLine || "",
      status: run?.running ? "run" : "idle",
    });
    return true;
  }
  if (msg.type === "start-loop") {
    const tabId = msg.tabId ?? sender.tab?.id;
    if (tabId == null) return;
    startLoop(tabId, msg.prefs).catch((e) => {
      const run = tabRuns.get(tabId);
      if (run) run.running = false;
      chrome.storage.local.remove(runStorageKey(tabId));
      broadcast(tabId, `错误: ${e.message}`, { status: "idle" });
    });
    sendResponse({ ok: true });
    return true;
  }
  if (msg.type === "stop-loop") {
    const tabId = msg.tabId ?? sender.tab?.id;
    const run = tabId != null ? tabRuns.get(tabId) : null;
    if (run) run.stop = true;
    if (tabId != null) chrome.storage.local.remove(runStorageKey(tabId));
    sendResponse({ ok: true });
    return;
  }
  if (msg.type === "clear-run-state") {
    const tabId = msg.tabId ?? sender.tab?.id;
    if (tabId != null) {
      const run = tabRuns.get(tabId);
      if (run) run.stop = true;
      frameRegistry.delete(tabId);
      tabRuns.delete(tabId);
      chrome.storage.local.remove(runStorageKey(tabId));
    }
    sendResponse({ ok: true });
    return;
  }
});

function broadcast(tabId, line, extra = {}) {
  const run = tabRuns.get(tabId);
  if (run) run.lastLine = line;
  chrome.tabs.sendMessage(tabId, { type: "log", line, ...extra }).catch(() => {});
}

function pickFrameId(tabId) {
  const frames = frameRegistry.get(tabId);
  if (!frames || frames.size === 0) return 0;
  let bestId = 0;
  let bestScore = -1;
  for (const [fid, data] of frames) {
    if (data.score > bestScore) {
      bestScore = data.score;
      bestId = fid;
    }
  }
  return bestId;
}

async function exec(tabId, frameId, func, args = []) {
  const results = await chrome.scripting.executeScript({
    target: frameId > 0 ? { tabId, frameIds: [frameId] } : { tabId, frameIds: [0] },
    func,
    args,
  });
  return results[0]?.result;
}


async function resolveExportFrame(tabId) {
  await sleep(800);
  const map = frameRegistry.get(tabId);
  const ids = map ? [...map.keys()] : [0];
  ids.sort((a, b) => (map.get(b)?.score ?? 0) - (map.get(a)?.score ?? 0));
  for (const fid of ids.length ? ids : [0]) {
    const hit = await exec(tabId, fid, () => {
      for (const el of document.querySelectorAll('[data-ui-name="Button.Text"], button')) {
        const t = (el.textContent || "").trim();
        if (/导出当前|export current/i.test(t)) return { ok: true };
      }
      return { ok: false };
    });
    if (hit?.ok) return fid;
  }
  return pickFrameId(tabId);
}

async function hasNoBacklinkData(tabId) {
  let sawEmptyState = false;
  for (let attempt = 0; attempt < 8; attempt++) {
    const map = frameRegistry.get(tabId);
    const ids = map ? [...map.keys()] : [0];
    for (const frameId of ids.length ? ids : [0]) {
      try {
        const result = await exec(tabId, frameId, () => {
          const rows = document.querySelectorAll('[data-ui-name="DataTable.Row"], table tbody tr');
          if (rows.length > 0) return "has-data";
          const text = String(document.body?.innerText || "").replace(/\s+/g, " ").trim();
          return /没有(?:找到|数据)|未找到(?:任何)?数据|未找到.*反向链接|尝试更改筛选器|暂无(?:数据|反向链接)|no\s+(?:backlinks|results|data)(?:\s+found)?|no\s+results\s+found|0\s+(?:backlinks|results)/i.test(text) ? "empty" : "unknown";
        });
        if (result === "has-data") return false;
        if (result === "empty") sawEmptyState = true;
      } catch {
        // A frame may disappear while the site finishes rebuilding the page.
      }
    }
    if (attempt < 7) await sleep(500);
  }
  return sawEmptyState;
}

async function startLoop(tabId, prefs, startDomainIndex = 0) {
  const existing = tabRuns.get(tabId);
  if (existing?.running) {
    broadcast(tabId, "已在运行中");
    return;
  }
  tabRuns.set(tabId, { running: true, stop: false, lastLine: "扩展后台启动" });
  const delayExport = prefs.delayAfterExportMs ?? 5500;
  const delayNext = prefs.delayAfterNextMs ?? 4500;
  const maxPages = Math.min(20, Math.max(1, Number(prefs.maxPagesPerDomain) || 20));
  const format = prefs.format ?? "xls";
  let domains = normalizeDomains(prefs.domains);
  if (domains.length === 0) {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    domains = normalizeDomains(domainFromBacklinkUrl(tab?.url || ""));
  }
  const runKey = runStorageKey(tabId);
  await chrome.storage.local.set({ [runKey]: { prefs, domainIndex: startDomainIndex } });

  broadcast(tabId, "扩展后台启动", { status: "run" });
  await sleep(500);

  const run = tabRuns.get(tabId);
  if (domains.length === 0) {
    broadcast(tabId, "未找到域名，请在面板中填写域名列表");
  }
  for (let domainIndex = startDomainIndex; domainIndex < domains.length; domainIndex++) {
    if (!run || run.stop) break;
    const domain = domains[domainIndex];
    await chrome.storage.local.set({ [runKey]: { prefs, domainIndex } });
    broadcast(tabId, `=== 域名 ${domainIndex + 1}/${domains.length}: ${domain} ===`);
    await navigateToDomain(tabId, domain);
    const completed = await exportDomainPages(tabId, run, {
      delayExport,
      delayNext,
      maxPages,
      format,
      domain,
    });
    if (completed === "stopped") break;
    if (completed === "error") broadcast(tabId, `跳过导出失败的域名: ${domain}`);
    if (domainIndex < domains.length - 1) {
      await chrome.storage.local.set({ [runKey]: { prefs, domainIndex: domainIndex + 1 } });
      broadcast(tabId, `准备切换到 ${domains[domainIndex + 1]}`);
      await sleep(1200);
    }
  }

  tabRuns.set(tabId, { running: false, stop: false });
  await chrome.storage.local.remove(runKey);
  broadcast(tabId, "已结束", { status: "idle" });
}

function normalizeDomains(value) {
  return [...new Set(String(value || "").split(/[\s,，、;；]+/).map((item) => {
    let domain = item.trim();
    if (!domain) return "";
    try {
      if (!/^https?:\/\//i.test(domain)) domain = `http://${domain}`;
      return new URL(domain).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      return "";
    }
  }).filter(Boolean))];
}

function domainFromBacklinkUrl(tabUrl) {
  try {
    const q = new URL(tabUrl).searchParams.get("q");
    return q ? new URL(/^https?:\/\//i.test(q) ? q : `http://${q}`).hostname : "";
  } catch {
    return "";
  }
}

function buildDomainUrl(tabUrl, domain) {
  const url = new URL(tabUrl);
  url.pathname = "/analytics/backlinks/backlinks/";
  url.searchParams.set("q", `http://${domain}/`);
  url.searchParams.set("searchType", "domain");
  url.searchParams.set("ba_mt", "active");
  return url.toString();
}

async function navigateToDomain(tabId, domain) {
  const tab = await chrome.tabs.get(tabId);
  const targetUrl = buildDomainUrl(tab.url, domain);
  if (tab.url !== targetUrl) {
    await chrome.tabs.update(tabId, { url: targetUrl });
  }
  broadcast(tabId, `已设置当前域名: ${domain} | 反向链接 | 活跃`);
  broadcast(tabId, `等待页面切换完成后开始: ${domain}`);
  await waitForBacklinksPage(tabId, targetUrl);
}

async function waitForBacklinksPage(tabId, targetUrl) {
  const expectedQuery = new URL(targetUrl).searchParams.get("q");
  for (let attempt = 0; attempt < 90; attempt++) {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    const run = tabRuns.get(tabId);
    if (!run || run.stop) return;
    let queryMatches = false;
    try {
      queryMatches = new URL(tab?.url || "").searchParams.get("q") === expectedQuery;
    } catch {
      queryMatches = false;
    }
    if (tab?.status === "complete" && /\/analytics\/backlinks/i.test(tab.url || "") && queryMatches) {
      await sleep(1200);
      return;
    }
    await sleep(500);
  }
  throw new Error("等待 Backlinks 页面加载超时");
}

async function exportDomainPages(tabId, run, options) {
  let exportedPages = 0;
  while (exportedPages < options.maxPages) {
    if (!run || run.stop) return "stopped";
    let frameId;
    let exp;
    const deadline = Date.now() + 15000;
    do {
      frameId = await resolveExportFrame(tabId);
      if (run.stop) return "stopped";
      exp = await exec(tabId, frameId, doExportPage, [options.format]);
      if (!exp?.missingButton) break;
      if (Date.now() < deadline) {
        broadcast(tabId, `${options.domain} 等待导出按钮加载`);
      }
    } while (Date.now() < deadline);
    if (!exp?.ok) {
      if (await hasNoBacklinkData(tabId)) {
        broadcast(tabId, `${options.domain} 没有反向链接数据（0 页），直接切换下一个域名`);
        return "done";
      }
      broadcast(tabId, `导出失败: ${exp?.reason || "unknown"}`);
      if (exp?.frameScores) exp.frameScores.forEach((s) => broadcast(tabId, `  · ${s}`));
      return "error";
    }
    exportedPages++;
    broadcast(tabId, `${options.domain} 已触发导出 ${exportedPages}/${options.maxPages} 页（${exp.method}）`);
    await sleep(options.delayExport);

    if (run.stop) return "stopped";
    if (exportedPages === options.maxPages) {
      broadcast(tabId, `已达到单域名上限 ${options.maxPages} 页`);
      return "done";
    }
    const previousRows = await exec(tabId, frameId, readRowSignature);
    const nav = await exec(tabId, frameId, doNextPage);
    if (!nav?.ok) {
      broadcast(tabId, `当前域名已无更多页面，准备切换 (${nav?.reason || "无下一页"})`);
      return "done";
    }
    if (nav.last) {
      broadcast(tabId, `${options.domain} 已到最后一页，共触发导出 ${exportedPages} 页`);
      return "done";
    }
    broadcast(tabId, `已请求翻页 (${nav.method})`);

    const waitMs = Math.max(options.delayNext, 4000);
    let readyForNextExport = false;
    for (let waitIndex = 0; waitIndex < 24; waitIndex++) {
      await sleep(Math.max(350, Math.floor(waitMs / 24)));
      if (run.stop) return "stopped";
      const rows = await exec(tabId, frameId, readRowSignature);
      if (previousRows && rows && previousRows !== rows) {
        readyForNextExport = true;
        broadcast(tabId, "已确认列表内容更新，继续导出");
        break;
      }
    }
    if (!readyForNextExport) {
      broadcast(tabId, "等待超时，未确认列表翻页，结束当前域名以避免重复导出");
      return "error";
    }
  }
  return "done";
}


function readRowSignature() {
  const rows = document.querySelectorAll('[data-ui-name="DataTable.Row"], table tbody tr, [role="row"], [data-testid="row"]');
  return Array.from(rows).slice(0, 10).map(row => {
    const links = Array.from(row.querySelectorAll("a[href]"), link => link.href);
    return links.length ? links.join(" ") : (row.textContent || "").trim();
  }).filter(Boolean).join("\n");
}

/** 在目标 frame 的 MAIN 世界执行：寻找并点击导出 */
function doExportPage(format) {
  try {
    window.scrollTo(0, 0);
    document.querySelectorAll('*').forEach((el) => {
      if (el.scrollTop > 0 && el.scrollHeight > el.clientHeight + 80) {
        const st = getComputedStyle(el);
        if (/(auto|scroll)/.test(st.overflowY + st.overflow)) el.scrollTop = 0;
      }
    });
  } catch { /* */ }
  const norm = (s) => (s || "").replace(/\s+/g, " ").trim();
  function visible(el) {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const st = getComputedStyle(el);
    return st.display !== "none" && st.visibility !== "hidden";
  }
  function clickOnce(el) {
    if (!el) return;
    if (typeof el.click === "function") {
      el.click();
      return;
    }
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  }

  const CURRENT_PAGE_ONLY = [
    "导出当前页面",
    "导出当前页",
    "Export current page",
    "Export this page",
  ];
  function isCurrentPageExport(text) {
    const t = norm(text);
    if (CURRENT_PAGE_ONLY.some((l) => t === l || t.startsWith(l))) return true;
    return /当前/.test(t) && /导出|export/i.test(t);
  }
  function isBulkExportOnly(text) {
    const t = norm(text);
    return t === "导出" || t === "Export" || t === "批量导出" || /^export$/i.test(t);
  }

  let trigger = null;
  for (const el of document.querySelectorAll('[data-ui-name="Button.Text"]')) {
    if (isCurrentPageExport(el.textContent)) {
      trigger = el.closest("button") || el;
      break;
    }
  }
  if (!trigger) {
    for (const btn of document.querySelectorAll("button, [role=\"button\"]")) {
      const t = norm(btn.textContent);
      if (isBulkExportOnly(t)) continue;
      if (isCurrentPageExport(t)) {
        trigger = btn;
        break;
      }
    }
  }
  if (!trigger) return { ok: false, missingButton: true, reason: "未找到「导出当前页面」（已忽略「导出」）" };

  clickOnce(trigger);

  const want = format === "csv" ? "csv" : "xls";
  // 3ue 上「导出当前页面」常为直接下载，无 Excel/CSV 二级菜单
  const menuDeadline = Date.now() + 2000;
  let menu = null;
  while (Date.now() < menuDeadline) {
    menu =
      document.querySelector(`[data-ui-name="DropdownMenu.Item"][value="${want}"]`) ||
      document.querySelector(`[data-test-export-type="${want}"]`);
    if (menu && visible(menu)) break;
    menu = null;
    for (const el of document.querySelectorAll('[role="menuitem"], [data-ui-name="DropdownMenu.Item"]')) {
      const tx = norm(el.textContent);
      if ((want === "xls" && /excel/i.test(tx)) || (want === "csv" && /csv/i.test(tx))) {
        menu = el;
        break;
      }
    }
    if (menu) break;
  }
  if (menu) {
    clickOnce(menu);
    return { ok: true, method: want === "xls" ? "Excel" : "CSV" };
  }
  return { ok: true, method: "直接下载（无格式菜单）", directDownload: true };
}

function doNextPage() {
  const norm = (s) => (s || "").replace(/\s+/g, " ").trim();
  function clickOnce(el) {
    if (!el) return;
    el.scrollIntoView?.({ block: "center" });
    if (typeof el.click === "function") {
      el.click();
      return;
    }
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  }
  function disabled(el) {
    if (!el) return true;
    if (el.disabled || el.getAttribute("aria-disabled") === "true") return true;
    return String(el.className).toLowerCase().includes("disabled");
  }

  const next =
    document.querySelector('button[data-ui-name="Pagination.NextPage"], [data-ui-name="Pagination.NextPage"] button') ||
    document.querySelector('[data-ui-name="Pagination.NextPage"]') ||
    Array.from(document.querySelectorAll("nav button")).find(btn =>
      /^(next|下一页)$/i.test(norm(btn.getAttribute("aria-label") || btn.textContent))
    );
  const input =
    document.querySelector('[data-ui-name="Pagination.PageInput.Value"] input') ||
    document.querySelector('[data-ui-name="Pagination.PageInput"] input');
  const pagination = (input || next)?.closest('[data-ui-name="Pagination"], nav, [role="navigation"]');
  const totalText = pagination?.textContent?.match(/(?:共\s*(\d+)\s*页|(?:\bof\s+|\/\s*)(\d+)\b)/i);
  const total = Number(input?.max || input?.getAttribute("aria-valuemax") || totalText?.[1] || totalText?.[2]);
  if (total > 0 && Number(input?.value) >= total) return { ok: true, last: true };
  if (next) {
    if (disabled(next) || next.closest('[aria-disabled="true"]')) return { ok: true, last: true };
    clickOnce(next);
    return { ok: true, method: "下一页按钮" };
  }

  if (input && !disabled(input)) {
    const cur = parseInt(String(input.value).replace(/\D/g, ""), 10) || 1;
    input.focus();
    input.value = String(cur + 1);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, bubbles: true }));
    input.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", code: "Enter", keyCode: 13, bubbles: true }));
    return { ok: true, method: "页码+Enter", last: false };
  }

  return { ok: false, reason: "无页码框且无 Pagination.NextPage" };
}

function waitPageChanged(prevSig, timeoutMs) {
  const norm = (s) => (s || "").replace(/\s+/g, " ").trim();
  const read = () => {
    const row =
      document.querySelector('[data-ui-name="DataTable.Row"]') ||
      document.querySelector("table tbody tr");
    if (!row) return "";
    const a = row.querySelector('a[href^="http"]');
    return a ? a.href : norm(row.textContent).slice(0, 100);
  };
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const sig = read();
    if (sig && sig !== prevSig) return { changed: true };
  }
  return { changed: false };
}

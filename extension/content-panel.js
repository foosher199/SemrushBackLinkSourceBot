(function () {
  if (!/\/analytics\/backlinks/i.test(location.pathname + location.search)) return;
  if (document.getElementById("blsb-panel")) return;

  const root = document.createElement("div");
  root.id = "blsb-panel";
  root.innerHTML = `
    <style>
      #blsb-panel {
        position:fixed; right:16px; bottom:16px; z-index:2147483647; width:300px;
        font:13px/1.45 system-ui,sans-serif; color:#1f2937;
        background:#ffffff; border:1px solid #e5e7eb; border-radius:12px;
        box-shadow:0 4px 24px rgba(15,23,42,.08), 0 1px 3px rgba(15,23,42,.06);
      }
      #blsb-panel .hd {
        padding:10px 12px; font-weight:600; color:#111827;
        border-bottom:1px solid #f3f4f6; display:flex; justify-content:space-between; align-items:center;
      }
      #blsb-panel .bd { padding:10px 12px; }
      #blsb-panel label { font-size:11px; color:#6b7280; display:block; margin-top:6px; }
      #blsb-panel input, #blsb-panel select, #blsb-panel textarea {
        width:100%; margin-top:4px; padding:7px 8px;
        background:#f9fafb; border:1px solid #d1d5db; color:#111827; border-radius:8px;
      }
      #blsb-panel textarea { min-height:58px; resize:vertical; box-sizing:border-box; font:12px/1.4 system-ui,sans-serif; }
      #blsb-panel input:focus, #blsb-panel select:focus, #blsb-panel textarea:focus { outline:2px solid #c4b5fd; border-color:#a78bfa; background:#fff; }
      #blsb-panel .row { display:flex; gap:8px; margin-top:10px; }
      #blsb-panel button { flex:1; padding:8px; border:0; border-radius:8px; font-weight:600; cursor:pointer; }
      #blsb-panel .go { background:#7c3aed; color:#fff; }
      #blsb-panel .go:hover { background:#6d28d9; }
      #blsb-panel .stop { background:#f3f4f6; color:#374151; border:1px solid #e5e7eb; }
      #blsb-panel .stop:hover { background:#e5e7eb; }
      #blsb-panel .log {
        margin-top:8px; max-height:160px; overflow:auto; font-size:11px;
        background:#f9fafb; border:1px solid #f3f4f6; padding:8px; border-radius:8px; color:#4b5563;
      }
      #blsb-panel .tag { font-size:10px; padding:2px 8px; border-radius:999px; background:#f3f4f6; color:#6b7280; }
      #blsb-panel .tag.run { background:#d1fae5; color:#047857; }
    </style>
    <div class="hd"><span>BackLinkSourceBot 扩展</span><span class="tag" data-st>就绪</span></div>
    <div class="bd">
      <p style="margin:0 0 8px;font-size:11px;color:#6b7280;line-height:1.45">自动设置域名、反向链接和活跃类型，每个域名最多导出指定页数。</p>
      <label>域名列表（空格、逗号或换行分隔）</label><textarea data-domains placeholder="example.com\nexample.org"></textarea>
      <button type="button" class="stop" data-current style="width:100%;margin-top:6px;padding:6px">读取当前页面域名</button>
      <label>每个域名最多下载页数（上限 20）</label><input type="number" data-max value="20" min="1" max="20" step="1">
      <label>导出格式</label><select data-fmt><option value="xls">Excel</option><option value="csv">CSV</option></select>
      <label>导出后等待 ms</label><input type="number" data-de value="5500" min="1000" step="500">
      <label>翻页后等待 ms</label><input type="number" data-dn value="6000" min="1000" step="500">
      <div class="row"><button type="button" class="go" data-go>开始</button><button type="button" class="stop" data-stop>停止</button></div>
      <button type="button" class="stop" data-clear style="width:100%;margin-top:8px;padding:6px">清理任务状态</button>
      <div class="log" data-log></div>
    </div>`;
  document.documentElement.appendChild(root);

  const logEl = root.querySelector("[data-log]");
  const stEl = root.querySelector("[data-st]");
  const domainsEl = root.querySelector("[data-domains]");
  const maxEl = root.querySelector("[data-max]");
  const log = (line) => {
    const d = document.createElement("div");
    d.textContent = "[" + new Date().toLocaleTimeString() + "] " + line;
    logEl.appendChild(d);
    logEl.scrollTop = logEl.scrollHeight;
  };

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type !== "log") return;
    log(msg.line);
    if (msg.status === "run") { stEl.textContent = "运行中…"; stEl.classList.add("run"); }
    if (msg.status === "idle") { stEl.textContent = "就绪"; stEl.classList.remove("run"); }
  });

  chrome.runtime.sendMessage({ type: "get-run-state" }, (state) => {
    if (chrome.runtime.lastError || !state) return;
    if (state.running) {
      stEl.textContent = "运行中…";
      stEl.classList.add("run");
      if (state.line) log(`后台任务仍在运行：${state.line}`);
    }
  });

  function prefs() {
    return {
      domains: domainsEl.value,
      maxPagesPerDomain: Number(maxEl.value) || 20,
      format: root.querySelector("[data-fmt]").value,
      delayAfterExportMs: Number(root.querySelector("[data-de]").value) || 5500,
      delayAfterNextMs: Number(root.querySelector("[data-dn]").value) || 6000,
      maxPages: 500,
    };
  }

  function currentDomain() {
    try {
      const q = new URL(location.href).searchParams.get("q");
      return q ? new URL(/^https?:\/\//i.test(q) ? q : `http://${q}`).hostname.replace(/^www\./i, "") : "";
    } catch {
      return "";
    }
  }

  chrome.storage.local.get(["blsbDomains", "blsbMaxPages"], (saved) => {
    if (!domainsEl.value.trim() && document.activeElement !== domainsEl) {
      domainsEl.value = saved.blsbDomains || currentDomain();
    }
    if (saved.blsbMaxPages && document.activeElement !== maxEl) maxEl.value = saved.blsbMaxPages;
  });
  const savePrefs = () => chrome.storage.local.set({ blsbDomains: domainsEl.value, blsbMaxPages: Number(maxEl.value) || 20 });
  domainsEl.addEventListener("change", savePrefs);
  maxEl.addEventListener("change", savePrefs);
  root.querySelector("[data-current]").addEventListener("click", () => {
    const domain = currentDomain();
    if (!domain) {
      log("当前页面 URL 中没有找到 q 域名");
      return;
    }
    const domains = domainsEl.value.split(/[\s,，、;；]+/).filter(Boolean);
    if (!domains.some((item) => item.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "").toLowerCase() === domain)) {
      domains.unshift(domain);
    }
    domainsEl.value = domains.join("\n");
    savePrefs();
    log(`已加入当前域名: ${domain}`);
  });

  root.querySelector("[data-go]").addEventListener("click", () => {
    savePrefs();
    chrome.runtime.sendMessage({ type: "start-loop", prefs: prefs() });
    log("已请求后台开始（自动选 iframe）");
  });
  root.querySelector("[data-stop]").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "stop-loop" });
    log("正在停止…");
  });
  root.querySelector("[data-clear]").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "clear-run-state" });
    logEl.textContent = "";
    stEl.textContent = "就绪";
    stEl.classList.remove("run");
    log("任务状态已清理，域名列表已保留");
  });

  log("扩展面板就绪。请关闭油猴版避免冲突。");
})();

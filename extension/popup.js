const domainsEl = document.getElementById("domains");
const maxPagesEl = document.getElementById("maxPages");

function domainFromUrl(url) {
  try {
    const q = new URL(url).searchParams.get("q");
    return q ? new URL(/^https?:\/\//i.test(q) ? q : `http://${q}`).hostname.replace(/^www\./i, "") : "";
  } catch {
    return "";
  }
}

chrome.storage.local.get(["blsbDomains", "blsbMaxPages"], async (saved) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!domainsEl.value.trim() && document.activeElement !== domainsEl) {
    domainsEl.value = saved.blsbDomains || domainFromUrl(tab?.url || "");
  }
  if (saved.blsbMaxPages && document.activeElement !== maxPagesEl) maxPagesEl.value = saved.blsbMaxPages;
});

document.getElementById("go").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  const maxPagesPerDomain = Number(maxPagesEl.value) || 20;
  await chrome.storage.local.set({ blsbDomains: domainsEl.value, blsbMaxPages: maxPagesPerDomain });
  chrome.runtime.sendMessage({ type: "start-loop", tabId: tab.id, prefs: { domains: domainsEl.value, maxPagesPerDomain, format: "xls", delayAfterExportMs: 5500, delayAfterNextMs: 6000 } });
});
document.getElementById("stop").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) chrome.runtime.sendMessage({ type: "stop-loop", tabId: tab.id });
});
document.getElementById("clear").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) chrome.runtime.sendMessage({ type: "clear-run-state", tabId: tab.id });
});

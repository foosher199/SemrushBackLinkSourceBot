#!/usr/bin/env node
/**
 * 批量同步 z_backlink_data 目录下所有 *-inner-links-value.xlsx / *-inner-links-record.xlsx
 * 到 extension/snippets/ 与 extension/snippets/records/，并写 index.json
 *
 * 用法:
 *   node scripts/sync-z-backlink-data.mjs [目录路径]
 *   Z_BACKLINK_DATA=/path/to/z_backlink_data node scripts/sync-z-backlink-data.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

function resolveDataDir(argvPath) {
  const p = argvPath || process.env.Z_BACKLINK_DATA;
  if (p) return path.resolve(p);
  const candidates = [
    path.join(ROOT, "z_backlink_data"),
    path.join(ROOT, "data", "z_backlink_data"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop();
    for (const name of fs.readdirSync(cur)) {
      const full = path.join(cur, name);
      const st = fs.statSync(full);
      if (st.isDirectory()) stack.push(full);
      else if (/\.xlsx$/i.test(name)) out.push(full);
    }
  }
  return out;
}

function runNode(script, file) {
  const res = spawnSync(process.execPath, [script, file], { encoding: "utf8" });
  if (res.status !== 0) {
    throw new Error(`${path.basename(script)} failed for ${file}:\n${res.stderr || res.stdout}`);
  }
  return res.stdout.trim();
}

const dataDir = resolveDataDir(process.argv[2]);
if (!fs.existsSync(dataDir)) {
  console.error(`目录不存在: ${dataDir}`);
  console.error("请创建 z_backlink_data 或设置 Z_BACKLINK_DATA，并放入 *-inner-links-*.xlsx");
  process.exit(1);
}

const valueScript = path.join(__dirname, "xlsx-to-snippet.mjs");
const recordScript = path.join(__dirname, "xlsx-record-to-json.mjs");
const files = walkFiles(dataDir);
const valueFiles = files.filter((f) => /-inner-links-value\.xlsx$/i.test(path.basename(f)));
const recordFiles = files.filter((f) => /-inner-links-record\.xlsx$/i.test(path.basename(f)));

const campaigns = new Map();

for (const f of valueFiles) {
  const base = path.basename(f).replace(/-inner-links-value\.xlsx$/i, "").toLowerCase().replace(/^www\./, "");
  runNode(valueScript, f);
  if (!campaigns.has(base)) campaigns.set(base, { campaign: base, valueXlsx: null, recordXlsx: null, snippetJson: null, recordJson: null });
  const c = campaigns.get(base);
  c.valueXlsx = path.relative(ROOT, f);
  c.snippetJson = `extension/snippets/${base}.json`;
}

for (const f of recordFiles) {
  const base = path.basename(f).replace(/-inner-links-record\.xlsx$/i, "").toLowerCase().replace(/^www\./, "");
  runNode(recordScript, f);
  if (!campaigns.has(base)) campaigns.set(base, { campaign: base, valueXlsx: null, recordXlsx: null, snippetJson: null, recordJson: null });
  const c = campaigns.get(base);
  c.recordXlsx = path.relative(ROOT, f);
  c.recordJson = `extension/snippets/records/${base}-record.json`;
}

const index = {
  syncedAt: new Date().toISOString(),
  dataDir: path.relative(ROOT, dataDir),
  campaigns: [...campaigns.values()].sort((a, b) => a.campaign.localeCompare(b.campaign)),
};

const indexPath = path.join(ROOT, "extension/snippets/index.json");
fs.writeFileSync(indexPath, `${JSON.stringify(index, null, 2)}\n`);

console.log(`Synced from ${dataDir}`);
console.log(`  value: ${valueFiles.length}, record: ${recordFiles.length}`);
console.log(`  campaigns: ${index.campaigns.length}`);
console.log(`  index: ${path.relative(ROOT, indexPath)}`);
for (const c of index.campaigns) {
  const flags = [
    c.snippetJson ? "value" : "—value",
    c.recordJson ? "record" : "—record",
  ].join(" ");
  console.log(`    · ${c.campaign} [${flags}]`);
}
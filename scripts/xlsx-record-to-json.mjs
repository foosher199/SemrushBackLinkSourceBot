#!/usr/bin/env node
/**
 * 将「<域名>-inner-links-record.xlsx」转为 extension/snippets/records/<域名>-record.json
 *
 * 列：MASTER_UUID | TARGET_URL | POSTED_STATUS | PROCESSED_AT | INNER_LINK_COUNT | DETAIL
 *
 * 用法: node scripts/xlsx-record-to-json.mjs path/to/copysymbols.io-inner-links-record.xlsx
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function campaignFromFilename(name) {
  const base = path.basename(name, path.extname(name));
  const m = base.match(/^(.+?)-inner-links-record$/i);
  if (m) return m[1].toLowerCase().replace(/^www\./, "");
  return base.toLowerCase().replace(/^www\./, "");
}

function parseRecordXlsx(filePath) {
  const py = `
import json, sys, zipfile, xml.etree.ElementTree as ET, re
path = sys.argv[1]
ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}

def col_idx(ref):
    m = re.match(r"([A-Z]+)", ref)
    if not m: return 0
    s = m.group(1)
    n = 0
    for ch in s:
        n = n * 26 + (ord(ch) - 64)
    return n - 1

with zipfile.ZipFile(path) as z:
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        root = ET.fromstring(z.read("xl/sharedStrings.xml"))
        for si in root.findall(".//m:si", ns):
            shared.append("".join(t.text or "" for t in si.findall(".//m:t", ns)))
    sheet = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
    rows_out = []
    for row in sheet.findall(".//m:sheetData/m:row", ns):
        vals = {}
        for c in row.findall("m:c", ns):
            ref = c.get("r", "")
            ci = col_idx(ref)
            is_ = c.find("m:is", ns)
            v = c.find("m:v", ns)
            if is_ is not None:
                t = is_.find(".//m:t", ns)
                val = t.text if t is not None else ""
            elif v is None:
                val = ""
            elif c.get("t") == "s":
                val = shared[int(v.text)]
            else:
                val = v.text
            vals[ci] = val
        if not vals:
            continue
        max_i = max(vals.keys())
        ordered = [str(vals.get(j, "") or "") for j in range(max_i + 1)]
        rows_out.append(ordered)
print(json.dumps(rows_out))
`;
  const res = spawnSync("python3", ["-c", py, filePath], { encoding: "utf8" });
  if (res.status !== 0) throw new Error(res.stderr || "record xlsx parse failed");
  const rows = JSON.parse(res.stdout.trim());
  if (!rows.length) return [];
  const header = rows[0].map((h) => String(h).trim().toUpperCase());
  const idx = (name) => header.indexOf(name);
  const cols = {
    uuid: idx("MASTER_UUID"),
    url: idx("TARGET_URL"),
    status: idx("POSTED_STATUS"),
    at: idx("PROCESSED_AT"),
    inner: idx("INNER_LINK_COUNT"),
    detail: idx("DETAIL"),
  };
  for (const k of Object.keys(cols)) {
    if (cols[k] < 0) throw new Error(`缺少列: ${k}`);
  }
  return rows.slice(1).map((r, i) => ({
    rowIndex: i + 2,
    masterUuid: String(r[cols.uuid] ?? "").trim(),
    targetUrl: String(r[cols.url] ?? "").trim(),
    postedStatus: String(r[cols.status] ?? "").trim().toLowerCase(),
    processedAt: String(r[cols.at] ?? "").trim(),
    innerLinkCount: parseInt(String(r[cols.inner] ?? "0").replace(/\\D/g, ""), 10) || 0,
    detail: String(r[cols.detail] ?? "").trim(),
  }));
}

const input = process.argv[2];
if (!input) {
  console.error("用法: node scripts/xlsx-record-to-json.mjs <域名-inner-links-record.xlsx>");
  process.exit(1);
}

const abs = path.resolve(input);
const campaign = campaignFromFilename(abs);
const rows = parseRecordXlsx(abs);
const payload = {
  campaign,
  updatedFrom: path.basename(abs),
  rows,
};
const outDir = path.join(__dirname, "../extension/snippets/records");
const outPath = path.join(outDir, `${campaign}-record.json`);
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`);
const withUrl = rows.filter((r) => r.targetUrl);
console.log(`Wrote ${outPath} (${rows.length} rows, ${withUrl.length} with TARGET_URL)`);
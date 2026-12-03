#!/usr/bin/env node
/**
 * 将「<域名>-inner-links-value.xlsx」转为 extension/snippets/<域名>.json
 * 第一行表头：key | url
 *
 * 用法: node scripts/xlsx-to-snippet.mjs ./copysymbols.io-inner-links-value.xlsx
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function domainFromFilename(name) {
  const base = path.basename(name, path.extname(name));
  const m = base.match(/^(.+?)-inner-links-value$/i);
  if (m) return m[1].toLowerCase().replace(/^www\./, "");
  return base.toLowerCase().replace(/^www\./, "");
}

function parseXlsx(filePath) {
  const py = `
import json, sys, zipfile, xml.etree.ElementTree as ET
path = sys.argv[1]
ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
with zipfile.ZipFile(path) as z:
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        root = ET.fromstring(z.read("xl/sharedStrings.xml"))
        for si in root.findall(".//m:si", ns):
            shared.append("".join(t.text or "" for t in si.findall(".//m:t", ns)))
    sheet = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
    rows = []
    for row in sheet.findall(".//m:sheetData/m:row", ns):
        vals = []
        for c in row.findall("m:c", ns):
            v = c.find("m:v", ns)
            if v is None:
                vals.append("")
            elif c.get("t") == "s":
                vals.append(shared[int(v.text)])
            else:
                vals.append(v.text)
        rows.append(vals)
print(json.dumps(rows))
`;
  const res = spawnSync("python3", ["-c", py, filePath], { encoding: "utf8" });
  if (res.status !== 0) throw new Error(res.stderr || "xlsx parse failed");
  const rows = JSON.parse(res.stdout.trim());
  const header = rows[0].map((h) => String(h).trim().toLowerCase());
  const ki = header.indexOf("key");
  const ui = header.indexOf("url");
  if (ki < 0 || ui < 0) throw new Error("需要首行列名 key, url");
  return rows
    .slice(1)
    .map((r) => ({
      key: String(r[ki] ?? "").trim(),
      url: String(r[ui] ?? "").trim(),
    }))
    .filter((x) => x.url);
}

const input = process.argv[2];
if (!input) {
  console.error("用法: node scripts/xlsx-to-snippet.mjs <域名-inner-links-value.xlsx>");
  process.exit(1);
}

const abs = path.resolve(input);
const links = parseXlsx(abs);
const domain = domainFromFilename(abs);
const outPath = path.join(__dirname, "../extension/snippets", `${domain}.json`);
const snippet = { domain, links };
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify(snippet, null, 2)}\n`);
console.log(`Wrote ${outPath} (${links.length} links)`);
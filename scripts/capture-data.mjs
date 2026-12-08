// Takes a snapshot of the public data the Provenix home page shows, from a running copy of the
// real site, into .capture/ (data and images).
// Run once with the real site up:  node scripts/capture-data.mjs http://localhost:3000
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const SITE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
// Raw snapshot; scripts/curate-data.mjs builds the trimmed data/ and public/media/ from it.
const DATA = path.join(ROOT, ".capture", "data");
const MEDIA = path.join(ROOT, ".capture", "media");
fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(MEDIA, { recursive: true });

async function get(p) {
  const res = await fetch(SITE + p);
  if (!res.ok) throw new Error(`${p}: ${res.status}`);
  return res.json();
}

async function allPages(p) {
  const items = [];
  for (let page = 1; ; page++) {
    const sep = p.includes("?") ? "&" : "?";
    const body = await get(`${p}${sep}page=${page}&size=100`);
    items.push(...body.items);
    if (items.length >= body.total || body.items.length === 0) return items;
  }
}

const categories = await get("/api/v1/categories/public");
const properties = await allPages("/api/v1/properties/public");
const auctions = await allPages("/api/v1/auctions/public");
let currencies = null;
try {
  currencies = await get("/api/v1/public/currencies");
} catch {
  // The page falls back to US dollars.
}

// Every image the data points at (MinIO uploads): saved here, the data rewritten to point at it.
const isImage = (v) => typeof v === "string" && /^(\/minio\/|https?:\/\/[^/]*:9000\/)/.test(v);
const urls = new Set();
const collect = (v) => {
  if (isImage(v)) urls.add(v);
  else if (Array.isArray(v)) v.forEach(collect);
  else if (v && typeof v === "object") Object.values(v).forEach(collect);
};
collect([categories, properties, auctions]);

const local = new Map();
let saved = 0;
for (const url of urls) {
  const src = url.replace(/^https?:\/\/[^/]*:9000\//, "/minio/");
  const ext = (path.extname(src.split("?")[0]) || ".jpg").toLowerCase();
  const name = createHash("sha1").update(src).digest("hex").slice(0, 16) + ext;
  const file = path.join(MEDIA, name);
  if (!fs.existsSync(file)) {
    const res = await fetch(SITE + src);
    if (!res.ok) {
      console.warn("image missing", src, res.status);
      continue;
    }
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    saved++;
  }
  local.set(url, `/media/${name}`);
}
const rewrite = (v) =>
  isImage(v)
    ? (local.get(v) ?? null)
    : Array.isArray(v)
      ? v.map(rewrite)
      : v && typeof v === "object"
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, rewrite(x)]))
        : v;

const write = (name, value) => fs.writeFileSync(path.join(DATA, name), JSON.stringify(value, null, 2) + "\n");
write("categories.json", rewrite(categories));
write("properties.json", rewrite(properties));
write("auctions.json", rewrite(auctions));
write("currencies.json", currencies);
// Auction times are moved forward by (now - captured_at) when the page is shown, so live lots stay
// live and countdowns keep running.
write("meta.json", { captured_at: new Date().toISOString(), source: "Provenix home page" });

console.log(
  `categories ${categories.length}, properties ${properties.length}, auctions ${auctions.length}, images ${urls.size} (${saved} new)`,
);

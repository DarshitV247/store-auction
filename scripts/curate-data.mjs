// Builds the portfolio's sample data (data/*.json) and images (public/media/) from the raw snapshot
// in .capture/ (scripts/capture-data.mjs): the luxury departments only, people's names and ids
// taken out, and a few sample auctions on the best lots.
// Run:  node scripts/curate-data.mjs
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const RAW = path.join(ROOT, ".capture");
const DATA = path.join(ROOT, "data");
const MEDIA = path.join(ROOT, "public", "media");
const read = (name) => JSON.parse(fs.readFileSync(path.join(RAW, "data", name), "utf8"));

const PER_CATEGORY = 10;
const DEPARTMENTS = /jewel|card/i;

const categories = read("categories.json");
const raw = read("properties.json");
const captured = read("meta.json").captured_at;
const t0 = new Date(captured).getTime();
const at = (hours) => new Date(t0 + hours * 3_600_000).toISOString();

// The lots: up to PER_CATEGORY per category in the luxury departments, each with a real title.
const wanted = new Set(
  categories.filter((c) => DEPARTMENTS.test(c.name)).flatMap((c) => [c.id, ...c.children.map((ch) => ch.id)]),
);
const perCategory = new Map();
const lots = raw
  .filter((p) => wanted.has(p.category_id) && p.image_url && p.title.trim().split(/\s+/).length > 2)
  .filter((p) => {
    const n = perCategory.get(p.category_id) ?? 0;
    if (n >= PER_CATEGORY) return false;
    perCategory.set(p.category_id, n + 1);
    return true;
  })
  .map((p) => ({
    ...p,
    // No real people or account ids in a portfolio.
    seller_id: "00000000-0000-4000-8000-000000000001",
    seller_name: "Private Collector",
    tenant_id: null,
    buyer_id: null,
    payment_method: null,
    paid_amount: null,
    purchased_at: null,
    votes: [],
  }));

// Sample auctions on a few of the best lots: two live, three upcoming. Times are hours from the
// snapshot; the page moves them forward to "now" when it loads.
const byTitle = (re) => lots.find((p) => re.test(p.title));
const plan = [
  { lot: byTitle(/Riviera Necklace/i), status: "live", starts: -48, ends: 2, opening: 38000, current: 52500, bidders: 7 },
  { lot: byTitle(/Patek Philippe/i), status: "live", starts: -24, ends: 26, opening: 9000, current: 14200, bidders: 4 },
  { lot: byTitle(/Cartier Tank/i), status: "upcoming", starts: 20, ends: 92, opening: 11000 },
  { lot: byTitle(/Montana Sapphire/i), status: "upcoming", starts: 44, ends: 116, opening: 6500 },
  { lot: byTitle(/Tennis Bracelet/i), status: "upcoming", starts: 68, ends: 140, opening: 7200 },
].filter((a) => a.lot);

const auctions = plan.map((a, i) => {
  const id = `00000000-0000-4000-9000-00000000000${i + 1}`;
  a.lot.sale_mode = "auction";
  a.lot.auction_id = id;
  a.lot.auction_open = a.status === "live";
  const step = a.opening >= 20000 ? 500 : 100;
  const current = a.current ?? null;
  return {
    id,
    property_id: a.lot.id,
    title: a.lot.title,
    address: "",
    category_id: a.lot.category_id,
    category_name: a.lot.category_name,
    image_url: a.lot.image_url,
    status: a.status,
    starts_at: at(a.starts),
    ends_at: at(a.ends),
    ended_at: null,
    opening_bid: a.opening.toFixed(2),
    reserve_price: a.lot.reserve_price,
    current_bid: current === null ? null : current.toFixed(2),
    minimum_bid: (current === null ? a.opening : current + step).toFixed(2),
    increments: [step.toFixed(2)],
    room_access: "open",
    bid_format: "open",
    token_percent: "100.00",
    bidder_count: a.bidders ?? 0,
    winner_id: null,
    winner_name: null,
    discount_amount: "0.00",
    applied_offer_id: null,
    overtime_count: 0,
    paused_at: null,
    bidding_resumes_at: null,
    no_sale_reason: null,
  };
});

// Only the images the kept data uses.
const used = new Set();
const collect = (v) => {
  if (typeof v === "string" && v.startsWith("/media/")) used.add(v.slice("/media/".length));
  else if (Array.isArray(v)) v.forEach(collect);
  else if (v && typeof v === "object") Object.values(v).forEach(collect);
};
collect([categories, lots, auctions]);
fs.rmSync(MEDIA, { recursive: true, force: true });
fs.mkdirSync(MEDIA, { recursive: true });
fs.mkdirSync(DATA, { recursive: true });
let bytes = 0;
for (const name of used) {
  const from = path.join(RAW, "media", name);
  if (!fs.existsSync(from)) continue;
  fs.copyFileSync(from, path.join(MEDIA, name));
  bytes += fs.statSync(from).size;
}

const write = (name, value) => fs.writeFileSync(path.join(DATA, name), JSON.stringify(value, null, 2) + "\n");
write("categories.json", categories);
write("properties.json", lots);
write("auctions.json", auctions);
write("currencies.json", read("currencies.json"));
write("meta.json", { captured_at: captured, note: "Sample data from the Provenix home page; auction times are hours from captured_at." });

console.log(`lots ${lots.length}, auctions ${auctions.length}, images ${used.size} (${(bytes / 1e6).toFixed(1)} MB)`);

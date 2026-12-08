// The 繁 / 简 translations for the portfolio: every English text the real Provenix site has already
// had translated (Google Translate, saved in its machine_translations table), into
// data/translations.json. Run with the real site's local Supabase up:
//   npm run translations
// To cover more text, open the real site (localhost:3000) on those pages in 繁 and 简 first.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const CONTAINER = process.env.SUPABASE_DB_CONTAINER ?? "supabase_db_sales-marketing";

const sql =
  "select coalesce(json_agg(json_build_object('lang', lang, 'source', source, 'translated', translated)), '[]') " +
  "from machine_translations where lang in ('zh-HK', 'zh-CN')";
const rows = JSON.parse(
  execFileSync("docker", ["exec", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-At", "-c", sql], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  }),
);

// Left out: anything with an email or a long number, people's names from the real accounts, and
// countdowns (they change every second, so they are never looked up as they are).
const PEOPLE = /\b(aanal|gaurav|neeharika|samarth|mike williams)\b/i;
const keep = (s) => !/@|\d{6,}/.test(s) && !PEOPLE.test(s) && !/^LIVE · /.test(s);

const out = { "zh-HK": {}, "zh-CN": {} };
for (const r of rows) if (keep(r.source)) out[r.lang][r.source] = r.translated;

fs.writeFileSync(path.join(ROOT, "data", "translations.json"), JSON.stringify(out, null, 2) + "\n");
console.log(`zh-HK ${Object.keys(out["zh-HK"]).length}, zh-CN ${Object.keys(out["zh-CN"]).length}`);

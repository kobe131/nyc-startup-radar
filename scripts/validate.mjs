import { readFileSync } from "node:fs";

const SECTORS = ["AI Infrastructure", "AI Applications", "Developer Tools", "Fintech", "Insurtech", "Crypto/Web3", "Health & Bio", "Climate & Energy", "Commerce & Consumer", "Media & Creator", "PropTech & Construction", "Legal & Compliance", "HR & Future of Work", "Security", "Vertical SaaS", "Robotics & Hardware", "Other"];
const STAGES = ["Pre-seed", "Seed", "Series A", "Series B", "Series C", "Series D", "Undisclosed"];
const STATUSES = ["active", "retired"];
const file = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "data/startups.json";
const checkLinks = process.argv.includes("--check-links");
const errors = [];
const warnings = [];
const today = new Date().toISOString().slice(0, 10);

const isDate = (s, partial = false) => typeof s === "string" && (partial ? /^\d{4}-\d{2}(-\d{2})?$/ : /^\d{4}-\d{2}-\d{2}$/).test(s) && !Number.isNaN(Date.parse(s.length === 7 ? s + "-01" : s));
const isUrl = (s) => { try { return ["http:", "https:"].includes(new URL(s).protocol); } catch { return false; } };
const isNum = (n) => typeof n === "number" && Number.isFinite(n) && n >= 0;

let data;
try { data = JSON.parse(readFileSync(file, "utf8")); } catch (e) { console.error(`✗ ${file} is not valid JSON: ${e.message}`); process.exit(1); }

if (!isDate(data.last_updated)) errors.push("top-level last_updated must be YYYY-MM-DD");
else if (data.last_updated > today) errors.push(`last_updated ${data.last_updated} is in the future`);
if (!Array.isArray(data.companies) || !data.companies.length) errors.push("companies must be a non-empty array");

const ids = new Set(), homes = new Map();
for (const [i, c] of (data.companies ?? []).entries()) {
  const at = `companies[${i}] (${c?.id ?? c?.name ?? "?"})`;
  const err = (m) => errors.push(`${at}: ${m}`);
  if (typeof c !== "object" || !c) { err("not an object"); continue; }
  if (typeof c.id !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.id)) err("id must be kebab-case");
  else if (ids.has(c.id)) err("duplicate id"); else ids.add(c.id);
  if (typeof c.name !== "string" || !c.name.trim()) err("name is required");
  if (!isUrl(c.homepage)) err("homepage must be an http(s) URL");
  else {
    const host = new URL(c.homepage).hostname.replace(/^www\./, "");
    if (homes.has(host)) err(`homepage domain duplicates ${homes.get(host)}`); else homes.set(host, c.id);
  }
  if (typeof c.value_prop !== "string" || c.value_prop.length < 15) err("value_prop is required (one sentence)");
  else if (c.value_prop.length > 200) warnings.push(`${at}: value_prop is long (${c.value_prop.length} chars)`);
  if (!SECTORS.includes(c.sector)) err(`sector must be one of: ${SECTORS.join(", ")}`);
  if (c.neighborhood != null && typeof c.neighborhood !== "string") err("neighborhood must be string or null");
  if (c.founded != null && !(Number.isInteger(c.founded) && c.founded >= 1990 && c.founded <= Number(today.slice(0, 4)))) err("founded must be a year or null");
  if (!STATUSES.includes(c.status)) err(`status must be one of: ${STATUSES.join(", ")}`);
  if (!isDate(c.added)) err("added must be YYYY-MM-DD");
  if (!isDate(c.last_verified)) err("last_verified must be YYYY-MM-DD");
  else if (c.last_verified > today) err("last_verified is in the future");
  if (!Array.isArray(c.sources) || !c.sources.length || !c.sources.every(isUrl)) err("sources must be a non-empty array of URLs");

  const h = c.headcount;
  if (!h || typeof h !== "object") err("headcount object is required (use nulls when unknown)");
  else {
    const known = h.value != null || h.min != null;
    if (h.value != null && !isNum(h.value)) err("headcount.value must be a number or null");
    if (h.min != null && !isNum(h.min)) err("headcount.min must be a number or null");
    if (h.max != null && (!isNum(h.max) || (h.min != null && h.max < h.min))) err("headcount.max must be >= min");
    if (h.max != null && h.min == null) err("headcount.max requires min");
    if (typeof h.estimate !== "boolean") err("headcount.estimate must be boolean");
    if (known && !isUrl(h.source)) err("headcount.source URL is required when a headcount is given");
    if (known && !isDate(h.as_of)) err("headcount.as_of (YYYY-MM-DD) is required when a headcount is given");
  }
  const g = c.headcount_growth;
  if (g != null) {
    if (typeof g.pct !== "number" || typeof g.period !== "string") err("headcount_growth needs pct (number) and period");
    if (!isUrl(g.source) || !isDate(g.as_of)) err("headcount_growth needs source URL and as_of date");
  }
  const r = c.last_round;
  if (!r || typeof r !== "object") err("last_round is required");
  else {
    if (!STAGES.includes(r.stage)) err(`last_round.stage must be one of: ${STAGES.join(", ")}`);
    if (r.amount_usd != null && !isNum(r.amount_usd)) err("last_round.amount_usd must be a number or null");
    if (r.amount_usd != null && r.amount_usd < 10000) err("last_round.amount_usd looks like it is not in USD units");
    if (!isDate(r.date, true)) err("last_round.date must be YYYY-MM-DD or YYYY-MM");
    else if (r.date > today) err("last_round.date is in the future");
    if (!isUrl(r.source)) err("last_round.source URL is required");
  }
  if (c.total_raised_usd != null && !isNum(c.total_raised_usd)) err("total_raised_usd must be a number or null");
  if (c.total_raised_usd != null && r?.amount_usd != null && c.total_raised_usd < r.amount_usd) warnings.push(`${at}: total_raised_usd is smaller than last round`);
  if (c.last_verified && c.status === "active") {
    const age = (Date.parse(today) - Date.parse(c.last_verified)) / 864e5;
    if (age > 90) warnings.push(`${at}: last_verified is ${Math.round(age)} days old`);
  }
}

if (checkLinks && !errors.length) {
  const active = data.companies.filter((c) => c.status === "active");
  const results = await Promise.all(active.map(async (c) => {
    try {
      const res = await fetch(c.homepage, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(15000), headers: { "user-agent": "Mozilla/5.0 nyc-startup-radar link check" } });
      return res.status < 400 || [401, 403, 429].includes(res.status) ? null : `${c.id}: homepage returned HTTP ${res.status}`;
    } catch (e) { return `${c.id}: homepage unreachable (${e.cause?.code ?? e.name})`; }
  }));
  warnings.push(...results.filter(Boolean));
}

for (const w of warnings) console.warn(`⚠ ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`✗ ${e}`);
  console.error(`\n${errors.length} error(s) in ${file}`);
  process.exit(1);
}
const active = data.companies.filter((c) => c.status === "active").length;
console.log(`✓ ${file} valid: ${data.companies.length} companies (${active} active), last_updated ${data.last_updated}, ${warnings.length} warning(s)`);

import { readFileSync } from "node:fs";

const SECTORS = ["AI Infrastructure", "AI Applications", "Developer Tools", "Fintech", "Insurtech", "Crypto/Web3", "Health & Bio", "Climate & Energy", "Commerce & Consumer", "Media & Creator", "PropTech & Construction", "Legal & Compliance", "HR & Future of Work", "Security", "Vertical SaaS", "Robotics & Hardware", "Other"];
const STAGES = ["Pre-seed", "Seed", "Series A", "Series B", "Series C", "Series D", "Undisclosed"];
const STATUSES = ["active", "retired"];
const CITIES = ["NYC", "SF Bay Area"];
const FREEMAIL = /@(gmail|googlemail|yahoo|hotmail|outlook|live|icloud|me|aol|proton|protonmail|qq|naver|daum|hanmail)\./i;
const ROLE_MAILBOX = /^(founders?|hello|hi|press|media|info|contact|team|careers|jobs|hiring|recruiting|talent|support|sales|partnerships?|inquiries|general|business|brand[a-z]*|investors?|ir)@/i;
const CAREER_PLATFORMS = ["company", "ashby", "greenhouse", "lever", "wellfound", "yc", "workable", "rippling", "other", "none"];
const file = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "data/startups.json";
const checkLinks = process.argv.includes("--check-links");
const errors = [];
const warnings = [];
const today = new Date().toISOString().slice(0, 10);

const isDate = (s, partial = false) => typeof s === "string" && (partial ? /^\d{4}-\d{2}(-\d{2})?$/ : /^\d{4}-\d{2}-\d{2}$/).test(s) && !Number.isNaN(Date.parse(s.length === 7 ? s + "-01" : s));
const isUrl = (s) => { try { return ["http:", "https:"].includes(new URL(s).protocol); } catch { return false; } };
const isNum = (n) => typeof n === "number" && Number.isFinite(n) && n >= 0;

const pooled = async (tasks, limit = 8) => {
  const out = [];
  let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < tasks.length) { const i = next++; out[i] = await tasks[i](); }
  }));
  return out;
};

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
  if (!CITIES.includes(c.city)) err(`city must be one of: ${CITIES.join(", ")}`);
  if (c.city_detail != null && (typeof c.city_detail !== "string" || !c.city_detail.trim())) err("city_detail must be a non-empty string or null");
  if (c.city === "SF Bay Area" && c.city_detail == null) err("city_detail (the exact city, e.g. San Francisco or Palo Alto) is required for SF Bay Area companies");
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
  if (!Array.isArray(c.founders)) err("founders must be an array (empty when unknown)");
  else for (const [j, f] of c.founders.entries()) {
    const fe = (m) => err(`founders[${j}]: ${m}`);
    if (typeof f?.name !== "string" || !f.name.trim()) fe("name is required");
    if (typeof f?.title !== "string" || !f.title.trim()) fe("title is required");
    if (!isUrl(f?.source)) fe("source URL is required");
    if (f?.linkedin != null && !/^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\/[^\s/]+\/?(\?.*)?$/i.test(f.linkedin)) fe("linkedin must be a https://www.linkedin.com/in/<handle> URL or null");
    if (f?.x != null && !/^https:\/\/(www\.)?(x|twitter)\.com\/[A-Za-z0-9_]+\/?$/.test(f.x)) fe("x must be a https://x.com/<handle> URL or null");
    if (f?.website != null && !isUrl(f.website)) fe("website must be an http(s) URL or null");
  }
  const k = c.contact;
  if (k !== null && k !== undefined && typeof k === "object") {
    if (!["email", "linkedin", "x", "form", "page"].includes(k.type)) err("contact.type must be email|linkedin|x|form|page");
    if (k.type === "email") {
      if (typeof k.value !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k.value)) err("contact.value must be an email address when type is email");
      else if (FREEMAIL.test(k.value)) err(`contact.value ${k.value} is a personal mailbox; only company-published channels are allowed`);
      else if (!ROLE_MAILBOX.test(k.value)) warnings.push(`${at}: contact ${k.value} is not a recognised role mailbox; confirm the company published it`);
    } else if (!isUrl(k.url)) err("contact.url must be an http(s) URL");
    if (!isUrl(k.source)) err("contact.source URL is required");
    if (!isDate(k.as_of)) err("contact.as_of must be YYYY-MM-DD");
  } else if (k !== null) err("contact must be an object or null");
  const cr = c.careers;
  if (!cr || typeof cr !== "object") err("careers object is required (url null when none found)");
  else {
    if (cr.url != null && !isUrl(cr.url)) err("careers.url must be an http(s) URL or null");
    if (!CAREER_PLATFORMS.includes(cr.platform)) err(`careers.platform must be one of: ${CAREER_PLATFORMS.join(", ")}`);
    if (cr.open_roles != null && !(Number.isInteger(cr.open_roles) && cr.open_roles >= 0)) err("careers.open_roles must be a non-negative integer or null");
    if (cr.url == null && (cr.open_roles != null || cr.mba_friendly === true)) err("careers without a url cannot have open_roles or mba_friendly");
    if (cr.mba_friendly != null && typeof cr.mba_friendly !== "boolean") err("careers.mba_friendly must be boolean or null");
    if (cr.open_roles === 0 && cr.mba_friendly === true) err("careers.mba_friendly cannot be true with 0 open roles");
    if (!Array.isArray(cr.fit_roles)) err("careers.fit_roles must be an array");
    else {
      if (cr.mba_friendly === true && !cr.fit_roles.length) err("careers.mba_friendly true needs at least one fit_roles entry");
      if (cr.mba_friendly !== true && cr.fit_roles.length) err("careers.fit_roles must be empty unless mba_friendly is true");
      for (const r of cr.fit_roles) if (typeof r?.title !== "string" || !isUrl(r?.url)) err("careers.fit_roles entries need title and url");
    }
    if (!isDate(cr.as_of)) err("careers.as_of must be YYYY-MM-DD");
    else if (cr.as_of > today) err("careers.as_of is in the future");
    if (cr.url != null && !isUrl(cr.source)) err("careers.source URL is required when careers.url is set");
  }
  if (c.last_verified && c.status === "active") {
    const age = (Date.parse(today) - Date.parse(c.last_verified)) / 864e5;
    if (age > 90) warnings.push(`${at}: last_verified is ${Math.round(age)} days old`);
  }
}

if (checkLinks && !errors.length) {
  const active = data.companies.filter((c) => c.status === "active");
  const probe = (label, url) => async () => {
    try {
      const res = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(15000), headers: { "user-agent": "Mozilla/5.0 nyc-startup-radar link check" } });
      return res.status < 400 || [401, 403, 429, 999].includes(res.status) ? null : `${label}: returned HTTP ${res.status} (${url})`;
    } catch (e) { return `${label}: unreachable (${e.cause?.code ?? e.name}) ${url}`; }
  };
  const jobs = active.flatMap((c) => [
    probe(`${c.id} homepage`, c.homepage),
    ...(c.careers?.url ? [probe(`${c.id} careers`, c.careers.url)] : []),
    ...(c.founders ?? []).filter((f) => f.linkedin).map((f) => probe(`${c.id} linkedin ${f.name}`, f.linkedin)),
  ]);
  warnings.push(...(await pooled(jobs)).filter(Boolean));
}

for (const w of warnings) console.warn(`⚠ ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`✗ ${e}`);
  console.error(`\n${errors.length} error(s) in ${file}`);
  process.exit(1);
}
const active = data.companies.filter((c) => c.status === "active").length;
console.log(`✓ ${file} valid: ${data.companies.length} companies (${active} active), last_updated ${data.last_updated}, ${warnings.length} warning(s)`);

import { readFileSync } from "node:fs";

const STAGES = ["Pre-seed", "Seed", "Series A", "Series B", "Series C+", "Growth"];
const SECTORS = ["AI", "Enterprise/SaaS", "Fintech", "Consumer", "Health/Bio", "Deep Tech", "Semiconductors/Hardware", "Gaming/Media", "Climate/Mobility", "Crypto/Web3", "Commerce"];
const TYPES = ["VC", "CVC", "Growth/PE", "Accelerator"];
const file = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "data/korean_vcs.json";
const checkLinks = process.argv.includes("--check-links");
const errors = [];
const warnings = [];
const today = new Date().toISOString().slice(0, 10);

const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const isPartialDate = (s) => typeof s === "string" && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(s) && !Number.isNaN(Date.parse(s.length === 4 ? s + "-01-01" : s.length === 7 ? s + "-01" : s));
const isUrl = (s) => { try { return ["http:", "https:"].includes(new URL(s).protocol); } catch { return false; } };
const str = (s) => typeof s === "string" && s.trim().length > 0;
const FREEMAIL = /@(gmail|googlemail|yahoo|hotmail|outlook|live|icloud|me|aol|proton|protonmail|qq|naver|daum|hanmail)\./i;
const ROLE_MAILBOX = /^(info|contact|hello|hi|inquiry|inquiries|invest|investment|investments|ir|pr|press|media|team|office|global|us|usa|business|biz|bd|partnership|partnerships|general|startup|startups|pitch|deals|deal|apply|admin|support|ventures|venture|fund|funds|connect|mail|contactus|cs|sales)[-_.a-z0-9]*@/i;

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
if (!Array.isArray(data.firms) || !data.firms.length) errors.push("firms must be a non-empty array");

const ids = new Set(), hosts = new Map();
const sourced = (at, label, o, extra = []) => {
  if (!o || typeof o !== "object") { errors.push(`${at}: ${label} must be an object`); return false; }
  if (!isUrl(o.source)) errors.push(`${at}: ${label}.source URL is required`);
  if (!isPartialDate(o.as_of)) errors.push(`${at}: ${label}.as_of must be YYYY, YYYY-MM or YYYY-MM-DD`);
  else if (o.as_of > today) errors.push(`${at}: ${label}.as_of is in the future`);
  for (const k of extra) if (!str(o[k])) errors.push(`${at}: ${label}.${k} is required`);
  return true;
};

for (const [i, f] of (data.firms ?? []).entries()) {
  const at = `firms[${i}] (${f?.id ?? f?.name ?? "?"})`;
  const err = (m) => errors.push(`${at}: ${m}`);
  if (typeof f !== "object" || !f) { err("not an object"); continue; }
  if (typeof f.id !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.id)) err("id must be kebab-case");
  else if (ids.has(f.id)) err("duplicate id"); else ids.add(f.id);
  if (!str(f.name)) err("name is required");
  if (!str(f.name_ko)) err("name_ko (Korean name) is required");
  else if (!/[\uAC00-\uD7A3]/.test(f.name_ko)) warnings.push(`${at}: name_ko has no Hangul`);
  if (!TYPES.includes(f.type)) err(`type must be one of: ${TYPES.join(", ")}`);
  if (!isUrl(f.website)) err("website must be an http(s) URL");
  else {
    const host = new URL(f.website).hostname.replace(/^www\./, "");
    if (hosts.has(host)) err(`website domain duplicates ${hosts.get(host)}`); else hosts.set(host, f.id);
  }
  if (!isUrl(f.about_url)) err("about_url must be an http(s) URL");
  sourced(at, "hq", f.hq, ["city", "country"]);
  if (!Array.isArray(f.us_offices)) err("us_offices must be an array (empty when none)");
  else for (const [j, o] of f.us_offices.entries()) {
    sourced(at, `us_offices[${j}]`, o, ["city"]);
    if (o.evidence != null && !["firm", "reported"].includes(o.evidence)) err(`us_offices[${j}].evidence must be "firm" or "reported" when present`);
    if (o.evidence === "reported" && !str(o.evidence_note)) err(`us_offices[${j}] with evidence "reported" needs evidence_note`);
  }
  if (f.us_presence_note != null && !str(f.us_presence_note)) err("us_presence_note must be a string or null");
  if (!f.us_offices?.length && !str(f.us_presence_note)) err("firms without a US office need us_presence_note saying how they invest in the US");
  if (f.aum != null) {
    if (sourced(at, "aum", f.aum, ["usd_label"]) && f.aum.usd != null && !(typeof f.aum.usd === "number" && f.aum.usd > 0)) err("aum.usd must be a positive number or null");
  }
  for (const [key, allowed] of [["stages", STAGES], ["sectors", SECTORS]]) {
    if (!Array.isArray(f[key]) || !f[key].length) err(`${key} must be a non-empty array`);
    else for (const s of f[key]) if (!allowed.includes(s)) err(`${key}: "${s}" is not one of ${allowed.join(", ")}`);
  }
  if (!isUrl(f.focus_source)) err("focus_source URL is required");
  if (!Array.isArray(f.us_portfolio)) err("us_portfolio must be an array");
  else if (!f.us_portfolio.length) warnings.push(`${at}: no sourced US portfolio companies yet`);
  else {
    if (f.us_portfolio.length > 4) err("us_portfolio should list at most 4 companies");
    else if (f.us_portfolio.length < 2) warnings.push(`${at}: fewer than 2 US portfolio companies`);
    for (const [j, p] of f.us_portfolio.entries()) sourced(at, `us_portfolio[${j}]`, p, ["company"]);
  }
  if (!Array.isArray(f.people) || !f.people.length) err("people must list at least the leader");
  else {
    if (!f.people.some((p) => p.role === "leader")) warnings.push(`${at}: no person with role "leader"`);
    for (const [j, p] of f.people.entries()) {
      sourced(at, `people[${j}]`, p, ["name", "title"]);
      if (!["leader", "us_lead"].includes(p?.role)) err(`people[${j}].role must be leader or us_lead`);
      if (p?.linkedin != null && !/^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\/[^\s/?#]+(\/[^\s]*)?(\?.*)?$/i.test(p.linkedin)) err(`people[${j}].linkedin must be a https://www.linkedin.com/in/<handle> URL or null`);
    }
  }
  const k = f.contact;
  if (k != null) {
    sourced(at, "contact", k);
    if (!["email", "page", "linkedin", "form"].includes(k.type)) err("contact.type must be email|page|linkedin|form");
    if (k.type === "email") {
      if (typeof k.value !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k.value)) err("contact.value must be an email when type is email");
      else if (FREEMAIL.test(k.value)) err(`contact.value ${k.value} is a personal mailbox; only firm-published channels are allowed`);
      else if (!ROLE_MAILBOX.test(k.value)) warnings.push(`${at}: contact ${k.value} is not a recognised role mailbox; confirm the firm published it`);
    } else if (!isUrl(k.url)) err("contact.url must be an http(s) URL");
  }
  if (!isDate(f.last_verified)) err("last_verified must be YYYY-MM-DD");
}

if (checkLinks && !errors.length) {
  const probe = (label, url) => async () => {
    try {
      const res = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(15000), headers: { "user-agent": "Mozilla/5.0 nyc-startup-radar link check" } });
      return res.status < 400 || [401, 403, 429, 999].includes(res.status) ? null : `${label}: returned HTTP ${res.status} (${url})`;
    } catch (e) { return `${label}: unreachable (${e.cause?.code ?? e.name}) ${url}`; }
  };
  const jobs = data.firms.flatMap((f) => [
    probe(`${f.id} website`, f.website),
    probe(`${f.id} about`, f.about_url),
    ...(f.contact?.url ? [probe(`${f.id} contact`, f.contact.url)] : []),
    ...f.people.filter((p) => p.linkedin).map((p) => probe(`${f.id} linkedin ${p.name}`, p.linkedin)),
  ]);
  warnings.push(...(await pooled(jobs)).filter(Boolean));
}

for (const w of warnings) console.warn(`⚠ ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`✗ ${e}`);
  console.error(`\n${errors.length} error(s) in ${file}`);
  process.exit(1);
}
const us = data.firms.filter((f) => f.us_offices.length).length;
const nyc = data.firms.filter((f) => f.us_offices.some((o) => /new york|nyc/i.test(o.city))).length;
console.log(`✓ ${file} valid: ${data.firms.length} firms (${us} with a US office, ${nyc} in NYC), last_updated ${data.last_updated}, ${warnings.length} warning(s)`);

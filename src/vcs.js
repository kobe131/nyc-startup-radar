const state = { all: [], q: "", office: "", stage: "", sector: "", type: "", nyc: false };
const $ = (id) => document.getElementById(id);
const STAGE_ORDER = ["Pre-seed", "Seed", "Series A", "Series B", "Series C+", "Growth"];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtDay = (s) => new Date(s + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const domain = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
const ext = (url, text, cls = "src", title = "") => `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener"${title ? ` title="${esc(title)}"` : ""}>${esc(text)}</a>`;
const src = (o, label = "src") => (o?.source ? ext(o.source, label, "src", o.as_of ? "Source · as of " + o.as_of : "Source") : "");

const isNycOffice = (o) => /new york|nyc|brooklyn/i.test(o.city);
const isNyc = (f) => f.us_offices.some(isNycOffice);
const nycReported = (f) => isNyc(f) && f.us_offices.filter(isNycOffice).every((o) => o.evidence === "reported");
const place = (o) => [o.city, o.state].filter(Boolean).join(", ") + (o.evidence === "reported" ? " (reported)" : "");

function matches(f) {
  if (state.office === "yes" && !f.us_offices.length) return false;
  if (state.office === "no" && f.us_offices.length) return false;
  if (state.stage && !f.stages.includes(state.stage)) return false;
  if (state.sector && !f.sectors.includes(state.sector)) return false;
  if (state.type && f.type !== state.type) return false;
  if (state.nyc && !isNyc(f)) return false;
  if (!state.q) return true;
  const hay = [f.name, f.name_ko, f.type, f.hq.city, ...f.us_offices.map(place), ...f.sectors, ...f.stages, ...f.us_portfolio.map((p) => p.company), ...f.people.map((p) => p.name), f.us_presence_note, f.notes].join(" ").toLowerCase();
  return state.q.toLowerCase().split(/\s+/).every((t) => hay.includes(t));
}

const rank = (f) => (isNyc(f) ? (nycReported(f) ? 1 : 0) : f.us_offices.length ? 2 : 3);
const compare = (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name);

function personHtml(p) {
  const name = p.linkedin ? ext(p.linkedin, p.name, "person", "LinkedIn") : `<span>${esc(p.name)}</span>`;
  return `<li>${name} <span class="role">${esc(p.title)}${p.role === "us_lead" ? " · US lead" : ""}</span> ${src(p)}</li>`;
}

function contactHtml(k) {
  if (!k) return '<span class="na">n/a</span>';
  const href = k.type === "email" ? "mailto:" + k.value : k.url;
  const text = k.type === "email" ? k.value : k.label ?? "Contact page";
  return ext(href, text, "src", (k.label ?? "Contact") + " · published by the firm · as of " + k.as_of) + " " + src(k);
}

function card(f) {
  const nyc = isNyc(f);
  const [aumShort, ...aumRest] = f.aum ? f.aum.usd_label.split(/ (?=\()/) : [];
  const aumNote = [aumRest.join(" "), f.aum?.note].filter(Boolean).join(" ");
  const aum = f.aum ? `<b>${esc(aumShort)}</b> ${src(f.aum)}<div class="asof">as of ${esc(f.aum.as_of)}</div>${aumNote ? `<details class="more"><summary>details</summary>${esc(aumNote)}</details>` : ""}` : '<span class="na">n/a</span>';
  return `<article class="card vc${nyc ? " nyc" : ""}">
    <div class="card-head">
      <div class="logo"><img src="https://www.google.com/s2/favicons?domain=${esc(domain(f.website))}&sz=64" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${esc(f.name[0])}'))"></div>
      <div>
        <a class="name" href="${esc(f.website)}" target="_blank" rel="noopener">${esc(f.name)}</a>
        <div class="domain">${esc(f.name_ko)} · ${esc(domain(f.website))}</div>
      </div>
    </div>
    <div class="chips">
      ${nyc ? (nycReported(f) ? '<span class="chip nyc reported" title="NYC presence rests on a team member or third-party listing; the firm has not published a New York office">NYC presence (reported)</span>' : '<span class="chip nyc">NYC office</span>') : ""}
      ${f.us_offices.length ? '<span class="chip hiring">US office</span>' : '<span class="chip">No US office found</span>'}
      <span class="chip sector">${esc(f.type)}</span>
    </div>
    <p class="vp">${f.us_offices.length ? `US: ${f.us_offices.map((o) => `${esc(place(o))} ${src(o)}${o.evidence_note ? ` <span class="asof" title="${esc(o.evidence_note)}">ⓘ</span>` : ""}`).join(", ")}` : '<span class="na">No US office found</span>'}</p>
    ${f.us_presence_note ? `<details class="more"><summary>US presence details</summary>${esc(f.us_presence_note)}</details>` : ""}
    <div class="metrics vc-metrics">
      <div class="metric"><span>HQ</span><b>${esc([f.hq.city, f.hq.country].filter(Boolean).join(", "))}</b> ${src(f.hq)}</div>
      <div class="metric"><span>AUM</span>${aum}</div>
      <div class="metric"><span>About</span>${ext(f.about_url, "intro page")}</div>
    </div>
    <div class="chips">${f.stages.map((s) => `<span class="chip">${esc(s)}</span>`).join("")}${f.sectors.map((s) => `<span class="chip sector">${esc(s)}</span>`).join("")} ${ext(f.focus_source, "focus source")}</div>
    <div class="people"><span class="lbl">US portfolio</span> ${f.us_portfolio.map((p) => `<span title="${esc(p.note ?? "")}">${esc(p.company)}</span> ${src(p)}`).join(" · ")}</div>
    <ul class="plist">${f.people.map(personHtml).join("")}</ul>
    <div class="jobs">
      <div class="jobs-info"><span class="lbl">Contact</span> ${contactHtml(f.contact)}</div>
      <div class="jobs-actions"><span class="asof">verified ${esc(fmtDay(f.last_verified))}</span></div>
    </div>
    ${f.notes ? `<details class="more"><summary>Research notes &amp; caveats</summary>${esc(f.notes)}</details>` : ""}
  </article>`;
}

function render() {
  const list = state.all.filter(matches).sort(compare);
  $("count").textContent = `Showing ${list.length} of ${state.all.length} firms`;
  $("results").innerHTML = list.length ? list.map(card).join("") : '<div class="empty">No firms match these filters.</div>';
}

const fillSelect = (id, values) => $(id).insertAdjacentHTML("beforeend", values.map((v) => `<option>${esc(v)}</option>`).join(""));

async function main() {
  const data = await (await fetch("data/korean_vcs.json", { cache: "no-cache" })).json();
  state.all = data.firms;
  $("updated").textContent = `Updated ${fmtDay(data.last_updated)} · ${state.all.length} firms`;
  const withUs = state.all.filter((f) => f.us_offices.length).length;
  const nyc = state.all.filter(isNyc).length;
  const people = state.all.reduce((n, f) => n + f.people.length, 0);
  $("stats").innerHTML = [[state.all.length, "firms"], [withUs, "with a US office"], [nyc, "with NYC presence"], [people, "key people"], [fmtDay(data.last_updated), "last updated"]]
    .map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join("");
  fillSelect("stage", STAGE_ORDER.filter((s) => state.all.some((f) => f.stages.includes(s))));
  fillSelect("sector", [...new Set(state.all.flatMap((f) => f.sectors))].sort());
  fillSelect("type", [...new Set(state.all.map((f) => f.type))].sort());

  const params = new URLSearchParams(location.search);
  for (const k of ["q", "office", "stage", "sector", "type"]) if (params.get(k)) state[k] = params.get(k);
  state.nyc = params.get("nyc") === "1";
  for (const k of ["q", "office", "stage", "sector", "type"]) $(k).value = state[k];
  $("nyc").checked = state.nyc;
  const sync = () => {
    const p = new URLSearchParams();
    for (const k of ["q", "office", "stage", "sector", "type"]) if (state[k]) p.set(k, state[k]);
    if (state.nyc) p.set("nyc", "1");
    history.replaceState(null, "", p.toString() ? "?" + p : location.pathname);
    render();
  };
  $("q").addEventListener("input", (e) => { state.q = e.target.value.trim(); sync(); });
  for (const k of ["office", "stage", "sector", "type"]) $(k).addEventListener("change", (e) => { state[k] = e.target.value; sync(); });
  $("nyc").addEventListener("change", (e) => { state.nyc = e.target.checked; sync(); });
  render();
}

main().catch((e) => { $("results").innerHTML = `<div class="empty">Failed to load data: ${esc(e.message)}</div>`; });

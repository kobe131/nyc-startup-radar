const NEW_DAYS = 7;
const state = { all: [], q: "", sector: "", stage: "", sort: "funding", view: "grid" };
const $ = (id) => document.getElementById(id);
const STAGE_ORDER = ["Pre-seed", "Seed", "Series A", "Series B", "Series C", "Series D", "Undisclosed"];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n) => (n == null ? null : n >= 1e9 ? `$${(n / 1e9).toFixed(n % 1e9 ? 1 : 0)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(n % 1e6 && n < 1e7 ? 1 : 0)}M` : `$${Math.round(n / 1e3)}K`);
const parseDate = (s) => (s ? new Date(s.length === 7 ? s + "-01T00:00:00" : s + "T00:00:00") : null);
const fmtMonth = (s) => (s ? parseDate(s).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : null);
const fmtDay = (s) => parseDate(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const domain = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

const hcSortValue = (h) => (h?.value ?? (h?.min != null && h?.max != null ? (h.min + h.max) / 2 : h?.min ?? null));
function hcLabel(h) {
  if (!h || (h.value == null && h.min == null)) return '<span class="na">n/a</span>';
  const text = h.value != null ? h.value.toLocaleString() : h.max != null ? `${h.min}–${h.max}` : `${h.min}+`;
  return text + (h.estimate ? '<span class="est">est.</span>' : "");
}
const srcLink = (url, label, asOf) => (url ? `<a class="src" href="${esc(url)}" target="_blank" rel="noopener" title="Source${asOf ? " · as of " + esc(asOf) : ""}">${esc(label)}</a>` : "");

let baselineAdded = null;
function isNew(c) {
  if (!c.added || c.added <= baselineAdded) return false;
  return (Date.now() - parseDate(c.added).getTime()) / 864e5 <= NEW_DAYS;
}

function matches(c) {
  if (state.sector && c.sector !== state.sector) return false;
  if (state.stage && c.last_round?.stage !== state.stage) return false;
  if (!state.q) return true;
  const hay = [c.name, c.value_prop, c.sector, c.neighborhood, c.last_round?.lead, c.last_round?.stage, domain(c.homepage), c.notes].join(" ").toLowerCase();
  return state.q.toLowerCase().split(/\s+/).every((t) => hay.includes(t));
}

const SORTS = {
  funding: (a, b) => (parseDate(b.last_round?.date) ?? 0) - (parseDate(a.last_round?.date) ?? 0),
  headcount: (a, b) => (hcSortValue(b.headcount) ?? -1) - (hcSortValue(a.headcount) ?? -1),
  "headcount-asc": (a, b) => (hcSortValue(a.headcount) ?? 1e9) - (hcSortValue(b.headcount) ?? 1e9),
  growth: (a, b) => (b.headcount_growth?.pct ?? -1e9) - (a.headcount_growth?.pct ?? -1e9),
  amount: (a, b) => (b.last_round?.amount_usd ?? -1) - (a.last_round?.amount_usd ?? -1),
  founded: (a, b) => (b.founded ?? 0) - (a.founded ?? 0),
  name: (a, b) => a.name.localeCompare(b.name),
};

function roundLabel(r) {
  if (!r) return '<span class="na">n/a</span>';
  return [esc(r.stage), money(r.amount_usd)].filter(Boolean).join(" · ");
}

function card(c) {
  const r = c.last_round, h = c.headcount, g = c.headcount_growth;
  return `<article class="card">
    <div class="card-head">
      <div class="logo"><img src="https://www.google.com/s2/favicons?domain=${esc(domain(c.homepage))}&sz=64" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${esc(c.name[0])}'))"></div>
      <div>
        <a class="name" href="${esc(c.homepage)}" target="_blank" rel="noopener">${esc(c.name)}</a>
        <div class="domain">${esc(domain(c.homepage))}${c.neighborhood ? " · " + esc(c.neighborhood) : ""}</div>
      </div>
    </div>
    <p class="vp">${esc(c.value_prop)}</p>
    <div class="chips">
      ${isNew(c) ? '<span class="chip new">New</span>' : ""}
      <span class="chip sector">${esc(c.sector)}</span>
      ${c.founded ? `<span class="chip">Founded ${c.founded}</span>` : ""}
      ${r?.lead ? `<span class="chip">Lead: ${esc(r.lead)}</span>` : ""}
    </div>
    <div class="metrics">
      <div class="metric"><span>Headcount</span><b>${hcLabel(h)}</b>${g ? `<span class="growth">+${g.pct}%/${esc(g.period)}</span>` : ""}<br>${srcLink(h?.source, h?.as_of ? "as of " + fmtMonth(h.as_of) : "source", h?.as_of)}</div>
      <div class="metric"><span>Last round</span><b>${roundLabel(r)}</b><br>${srcLink(r?.source, r?.date ? fmtMonth(r.date) : "source", r?.date)}</div>
      <div class="metric"><span>Total raised</span><b>${money(c.total_raised_usd) ?? '<span class="na">n/a</span>'}</b></div>
    </div>
  </article>`;
}

function table(list) {
  return `<div class="tablewrap"><table><thead><tr><th>Company</th><th>What they do</th><th>Sector</th><th>Headcount</th><th>Last round</th><th>Date</th><th>Founded</th></tr></thead><tbody>${list
    .map((c) => `<tr>
      <td><a href="${esc(c.homepage)}" target="_blank" rel="noopener"><b>${esc(c.name)}</b></a>${isNew(c) ? ' <span class="chip new">New</span>' : ""}</td>
      <td>${esc(c.value_prop)}</td>
      <td>${esc(c.sector)}</td>
      <td class="num">${hcLabel(c.headcount)}${c.headcount_growth ? ` <span class="growth" style="color:var(--accent)">+${c.headcount_growth.pct}%</span>` : ""} ${srcLink(c.headcount?.source, "src", c.headcount?.as_of)}</td>
      <td class="num">${roundLabel(c.last_round)} ${srcLink(c.last_round?.source, "src", c.last_round?.date)}</td>
      <td class="num">${fmtMonth(c.last_round?.date) ?? ""}</td>
      <td>${c.founded ?? ""}</td></tr>`)
    .join("")}</tbody></table></div>`;
}

function render() {
  const list = state.all.filter(matches).sort(SORTS[state.sort]);
  $("count").textContent = `Showing ${list.length} of ${state.all.length} companies`;
  const el = $("results");
  if (!list.length) { el.innerHTML = '<div class="empty">No companies match these filters.</div>'; return; }
  el.innerHTML = state.view === "grid" ? list.map(card).join("") : table(list);
}

function fillSelect(id, values) {
  $(id).insertAdjacentHTML("beforeend", values.map((v) => `<option>${esc(v)}</option>`).join(""));
}

async function main() {
  const data = await (await fetch("data/startups.json", { cache: "no-cache" })).json();
  state.all = data.companies.filter((c) => (c.status ?? "active") === "active");
  baselineAdded = data.companies.map((c) => c.added).sort()[0];
  $("updated").textContent = `Updated ${fmtDay(data.last_updated)} · ${state.all.length} companies`;
  const sectors = [...new Set(state.all.map((c) => c.sector))].sort();
  const stages = [...new Set(state.all.map((c) => c.last_round?.stage).filter(Boolean))].sort((a, b) => STAGE_ORDER.indexOf(a) - STAGE_ORDER.indexOf(b));
  fillSelect("sector", sectors);
  fillSelect("stage", stages);
  const raised = state.all.reduce((s, c) => s + (c.last_round?.amount_usd ?? 0), 0);
  const newCount = state.all.filter(isNew).length;
  $("stats").innerHTML = [
    [state.all.length, "companies"], [sectors.length, "sectors"], [money(raised), "raised in latest rounds"], [fmtDay(data.last_updated), "last updated"],
    ...(newCount ? [[newCount, "new this week"]] : []),
  ].map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join("");

  const params = new URLSearchParams(location.search);
  for (const k of ["q", "sector", "stage", "sort", "view"]) if (params.get(k)) state[k] = params.get(k);
  $("q").value = state.q; $("sector").value = state.sector; $("stage").value = state.stage; $("sort").value = state.sort;
  const sync = () => {
    const p = new URLSearchParams();
    for (const k of ["q", "sector", "stage"]) if (state[k]) p.set(k, state[k]);
    if (state.sort !== "funding") p.set("sort", state.sort);
    if (state.view !== "grid") p.set("view", state.view);
    history.replaceState(null, "", p.toString() ? "?" + p : location.pathname);
    $("view-grid").classList.toggle("active", state.view === "grid");
    $("view-table").classList.toggle("active", state.view === "table");
    $("results").className = state.view === "grid" ? "grid" : "";
    render();
  };
  $("q").addEventListener("input", (e) => { state.q = e.target.value.trim(); sync(); });
  for (const k of ["sector", "stage", "sort"]) $(k).addEventListener("change", (e) => { state[k] = e.target.value; sync(); });
  $("view-grid").addEventListener("click", () => { state.view = "grid"; sync(); });
  $("view-table").addEventListener("click", () => { state.view = "table"; sync(); });
  sync();
}

main().catch((e) => { $("results").innerHTML = `<div class="empty">Failed to load data: ${esc(e.message)}</div>`; });

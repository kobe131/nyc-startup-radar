# Startup Radar: NYC + SF Bay Area

A static, sourced radar of fast-growing startups headquartered in New York City or the San Francisco Bay Area (roughly pre-seed to Series C, funded in 2025–2026). The repo and URL keep the original `nyc-startup-radar` name. It's built for finding a company where 0-to-1 work is still on the table.

**Live site:** https://kobe131.github.io/nyc-startup-radar/

Each company shows its name, which links to the homepage in a new tab, along with its headcount, a one-sentence value proposition, sector, last round (stage, amount, date, lead), total raised, and founded year. When a source reports headcount growth, that shows too. You can search, filter by city (All / NYC / SF Bay Area), sector and stage, and sort by latest funding, headcount, growth, round size, founded year, or name. There's a grid view and a table view, and the filter state is kept in the URL so any view can be shared.

## Principles

- **No fabricated numbers.** Every headcount, round, and growth figure has a source URL and an "as of" date in the data file, and the UI links to that source.
- A headcount is either an exact number from a source, a range (usually a LinkedIn size band), or `n/a`. Anything approximate is flagged `estimate: true` and shown with an *est.* tag.
- All data lives in one file: [`data/startups.json`](data/startups.json).

## Run locally

```bash
npm run validate      # schema + required fields + unique ids + URL checks
npm run validate -- --check-links   # also fetches every homepage (network)
npm run dev           # serves the site on http://localhost:5173
npm run build         # validate, then copy the site into dist/
```

No dependencies are needed beyond Node 20+. `npm run dev` uses `npx serve`, but any static server pointed at the repo root works.

## Deploy

A push to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which validates the data, builds `dist/`, and deploys it to GitHub Pages. A commit that only changes data goes live within about a minute, with no manual step. Pull requests run the same validation without deploying. In the repo, Settings → Pages → Source must be set to **GitHub Actions**.

## Data schema

`data/startups.json`:

```jsonc
{
  "last_updated": "2026-12-01",          // shown on the site as "Updated Dec 1, 2026"
  "companies": [
    {
      "id": "acme-ai",                    // kebab-case, unique
      "name": "Acme AI",
      "homepage": "https://acme.ai",      // the company name links here
      "value_prop": "One crisp sentence on what they do and for whom.",
      "sector": "AI Applications",        // see the allowed list below
      "neighborhood": "Flatiron",         // or null; only when a source says so
      "city": "NYC",                      // NYC | SF Bay Area (required)
      "city_detail": null,                // exact city per a source, e.g. "San Francisco", "Palo Alto"; required for SF Bay Area, null for NYC
      "founded": 2023,                    // or null
      "headcount": {
        "value": 45,                      // exact number, or null
        "min": null, "max": null,         // range when only a size band is known (e.g. 51–200)
        "estimate": false,                // true for "about", "~", or "more than" figures
        "as_of": "2026-10-14",            // publication date of the source
        "source": "https://…",            // required when value or min is set
        "note": "TechCrunch: 45-person team"
      },
      "headcount_growth": null,           // or { "pct": 120, "period": "12m", "as_of": "…", "source": "…", "note": "…" }
      "last_round": {
        "stage": "Series A",              // Pre-seed | Seed | Series A | Series B | Series C | Series D
        "amount_usd": 25000000,           // or null if undisclosed
        "date": "2026-10-14",             // YYYY-MM-DD, or YYYY-MM when the day is unknown
        "lead": "Index Ventures",         // or null
        "source": "https://…"
      },
      "total_raised_usd": 31000000,       // or null
      "founders": [                       // [] when unknown; up to 4
        { "name": "Jane Doe", "title": "Co-founder & CEO", "linkedin": "https://www.linkedin.com/in/…", // or null; only URLs actually seen on a public page
          "x": null, "website": null, "source": "https://…" }
      ],
      "contact": { "type": "email", "label": "Press email", "value": "press@acme.ai", "url": "https://acme.ai/press", "source": "https://…", "as_of": "2026-12-01" }, // or null; type: email|linkedin|x|form|page; only channels the company published itself
      "careers": {
        "url": "https://jobs.ashbyhq.com/acme",   // or null when no careers page
        "platform": "ashby",                      // company|ashby|greenhouse|lever|wellfound|yc|workable|rippling|other|none
        "open_roles": 7,                          // counted on that page, or null
        "mba_friendly": true,                     // an open role fits MBA / generalist / BizOps / founding / strategy; false if none; null if unknown
        "fit_roles": [{ "title": "Founding Operations Lead", "url": "https://…" }],
        "as_of": "2026-12-01", "source": "https://…"
      },
      "sources": ["https://…"],           // every URL used for this entry
      "notes": null,
      "status": "active",                 // active | retired (retired entries are hidden)
      "added": "2026-12-01",              // drives the "New" badge (added in the last 7 days, after the launch batch)
      "last_verified": "2026-12-01"       // last time someone re-checked the entry
    }
  ]
}
```

Allowed sectors: AI Infrastructure, AI Applications, Developer Tools, Fintech, Insurtech, Crypto/Web3, Health & Bio, Climate & Energy, Commerce & Consumer, Media & Creator, PropTech & Construction, Legal & Compliance, HR & Future of Work, Security, Vertical SaaS, Robotics & Hardware, Other. The canonical list is in [`scripts/validate.mjs`](scripts/validate.mjs).

## Add a company

1. Confirm the company is headquartered in NYC or the SF Bay Area (San Francisco, Oakland, Palo Alto, South San Francisco, etc.) and raised a priced round in the last ~18 months. Find a source for the round, such as a press release, TechCrunch, Axios, AlleyWatch (NYC) or The SF Standard (Bay Area).
2. Copy an existing entry in `data/startups.json` and fill every field. Use `null` instead of guessing.
3. Set `added` and `last_verified` to today, and bump the top-level `last_updated`.
4. Add a line to [`data/CHANGELOG.md`](data/CHANGELOG.md).
5. Run `npm run validate`, then commit and push to `main`.

The full daily procedure, including how to update and retire companies, is in [UPDATE.md](UPDATE.md).

## Founders, contacts, careers

Each company has `founders`, a public `contact` channel, and `careers` (link, open-role count, MBA-friendly flag, as-of date). The site shows founder names linked to LinkedIn, a **Careers** button, the open-role count, a **Hiring** badge, and an **MBA-friendly role** badge, with matching filters. The site is public, so contacts are limited to professional channels the person or company published themselves (LinkedIn, X, personal site, a company mailbox such as hello@ or press@). Email patterns are never guessed, and personal emails, phone numbers, and data-broker sources are never used. `npm run validate` enforces the shapes and rejects free-mail addresses.

## Korean VCs page

[`vcs.html`](vcs.html) lists Korean VC firms and corporate VCs that invest in US startups or have a US office, from [`data/korean_vcs.json`](data/korean_vcs.json): English and Korean name, website and about page, HQ, US offices, AUM when public, stage and sector focus, US portfolio companies, key people (leader and US lead), and a firm-published contact. Every fact has a source URL and an as-of date. Filters: US office yes/no, stage, sector, type, NYC presence, and search. Firms with a New York presence are highlighted and listed first. `npm run validate` validates both data files.

# Daily refresh procedure

The site is driven by `data/startups.json` (Startups tab) and `data/korean_vcs.json` (Korean VCs tab). A daily refresh is a data-only commit to `main`. The GitHub Actions workflow then validates the file and deploys to Pages automatically.

**Publish policy (A, auto-publish):** once `npm run validate` passes, the daily run commits data-only changes (`data/startups.json`, `data/CHANGELOG.md`) and pushes them straight to `main`, with no pull request. Changes to code, the workflow, or this document still go through a pull request.

Today's date is written as `TODAY` (YYYY-MM-DD, America/New_York) below.

## 1. Check sources for new NYC and SF Bay Area rounds (last 1–3 days)

Work through these in order, and stop once you've covered the window since the last `last_updated`:

1. **AlleyWatch "The AlleyWatch Funding Report"** (daily NYC rounds, often with headcount): https://www.alleywatch.com/category/funding/. This is the best single source.
2. **TechCrunch** venture tag: search `site:techcrunch.com "New York" raises` and `site:techcrunch.com "San Francisco" raises` for the window.
3. **Axios Pro Rata / Axios NYC**, and **Fortune Term Sheet** deals sections.
4. **BuiltIn NYC** funding news: https://www.builtinnyc.com/articles
5. **Crunchbase News** weekly "biggest rounds" posts, filtered to New York.
6. Company press releases (PR Newswire / BusinessWire, searched for "New York-based" and "San Francisco-based" / "Palo Alto-based" / "Bay Area-based" + "Series A"/"Seed"/"Series B").

**SF Bay Area sources** (work through these as well; most Bay Area rounds appear in more than one):

1. **TechCrunch** (largest SF coverage), **Axios Pro Rata** and **Axios San Francisco**, and **Fortune Term Sheet** deals sections.
2. **Crunchbase News** weekly "biggest funding rounds" posts and its daily funding feed, filtered to the San Francisco Bay Area.
3. **The SF Standard** funding coverage and **The Information** startup funding roundups (many are paywalled; use the headline and dateline only, never copy figures you cannot see).
4. **Y Combinator launches** (https://www.ycombinator.com/launches) and the YC company directory for new batches, plus **SiliconANGLE** and **VentureBeat** for AI and infrastructure rounds.
5. Company press releases as above.

## 2. Decide whether a company qualifies

Add it only if **all** of these hold:
- HQ is in NYC (any borough) or the SF Bay Area (San Francisco, Oakland, Berkeley, Palo Alto, Menlo Park, Mountain View, Sunnyvale, San Jose, Redwood City, San Mateo, South San Francisco, Emeryville and neighbouring Bay Area cities). An office alone is not enough, so check the press release dateline or the company's about page. A company with HQ in both cities or a remote-first company is excluded unless a source names one HQ clearly.
- The stage is Pre-seed through Series C (Series D only if it's clearly still startup-scale).
- The round was announced in the last ~18 months and has a source URL.
- It's an operating company with a working homepage.

## 3. Add a new company

1. Copy an existing entry and fill every field per the schema in README.md. Rules:
   - `value_prop`: one sentence of 140 characters or fewer, saying what they do and for whom. Don't paste marketing slogans.
   - `headcount`: use an exact number only when a source states it. If you only have a LinkedIn size band, put it in `min`/`max` with `value: null`. Use `estimate: true` for "about"/"~"/"more than". If there's no source, set `value`, `min`, `max`, and `source` to `null`. **Never guess.**
   - `last_round.date`: the announcement date. `amount_usd` is in whole dollars (25000000, not 25).
   - `sources`: every URL you used.
2. Set `city` to `"NYC"` or `"SF Bay Area"`. For the Bay Area also set `city_detail` to the exact city the source gives (for example `"San Francisco"`, `"Palo Alto"`, `"South San Francisco"`); for NYC leave `city_detail: null`. `npm run validate` rejects a missing or unknown `city`.
3. Set `status: "active"`, `added: TODAY`, `last_verified: TODAY`.
4. Check the id and homepage domain aren't already present (across both cities). `npm run validate` rejects duplicates.

## 4. Update existing companies

Re-check a few of the entries with the oldest `last_verified` each day (about 5 per city, so about 10 in total), plus any company that shows up in the news:
- **New round:** replace `last_round`, update `total_raised_usd` and `sources`, and keep the old round URL in `sources`.
- **New headcount figure** (from a new article or LinkedIn): replace `headcount` with the new `as_of`/`source`. If both figures are sourced and at least about 6 months apart, compute `headcount_growth` as `round((new-old)/old*100)`, set `period` to the span (e.g. `"12m"`), and say in `note` which two figures you used.
- Set `last_verified: TODAY` on every entry you re-checked, even if nothing changed.

### Re-check careers links, open-role counts, and founders (every day, same ~5 oldest entries as above)

For each company you re-verify, also refresh `careers` (and spot-check `founders`/`contact`):

1. Open `careers.url`. If it no longer loads or redirects somewhere unrelated, find the new careers page or ATS board (Ashby, Greenhouse, Lever, Wellfound, YC Work at a Startup, Workable) from the company homepage, update `url` and `platform`, and if there is none set `url: null`, `platform: "none"`, `open_roles: null`, `mba_friendly: null`, `fit_roles: []`.
2. Count the open roles on that board and set `open_roles` (use `null` if the board is unreadable and you cannot count; `0` if it is clearly empty). Never copy a count from a job aggregator.
3. Set `mba_friendly: true` only if at least one open role fits an MBA / generalist / BizOps / strategy / operations / founding / chief-of-staff / growth / business-development profile (summer internships count; pure engineering, design, or clinical roles do not). List up to 3 such roles in `fit_roles` as `{title, url}`. Use `false` when roles were counted and none fit, `null` when unknown, and keep `fit_roles` empty unless `mba_friendly` is true.
4. Set `careers.as_of` to TODAY and `careers.source` to the page you counted on.
5. Founders: confirm names and titles still match the company's About page or a recent press source. Add or update a `linkedin`, `x`, or `website` URL **only** if you saw it on a page you fetched or in a search result; never construct a URL from a name. If a founder left, say so in `notes`.
6. Contact: only a professional channel the company published itself (company-published mailbox such as hello@/press@/founders@, the company LinkedIn page, company X account, a contact form). Never guess email patterns, never use personal emails or phone numbers, never use data brokers (RocketReach, ZoomInfo, Apollo, Hunter). Unknown stays `null`.
7. For a **newly added company**, fill `founders`, `contact`, and `careers` as part of step 3 (same rules); `npm run validate` rejects missing keys.

Also run `npm run validate -- --check-links`: it warns about dead homepages, careers links, and LinkedIn links (LinkedIn answers 999 to bots and is treated as reachable, so it checks only that the URL shape is a profile). Fix every warning that is not a bot block.

## Korean VCs page (`data/korean_vcs.json`)

The Korean VC list is updated **weekly (Mondays)**, not daily, and it is also a data-only commit to main:

- Re-check about 5 firms with the oldest `last_verified`: website and about page load, a US office or recent US deal is still true, leader and US-lead titles (LinkedIn URLs only if seen), the published contact, and AUM if a new figure is public. Set `as_of` on each fact you re-checked.
- Look for new Korean VCs/CVCs with US offices or 2025-26 US deals (TechCrunch, KVCA announcements, firm press pages) and add them with every fact sourced. Remove a firm only if it closed or has no US link anymore.
- Run `npm run validate` (it validates both data files), set the top-level `last_updated`, commit `data/`, and push.

## 5. Retire a company

Set `status: "retired"` and put the reason in `notes` (acquired by X, shut down, HQ moved out of NYC / the Bay Area, raised a Series D+ and is no longer startup-scale, or the last round is older than ~24 months with no growth). Keep the entry in the file for history. Retired companies are hidden on the site.

## 6. Bump metadata and changelog

- Set the top-level `last_updated` to TODAY, but only if something changed. The site shows it as "Updated Mon D, YYYY".
- Add a dated section to `data/CHANGELOG.md` with one line per change: `Added X (Series A, $12M, source)`, `Updated Y headcount 40 → 55`, `Retired Z (acquired by …)`.

## 7. Validate and publish

```bash
npm run validate                    # must print ✓; fix every ✗
npm run validate -- --check-links   # optional: warns about dead homepages
git add data/ && git commit -m "data: daily refresh TODAY" && git push origin main
```

The push triggers the "Validate and deploy to GitHub Pages" workflow. Confirm it went green in the Actions tab, then confirm the live site shows the new "Updated" date: https://kobe131.github.io/nyc-startup-radar/ (the URL keeps its original name)

If nothing qualified today, don't commit.

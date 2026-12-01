# Daily refresh procedure

The site is driven entirely by `data/startups.json`. A daily refresh is a data-only commit to `main`. The GitHub Actions workflow then validates the file and deploys to Pages automatically.

**Publish policy (A, auto-publish):** once `npm run validate` passes, the daily run commits data-only changes (`data/startups.json`, `data/CHANGELOG.md`) and pushes them straight to `main`, with no pull request. Changes to code, the workflow, or this document still go through a pull request.

Today's date is written as `TODAY` (YYYY-MM-DD, America/New_York) below.

## 1. Check sources for new NYC rounds (last 1–3 days)

Work through these in order, and stop once you've covered the window since the last `last_updated`:

1. **AlleyWatch "The AlleyWatch Funding Report"** (daily NYC rounds, often with headcount): https://www.alleywatch.com/category/funding/. This is the best single source.
2. **TechCrunch** venture tag: search `site:techcrunch.com "New York" raises` for the window.
3. **Axios Pro Rata / Axios NYC**, and **Fortune Term Sheet** deals sections.
4. **BuiltIn NYC** funding news: https://www.builtinnyc.com/articles
5. **Crunchbase News** weekly "biggest rounds" posts, filtered to New York.
6. Company press releases (PR Newswire / BusinessWire, searched for "New York-based" + "Series A"/"Seed"/"Series B").

## 2. Decide whether a company qualifies

Add it only if **all** of these hold:
- HQ is in NYC (any borough). An NYC office alone is not enough, so check the press release dateline or the company's about page.
- The stage is Pre-seed through Series C (Series D only if it's clearly still startup-scale).
- The round was announced in the last ~18 months and has a source URL.
- It's an operating company with a working homepage.

## 3. Add a new company

1. Copy an existing entry and fill every field per the schema in README.md. Rules:
   - `value_prop`: one sentence of 140 characters or fewer, saying what they do and for whom. Don't paste marketing slogans.
   - `headcount`: use an exact number only when a source states it. If you only have a LinkedIn size band, put it in `min`/`max` with `value: null`. Use `estimate: true` for "about"/"~"/"more than". If there's no source, set `value`, `min`, `max`, and `source` to `null`. **Never guess.**
   - `last_round.date`: the announcement date. `amount_usd` is in whole dollars (25000000, not 25).
   - `sources`: every URL you used.
2. Set `status: "active"`, `added: TODAY`, `last_verified: TODAY`.
3. Check the id and homepage domain aren't already present. `npm run validate` rejects duplicates.

## 4. Update existing companies

Re-check a few of the entries with the oldest `last_verified` each day (about 5), plus any company that shows up in the news:
- **New round:** replace `last_round`, update `total_raised_usd` and `sources`, and keep the old round URL in `sources`.
- **New headcount figure** (from a new article or LinkedIn): replace `headcount` with the new `as_of`/`source`. If both figures are sourced and at least about 6 months apart, compute `headcount_growth` as `round((new-old)/old*100)`, set `period` to the span (e.g. `"12m"`), and say in `note` which two figures you used.
- Set `last_verified: TODAY` on every entry you re-checked, even if nothing changed.

## 5. Retire a company

Set `status: "retired"` and put the reason in `notes` (acquired by X, shut down, HQ moved out of NYC, raised a Series D+ and is no longer startup-scale, or the last round is older than ~24 months with no growth). Keep the entry in the file for history. Retired companies are hidden on the site.

## 6. Bump metadata and changelog

- Set the top-level `last_updated` to TODAY, but only if something changed. The site shows it as "Updated Mon D, YYYY".
- Add a dated section to `data/CHANGELOG.md` with one line per change: `Added X (Series A, $12M, source)`, `Updated Y headcount 40 → 55`, `Retired Z (acquired by …)`.

## 7. Validate and publish

```bash
npm run validate                    # must print ✓; fix every ✗
npm run validate -- --check-links   # optional: warns about dead homepages
git add data/ && git commit -m "data: daily refresh TODAY" && git push origin main
```

The push triggers the "Validate and deploy to GitHub Pages" workflow. Confirm it went green in the Actions tab, then confirm the live site shows the new "Updated" date: https://kobe131.github.io/nyc-startup-radar/

If nothing qualified today, don't commit.

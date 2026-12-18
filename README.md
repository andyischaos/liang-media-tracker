# Liang’s Media Tracker

An independent, source-linked review of how newsrooms covered the attack on Jacky Jie Cai Liang and his death. It separates what outlets published, when they reported it, how they framed it, and what individual readers said. A missing record is not a finding of silence.

[Suggest a correction](https://github.com/andyischaos/liang-media-tracker/issues/new) with the outlet, date, public source and proposed change. Issues are public. Do not submit private information, minors’ identities or graphic material.

## Run locally

Use Node.js 22 or newer. The build and tests have no package dependencies.

```sh
node --test
node scripts/build.mjs
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open `http://127.0.0.1:8000/liang-media-tracker/`. All records and citations are static HTML. Search, sorting and filters are progressive enhancements; their state is shareable in the URL. The source finder searches speakers, programs, headlines and bylines and links directly to original sources and item notes. The build replaces `dist/liang-media-tracker/` and includes a downloadable `data.json`.

The directory’s **Sort by** control works on phones and desktops. Table headings also toggle ascending and descending order. The default is the largest rated samples. `?sort=high` shows the fairest samples first; `?sort=low` shows the most concerns first. Missing dates and grades always sort last. Flags and text identify the newsroom’s country or territory, not the subject of an article. To add a new country or spelling, extend the newsroom bases in `scripts/model.mjs`.

## Update the evidence

`data/edition.json` holds the base review date (`through`, YYYY-MM-DD) and the targeted follow-up date (`supplement`). Neither is a claim of end-of-day completeness. Mark individually added or rechecked items with `reviewed`; preserve the publisher’s original `date`. Apart from `edition.json`, `claims.json`, `evenings.json` and `audience.json`, JSON files under `data/` hold `outlets` arrays. They are public, including fields not shown on screen. Never commit private research notes. Check every publisher link, byline, date, quote attribution and access limitation before publishing. Keep existing IDs stable and append new comparisons so previous links keep working.

The eight-claim review in `data/claims.json` preserves the original `tweet` URL and claim numbers. Each record needs a short `topic`, `claim`, `finding`, `context`, `limit`, external `links` and local `related` item references (`id`, `label`, optional `comparison` number). An optional `sequence` lists evidence in order with `label`, `url` and `note`. The reader’s post and third-party audits are leads, not evidence for ratings or report dates.

`data/evenings.json` is the dated national evening check for claim 3. Keep one ABC, CBS and NBC entry, in that order, for each New York program date from Nov 25 to Dec 6. A `first-located` row must link to an actual national broadcast record for that network and date. Captions, replay links and missing editions never add news items, ratings or reporting milestones.

- An outlet has `id`, `name`, `country`, `medium`, `scope`, `audit`, `items`, `comparisons` and optional search `aliases`. Keep national, local affiliate and syndicated work distinct. Record search limits in `audit`.
- An item has an outlet-prefixed `id`, `case` (`liang`, `milwaukee` or `floyd`), `date`, `title`, `url`, `format`, `access` and `observation`. Use the publisher’s calendar date, and add `time` only with a verified ISO offset. Add `by`, `words`, `voices`, `visuals` and `clip` (`url`, `label`) where supported. Distinguish what was read, heard or viewed. Link to authorized sources rather than copying media.
- Use `dateBasis` to distinguish copies, indexed versions, broadcasts and uploads. Document any time-zone conversion in the source or outlet note. A credited full copy can count once for its authoring newsroom; a wire pickup at another outlet records distribution only. List opinion and social material separately from news timing.
- The Sources filter describes the reviewed **item**, not the outlet. Program pages, broadcasts, uploads and listings default to `tv`, other pages to `article`. Set `material: "audio"` for radio or podcasts, or override with `article` or `tv` when necessary. A written Q&A is an article even if published by a radio program.
- For a newsroom’s own social post, set `review` and `dateBasis` to `social`, add `platform`, and omit `signals` and `reports`. Keep the original caption separate from later statements. Use `change` (`update`, `correction`, `clarification` or `removal`) when the source documents a change. Reuse existing item IDs when a different share URL points to the same post.
- For a documented removal, keep the original URL for identification, describe its status in `unavailable`, and put an accessible source for the missing material first in `links`. The public link label warns that the original no longer works.
- Use `sampled: true` only when frames were actually checked. Give the player, cues and limits (including muted playback) in `access` and `visuals`. A transcript, upload time or listing alone does not establish what was shown or when it aired.
- `desk` preserves an outlet’s more specific edition or medium. Add supporting `links` (a list of `label` and `url` objects) to the outlet, item or comparison instead of putting URLs in the prose. Only the main item URLs count toward news source totals.
- For a transcript covering more than one case, identify each exchange with a distinct `passage` label. Use the same outlet, source URL, publication date and time, and a different case and item ID per passage. One episode can mix formats, such as a panel and a news brief. It counts once. Group multiple exchanges about the same case into a single item.
- For Liang items, set `review` using the classifications in [the model](scripts/model.mjs). Reserve `full` for complete original news reporting. In `reports`, record `attack` and/or `death` as the dates of the earliest verified versions explicitly reporting each fact. Use the update date if that is the first version that documents it. Omit unverified milestones, not just times. Do not infer a death report from the publication date.
- Optional `signals` map `wording`, `framing` and `voices` to `[rating, reason]` pairs, for example `[1, "The presenter did not qualify a disputed assertion until the closing exchange."]`. Use 0 for no issue seen, 1 for a qualified concern and 2 for a clear issue. Omit unknowns. Never rate excerpts, paywalls, opinion, duplicates, republished material or social posts. Check for multiple URLs carrying the same work.
- A comparison lists at least two `ids` from one outlet, plus `analysis` and `limit`. Include Liang and another case by default. Set `kind: "within"` only to contrast distinct Liang pieces; these are counted separately. Account for different facts, dates and genres.

## Liang’s Index

Liang’s Index is a **1–10 fairness grade**: 1 means the most concerns and 10 the fairest coverage in the sample. It replaces the former higher-is-more-concern index; the underlying 0–2 report ratings are unchanged. The weights in `scripts/model.mjs` are fixed editorial choices, not calibrated probabilities or a curve.

| Measure | No issue (0) | Qualified (1) | Clear (2) |
| --- | ---: | ---: | ---: |
| Wording | 0 | 2 | 6 |
| Framing | 0 | 3 | 9 |
| Treatment of sources | 0 | 3 | 9 |

Start at 10. Subtract each measure’s total penalty divided by its own observed rating count. Apply a minimum grade of 1 and round only the final grade to a whole number, with exact halves up. Each measure needs at least two distinct, fully reviewed original reports. Missing observations are omitted, not zeroes. Timing, volume, comparisons, publisher posts and audience reactions do not enter the calculation. Use `review: "automatic"` for unverified automatic transcription alone, with no `signals`.

For example, 4 wording points, 18 framing points and no source concerns across four reports rated on all measures give deductions of 1, 4.5 and 0. The resulting 4.5 rounds to **5/10**. Review the linked evidence and sample sizes under `outlets/<id>/#grade` before interpreting a difference, especially at the two-report minimum.

## Audience discussions

In `data/audience.json`, each reaction has a stable `id`, `subject`, direct public `url`, `date`, `platform`, paraphrased `observation`, supporting or contrary `context`, and `access` limits. Mark estimated days with `inferred: true`. Never put handles in visible copy. These are examples and follow-ups, not a count of independent people.

Use `subjects` for discussion labels and kinds (`cross`, `program`, `outlet`). Optionally list actual outlet IDs in `outlets` when a discussion names them. Use `references` for labeled links. A reaction’s optional `coverage` points to a related source; it can exist outside the news sample. An exact match to a Liang item links to that record. Additional `checks` are independent context and **do not** associate a reaction with the outlets they cite. Keep unmatched and cross-outlet responses on the audience page rather than creating outlet records.

## Publish

Use GitHub Pages with **GitHub Actions** as the source. The **Publish media tracker** workflow runs manually on `main` only, after editorial approval. It tests and validates the records before uploading the static site. Verify the deployed revision, outlet deep links, comparison links and mobile controls at the project path after a release.
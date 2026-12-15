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

## Update the evidence

`data/edition.json` holds the review date (`through`, YYYY-MM-DD). This bounds the sample, not a claim of end-of-day completeness. Apart from `data/audience.json`, other JSON files under `data/` hold `outlets` arrays. They are public, including fields not shown on screen. Never commit private research notes. Check every publisher link, byline, date, quote attribution and access limitation before publishing. Keep existing IDs stable.

- An outlet has `id`, `name`, `country`, `medium`, `scope`, `audit`, `items`, `comparisons` and optional search `aliases`. Keep national, local affiliate and syndicated work distinct. Record search limits in `audit`.
- An item has an outlet-prefixed `id`, `case` (`liang`, `milwaukee` or `floyd`), `date`, `title`, `url`, `format`, `access` and `observation`. Use the publisher’s calendar date, and add `time` only with a verified ISO offset. Add `by`, `words`, `voices`, `visuals` and `clip` (`url`, `label`) where supported. Distinguish what was read, heard or viewed. Link to authorized sources rather than copying media.
- Use `dateBasis` to distinguish copies, indexed versions, broadcasts and uploads. Document any time-zone conversion in the source or outlet note. A credited full copy can count once for its authoring newsroom; a wire pickup at another outlet records distribution only. List opinion and social material separately from news timing.
- Use `sampled: true` only for actual muted video checks. Give the player, cues and limits in `access` and `visuals`. A transcript, still image, upload time or listing alone does not establish what was shown or when it aired.
- `desk` preserves an outlet’s more specific edition or medium. Add supporting `links` (a list of `label` and `url` objects) to the outlet, item or comparison instead of putting URLs in the prose. Only the main item URLs count toward news source totals.
- For a transcript covering more than one case, identify each exchange with a distinct `passage` label. Use the same outlet, source URL, publication date and time, and a different case and item ID per passage. One episode can mix formats, such as a panel and a news brief. It counts once. Group multiple exchanges about the same case into a single item.
- For Liang items, set `review` using the classifications in [the model](scripts/model.mjs). Reserve `full` for complete original news reporting. In `reports`, record `attack` and/or `death` as the dates of the earliest verified versions explicitly reporting each fact. Use the update date if that is the first version that documents it. Omit unverified milestones, not just times. Do not infer a death report from the publication date.
- Optional `signals` map `wording`, `framing` and `voices` to `[rating, reason]` pairs, for example `[1, "The presenter did not qualify a disputed assertion until the closing exchange."]`. Use 0 for no issue seen, 1 for a qualified concern and 2 for a clear issue. Omit unknowns. Never rate excerpts, paywalls, opinion, duplicates, republished material or social posts. Check for multiple URLs carrying the same work.
- A comparison lists at least two `ids` from one outlet, plus `analysis` and `limit`. Include Liang and another case by default. Set `kind: "within"` only to contrast distinct Liang pieces; these are counted separately. Account for different facts, dates and genres.

The index requires at least two distinct ratings **per measure**. Average each measure’s ratings, average the three means, multiply by 50 and round once. No timing, volume, missing item, comparison or reaction changes the result. Use `review: "automatic"` for unverified automatic transcription alone, with no `signals`. Review the generated methodology page and the per-item reasons alongside the number. The directory defaults to the largest rated samples, not the highest scores.

## Audience discussions

In `data/audience.json`, each reaction has a stable `id`, `subject`, direct public `url`, `date`, `platform`, paraphrased `observation`, supporting or contrary `context`, and `access` limits. Mark estimated days with `inferred: true`. Never put handles in visible copy. These are examples and follow-ups, not a count of independent people.

Use `subjects` for discussion labels and kinds (`cross`, `program`, `outlet`). Optionally list actual outlet IDs in `outlets` when a discussion names them. Use `references` for labeled links. A reaction’s optional `coverage` points to a related source; it can exist outside the news sample. An exact match to a Liang item links to that record. Additional `checks` are independent context and **do not** associate a reaction with the outlets they cite. Keep unmatched and cross-outlet responses on the audience page rather than creating outlet records.

## Publish

Use GitHub Pages with **GitHub Actions** as the source. The **Publish media tracker** workflow runs manually on `main` only, after editorial approval. It tests and validates the records before uploading the static site. Verify the deployed revision, outlet deep links, comparison links and mobile controls at the project path after a release.
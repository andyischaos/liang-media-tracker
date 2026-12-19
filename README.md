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

The directory’s **Sort by** control works on phones and desktops. Table headings also toggle ascending and descending order. The default is the largest samples of fully reviewed original reports. `?sort=high` shows the fairest samples first; `?sort=low` shows the most concerns first. Missing dates and grades always sort last. Flags and text identify the newsroom’s country or territory, not the subject of an article. To add a new country or spelling, extend the newsroom bases in `scripts/model.mjs`.

## Update the evidence

`data/edition.json` holds the base date (`through`, YYYY-MM-DD), eight-claim review date (`supplement`), case-specific index review date (`assessed`) and main cutoff (`asOf`, ISO timestamp with New York offset). A refresh is not a new search of every archive. Mark individually added or rechecked items with `reviewed` on the edition date; preserve the original publication `date` and `time`. Timestamps are checked against the cutoff as instants. For day-only items on the cutoff date verify availability by that time and explain the evidence. `sources/?evidence=refreshed` shows entries checked for that edition.

If a specific article was published by the main cutoff but the version reviewed was revised just afterward, set `followUp: {revised, asOf}` on that item. Use the actual revision and separate check times in Eastern time on the review date. For an explicitly scoped press recheck, record `pressAsOf` in the edition and `followUp: {asOf}` with that same cutoff on each newly published item. Do not extend the main cutoff or backdate later text. Retire these exceptions when a new main cutoff includes the material.

Apart from `edition.json`, `reviews.json`, `claims.json`, `evenings.json`, `print.json` and `audience.json`, JSON files under `data/` hold `outlets` arrays. They are public, including fields not shown on screen. Never commit private research notes. Check every publisher link, byline, date, quote attribution and access limitation before publishing. Keep existing IDs stable and append new comparisons so previous links keep working.

The eight-claim review in `data/claims.json` preserves the original `tweet` URL and claim numbers. Each record needs a short `topic`, `claim`, `finding`, `context`, `limit`, external `links` and local `related` item references (`id`, `label`, optional `comparison` number). An optional `sequence` lists evidence in order with `label`, `url` and `note`. `outlets` names the subjects whose grades to show, defaulting to the first related item’s newsroom. The `contrast` on claim 4 includes an `overview` and linked notes on the Times and Post. Each point may link to `responseIds` from either outlet’s audience review. Front pages are priority evidence, not extra reports. The reader’s post and third-party audits are leads, not grade inputs or report dates.

`data/evenings.json` is the dated national evening check for claim 3. Keep one ABC, CBS and NBC entry, in that order, for each New York program date from Nov 25 to Dec 6. A `first-located` row must link to an actual national broadcast record for that network and date. Captions, replay links and missing editions never add news items, ratings or reporting milestones.

`data/print.json` documents the Times/Post comparison on claim 4, including any separate print `asOf` cutoff. Keep one issue per date, beginning with the pre-attack Nov 25 issue. From Nov 26 onward record both the Times A1 visual/text check (`a1`, `a1Match`, `a1Note` for a match) and the Post cover (`cover`, `coverTopic` for a lead, null otherwise). Use `coverReferral` and `coverImage` for a referral without a lead. Each front counts at most once. Keep online link inventories separate from print and use `linksLabel` on a contrast point to collapse a long collection of dated citations.

`inside.status` refers only to the reader-uploaded Times issue, not the publisher’s A1. Keep `no-match` with its issue link distinct from `unavailable`. For `located` pages record the printed `folio`, one-based `pdfPage`, `firstSectionPages` and the direct viewer link (zero-based). Only `role: "news"` starts enter the placement counts. A `relatedId` links context without adding a report or a grade input.

- An outlet has `id`, `name`, `country`, `medium`, `scope`, `audit`, `items`, `comparisons` and optional search `aliases`. Keep national, local affiliate and syndicated work distinct. Record search limits in `audit`.
- An item has an outlet-prefixed `id`, `case` (`liang`, `milwaukee` or `floyd`), `date`, `title`, `url`, `format`, `access` and `observation`. Use the publisher’s calendar date, and add `time` only with a verified ISO offset. Add `by`, `words`, `voices`, `visuals` and `clip` (`url`, `label`) where supported. Distinguish what was read, heard or viewed. Link to authorized sources rather than copying media.
- Use `dateBasis` to distinguish copies, indexed versions, broadcasts and uploads. Document any time-zone conversion in the source or outlet note. A credited full copy can count once for its authoring newsroom; a wire pickup at another outlet records distribution only. List opinion and social material separately from news timing.
- The Sources filter describes the reviewed **item**, not the outlet. Program pages, broadcasts, uploads and listings default to `tv`, other pages to `article`. Set `material: "audio"` for radio or podcasts, or override with `article` or `tv` when necessary. A written Q&A is an article even if published by a radio program.
- For a verified podcast edition, use `material: "audio"` and `podcast: {show, basis, passage, check, url?}`. `passage` identifies a cue or exchange; `url` links to it, defaulting to the episode URL. Explain the guest’s claim and any pushback or omission in `check`. Use `by`, `voices`, `observation` and `access` for participants, context and listening limits. `basis` is `audio` (full listening), `transcript` (publisher transcript), `sample`, `automatic` or `listing`. Only the first two can qualify as `full` original reporting. An independently checked publisher description can be recorded under `podcast.description: {wording, label, url}` with a distinct corroborating publisher URL and a `versions` group. A description is not evidence of speech.
- Keep radio segments separate from podcast editions. Group a recut (`review: "duplicate"`) with its source and any promotional posts under `versions`. Use `sources/?event=liang&evidence=podcast` for Liang episodes and `?evidence=radio` for radio-only segments. `?evidence=audio` still includes both. A cross-share is not another episode.
- Record feed searches under an outlet’s `programChecks` (`show`, `passage`, `check`, `limit`, source `ids` and `links`). Use an empty `ids` array when the evidence is only a feed or an unrelated listing. Counts of titles and descriptions are not listens or case matches. Use `editionChecks` for matched broadcasts: `program`, `slot`, `limit` and two distinct sources `first` and `second`, each with `label`, `url` and `record`. Neither kind of check adds news items.
- Use `documentTitle` only for a verified, complete browser title that differs from the on-page headline. Keep the visible headline in `title`, describe exactly which fields were checked, supply corroborating `links` and group this `partial` record with the full original report. A URL slug or a search result is not enough.
- For a newsroom’s own social post, set `review` and `dateBasis` to `social`, add `platform`, and omit `signals` and `reports`. Keep the original caption separate from later statements. Use `change` (`update`, `correction`, `clarification` or `removal`) when the source documents a change. Reuse existing item IDs when a different share URL points to the same post.
- For a documented removal, keep the original URL for identification, describe its status in `unavailable`, and put an accessible source for the missing material first in `links`. The public link label warns that the original no longer works.
- Use `sampled: true` only when frames were actually checked. Give the player, cues and limits (including muted playback) in `access` and `visuals`. A transcript, upload time or listing alone does not establish what was shown or when it aired.
- `desk` preserves an outlet’s more specific edition or medium. Add supporting `links` (a list of `label` and `url` objects) to the outlet, item or comparison instead of putting URLs in the prose. Only the main item URLs count toward news source totals.
- For a transcript covering more than one case, identify each exchange with a distinct `passage` label. Use the same outlet, source URL, publication date and time, and a different case and item ID per passage. One episode can mix formats, such as a panel and a news brief. It counts once. Group multiple exchanges about the same case into a single item.
- For Liang items, set `review` using the classifications in [the model](scripts/model.mjs). Reserve `full` for complete original news reporting. In `reports`, record `attack` and/or `death` as the dates of the earliest verified versions explicitly reporting each fact. Use the update date if that is the first version that documents it. Omit unverified milestones, not just times. Do not infer a death report from the publication date.
- Optional `signals` are older general editorial notes, **not inputs to Liang’s Index**. They map `wording`, `framing` and `voices` to `[rating, reason]` with 0 for no issue seen, 1 for a qualified concern and 2 for a clear concern. Omit unknowns. Keep these notes on complete original reports only. Their links and the `?evidence=rated` filter are preserved.
- A comparison lists at least two `ids` from one outlet, plus `analysis` and `limit`. Include Liang and another case by default. Set `kind: "within"` only to contrast distinct Liang pieces; these are counted separately. Account for different facts, dates and genres.

## Liang’s Index

The **integer grade from 1 to 5** examines evidence of anti-East Asian bias in how the outlet presented Liang’s case, not the outlet’s overall reliability, anyone’s intent or the motive for the attack. Higher means fairer treatment in the sample. These are fresh assessments from the evidence, not rounded earlier grades.

Keep one entry per outlet in `data/reviews.json` → `reviews`. Each has `id`, `reviewedIds` (all evaluated Liang items), `harm` (recognition of harm, dignity and agency), `voice` (family, advocates and East Asian community experience), `scrutiny` (even-handed testing of claims and accountability), `limit` and optionally `summary`. Each judgment is `null` for unknown, or `{score, reason, ids, counter?}`. Link same-outlet source IDs. A comparable case can supply context outside `reviewedIds` but never counts as a Liang report. Set `incidental: true` for passing mentions within otherwise fully reviewed work. State relevant counterevidence and access limits. Use these anchors consistently:

- **0**: severe explicit derogation, blame or dismissal, or repeated substantiated material adverse treatment.
- **1**: a material problem shapes the broader account, or lesser concerns recur.
- **2**: basic fair or mixed handling, with limited or uneven support.
- **3**: sustained, specific care on that question across at least two independent reports.

An original-report grade needs all three judgments and at least one independent `full` Liang report in `reviewedIds`. Do not substitute zero for unknown. Caption-only, opinion, partial, duplicated, joint, syndicated, audience and automatically transcribed material cannot qualify as an independent original. A corroborated publisher caption can inform a judgment of presentation. Group versions of the same work under `versions: [{ids, note, links?}]`. Include any correction, note what was verified, and supply independent corroborating links for a single post. Related versions count together; a correction can mitigate an earlier problem, not erase it.

**One original reviewed** is a real grade with a limited-coverage penalty. Each judgment must cite the original and can earn at most 2. Cap the starting grade at 2 **before** subtracting for direct findings. A single original with a direct finding therefore gets 1. This measures the limited verified sample, not an assumption that no other reporting exists.

### Evidence without a full original

Keep `harm`, `voice` and `scrutiny` null and do not award action points. Do not invent reports or use failed requests, subscription prompts, audience criticism or missing search results as negative evidence.

**Presentation only** uses `review.presentations`, one example per distinct verified work. Give each an `id` in `reviewedIds`, a `type` and a `development`. For a substantive `news` excerpt, explain the visible `violence` and/or `response` (family or community concerns, safety or accountability) in the text itself. A social caption must be tied to its source in `versions`. For `listing`, `pickup`, `discussion`, `screen` or `opinion`, supply a `note` describing what can actually be established. Use `screen` for a TV presentation with sampled frames and automatic speech notes. Neither automatic text nor an unverified spoken phrase qualifies as an original or substantiates a deduction.

Start at 2. Only separate newsroom excerpts, for different developments on different dates, showing both violence and response across them can start at 3. Other appearances cannot lift the grade. Apply the same direct and accuracy limits. A factual finding on the public text alone needs corroborating links; a signed column is not a news report and a guest’s position is not an outlet’s conclusion.

**Visibility only** gives 1 solely for a supported gap with zero verified Liang items. Use a single direct `coverage` finding with `ids: []`, the usual window, baseline, links, counterevidence and limits, and `inventory: {method, counterexample, sample, control, examples}`. Both windows require `label`, `from`, `through`, `days`, `urls`, `captions`, `matches` and publisher `links`. Cover every date starting with the attack for the sample, use an equal-length earlier control and cite each identifiable control in `examples`. The sample must have no identifiable match. A new verified Liang item disqualifies this path. Without this evidence and without verified material, show **No verified coverage**, not a numerical grade.

### Calculating the grade

Add the three judgments for up to 9 points. Three documented actions can add **one point each**. The following calendar day is inclusive, not a 24-hour interval. Missing evidence earns no point and is not a finding of silence or bias.

- **Attack by Nov 26** and **death by Dec 5**: use the earliest verified `reports.attack` and `reports.death` in the newsroom’s own reporting, not a page date before the fact was added. For a `partial` or `paywall` item, require `timingProof: {attack?: "reason", death?: "reason"}` explaining what the dated first-party preview establishes. A link or social post by itself, a listing without verified news, opinion, a duplicate and a wire pickup do not qualify. A credited copy can establish the authoring newsroom’s reporting, not that of the distributor. The directory’s first documented dates can include pickups.
- **Public accountability**: every review has `accountability: {kind, ids, reason, limit?, contextIds?, links?}`. Use `question` for challenging an official, `records` or `field` for independently testing an official claim or response, `request` for a specific demand put to the responsible office with a response or documented outstanding request. Cite reviewed original Liang news in `ids` and give a `limit` on what it shows. Keep related clips and other context in `contextIds`. Reporting a challenge from someone else does not establish that the reporter asked the question. A quotation, routine inquiry, commentary or amplification alone does not qualify. Use `unverified` with a reason and the relevant checked IDs (empty for a gap) when no qualifying example is established.
- `visibility: {ids, reason, links?}` describes where and how prominently the newsroom covered Liang. Cite the checked material; only an empty sample can have no IDs. It earns no separate volume point. A claim of a consequential omission needs a documented comparison as described below.

| Total points | 0–4 | 5–6 | 7–8 | 9–12 |
| --- | --- | --- | --- | --- |
| Starting grade | 1 | 2 | 3 | 4 |

Do not store a total, grade, rank, ceiling or target in a review. There is no curve, quota, rounding or per-outlet adjustment.

### Evidence for high grades

For **4 or 5**, require at least three distinct originals plus both of these in `review.breadth`. Otherwise the maximum is 3. Limited evidence is not a finding of bias.

- `developments: [{date, label, id}]`: at least two distinct, dated developments covered by different original works. Use the development date, not a repost date. Merely running two stories does not qualify.
- `challenge: {objection, ids, answer, counterIds, status, links?}`: the strongest credible objection, its source IDs, and the answer with counterevidence including an original report. The status is `open` if a consequential qualification remains on the handling, otherwise `resolved`. Cite external discussion as context, never votes.

A **5** requires all nine judgment points, public accountability, at least one prompt milestone, no material findings, all the checks above, at least four originals, a resolved challenge and both checks below. Omit a check when the evidence is missing; never invent a match.

- `comparison: {number, note}` identifies a one-based same-outlet cross-case comparison and explains which aspect can fairly be compared. A different case elsewhere in the archive is not sufficient.
- `presentation: {ids, note}` links two verified presentations including an original: another format or a separately checked edition of the same work. Explain the contrast. Two unrelated articles of the same format do not suffice.

### Material findings

Every review has a `findings` array (empty if none qualify). Count one recurring problem only once across categories, editions or days. Each finding needs a stable `id`, `kind` (`wording`, `framing`, `coverage`), `title`, `reason`, `counter`, same-outlet primary `ids` and any supporting `contextIds` or external `links`. Do not use the same primary work in more than one finding. `screen` records other objections considered and why they do not qualify.

Each finding, even at an ungraded outlet, needs one `impact` and an `impactReason` explaining the specific effect. Use `direct` for material softening, reversing agency, documented visibility gaps, misrepresenting a concrete community demand or an unsupported insinuation used against Liang or advocates. Subtract one grade per independent direct finding, down to 1. **Any direct finding also sets a hard cap of 2/5**, including one corroborated alert. Always display the cap, even when the result was already 1 or 2.

Use `accuracy` for narrower factual or contextual problems such as wrong roles, legal limits or official responses without minimization. One accuracy finding caps the grade at 4, two at 3, three or more at 2. Use the lowest applicable result; never subtract for accuracy or raise a lower grade to its ceiling. For example, starting at 4 with one direct and two accuracy findings gives 3 after subtraction, 2 under the direct cap and a separate accuracy limit of 3. The final grade is 2.

The broader judgments do not automatically drop for every accuracy problem. Read the entire alert or headline and available context. Distinguish a newsroom’s assertion from a guest’s view, an investigation of motive or a report of disagreement. A `coverage` finding must include a checked `window`, a comparable `baseline` and source links documenting both. Missing search hits, archive gaps or an audience allegation are not evidence of omission. No points are assigned for volume, reputation, demographic labels, legal classification, political views, outrage or punishment demands.

Use `outlets/<id>/#grade` for the score, `#actions` for timing and accountability, `#challenge` for high-grade evidence and `#findings` for specific issues. The `claims/#grades` overview derives subjects from the numbered claims, not their citations or the other paper in the print comparison. Directory filters include `?evidence=originals`, `single`, `presentation`, `visibility`, `prompt-attack`, `prompt-death`, `accountability`, `direct`, `accuracy`, `challenge`, `evidence-limit` and `limited`. The `?evidence=sample` and `?evidence=basis` source filters distinguish original reports from cited evidence.

The download includes `indexMethod`, source-linked `reviews` and generated `indexResults` with `assessment`, qualifying report IDs and counts, `presentationIds`, `distinctNewsDevelopments`, `judgmentPoints`, `actions` and `actionPoints`, `totalPoints`, `startingGrade`, `sampleCeiling`, `findingCount`, `directCount`, `afterDirect`, `directCeiling`, `accuracyCount`, `accuracyCeiling`, `checks`, any applied `evidenceCeiling` and integer `grade`. Filter by `assessment` before comparing scopes. Presentation and visibility grades have zero full reports and null points; visibility has no starting grade. For ungraded records, points, grade steps, ceilings and the grade are `null`; documented actions and findings remain visible.

## Audience discussions

In `data/audience.json`, each reaction has a stable `id`, `subject`, direct public `url`, `date`, `platform`, paraphrased `observation`, supporting or contrary `context`, and `access` limits. Mark estimated days with `inferred: true`. The latest YouTube comments use the approximate Pacific day from displayed ages, not the upload timestamp. X, Bluesky and Reddit dates use New York time. Never put handles in visible copy. Keep independent hosts and local stations separate from the national networks. These are examples and follow-ups, not a count of independent people.

Use `subjects` for discussion labels and kinds (`cross`, `program`, `outlet`). Optionally list actual outlet IDs in `outlets` when a discussion names them. Use `references` for labeled links. A reaction’s optional `coverage` points to a related source; it can exist outside the news sample. An exact match to a Liang item links to that record. Additional `checks` (references) and `checkIds` (item IDs) are independent context and **do not** associate a reaction with the outlets they cite. Keep unmatched and cross-outlet responses on the audience page rather than creating outlet records.

## Publish

Use GitHub Pages with **GitHub Actions** as the source. The **Publish media tracker** workflow runs manually on `main` only, after editorial approval. It tests and validates the records before uploading the static site. Verify the deployed revision, outlet deep links, comparison links and mobile controls at the project path after a release.
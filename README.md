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

`data/edition.json` holds the base date (`through`, YYYY-MM-DD), coverage analysis date (`supplement`), index review date (`assessed`) and main cutoff (`asOf`, ISO timestamp with New York offset). A refresh is not a new search of every archive. Mark individually added or rechecked items with `reviewed` on the edition date; preserve the original publication `date` and `time`. Timestamps are checked against the cutoff as instants. For day-only items on the cutoff date verify availability by that time and explain the evidence. `sources/?evidence=refreshed` shows entries checked for that edition.

If a specific article was published by the main cutoff but the version reviewed was revised just afterward, set `followUp: {revised, asOf}` on that item. Use the actual revision and separate check times in Eastern time on the review date. For an explicitly scoped press recheck, record `pressAsOf` in the edition and `followUp: {asOf}` with that same cutoff on each newly published item. Do not extend the main cutoff or backdate later text. Retire these exceptions when a new main cutoff includes the material.

Apart from `edition.json`, `reviews.json`, `claims.json`, `evenings.json`, `print.json` and `audience.json`, JSON files under `data/` hold `outlets` arrays. They are public, including fields not shown on screen. Never commit private research notes. Check every publisher link, byline, date, quote attribution and access limitation before publishing. Keep existing IDs stable and append new comparisons so previous links keep working.

`data/claims.json` contains the source-led `analysis` published at `claims/`. Each topic has a stable descriptive `id`, `section` and `topic`. Link to `claims/#<id>`; the page groups related topics regardless of their position. Document the `finding`, `context`, `limit`, external `links` and local `related` item references (`id`, `label`, optional `comparison` number). A `sequence` can list dated evidence with `label`, `url` and `note`. An optional `response` links to a separate audience entry.

`data/evenings.json` supplies the `evening-news` log. Keep one ABC, CBS and NBC entry, in that order, for each New York program date from Nov 25 to Dec 6. A `first-located` row must link to an actual national broadcast record for that network and date. Captions, replay links and missing editions never add news items, ratings or reporting milestones.

The `times-post` topic uses a `contrast` with the peer `outlet`, an `overview`, linked `observations` and a `limit`. Each observation can cite `responseIds` from either outlet’s audience review. Use `linksLabel` to collapse a long collection of citations. Keep online link inventories separate from print.

`data/print.json` documents the matched print issues, including any separate `asOf` cutoff. Keep one issue per date, beginning with the pre-attack Nov 25 issue. From Nov 26 onward record both the Times A1 visual/text check (`a1`, `a1Match`, `a1Note` for a match) and the Post cover (`cover`, `coverTopic` for a lead, null otherwise). Use `coverReferral` and `coverImage` for a referral without a lead. Each front counts at most once. Placement is not an additional news report.

`inside.status` refers only to the reader-uploaded Times issue, not the publisher’s A1. Keep `no-match` with its issue link distinct from `unavailable`. For `located` pages record the printed `folio`, one-based `pdfPage`, `firstSectionPages` and the direct viewer link (zero-based). Only `role: "news"` starts enter the placement counts. A `relatedId` links context without adding a report or a grade input.

- An outlet has `id`, `name`, `country`, `medium`, `scope`, `audit`, `items`, `comparisons` and optional search `aliases`. Keep national, local affiliate and syndicated work distinct. Record search limits in `audit`.
- An item has an outlet-prefixed `id`, `case` (`liang`, `milwaukee` or `floyd`), `date`, `title`, `url`, `format`, `access` and `observation`. Use the publisher’s calendar date, and add `time` only with a verified ISO offset. Add `by`, `words`, `voices`, `visuals` and `clip` (`url`, `label`) where supported. Distinguish what was read, heard or viewed. Link to authorized sources rather than copying media.
- Use `dateBasis` to distinguish copies, indexed versions, broadcasts and uploads. Document any time-zone conversion in the source or outlet note. A credited full copy can count once for its authoring newsroom; a wire pickup at another outlet records distribution only. List opinion and social material separately from news timing.
- The Sources filter describes the reviewed **item**, not the outlet. Program pages, broadcasts, uploads and listings default to `tv`, other pages to `article`. Set `material: "audio"` for radio or podcasts, or override with `article` or `tv` when necessary. A written Q&A is an article even if published by a radio program.
- For a verified podcast edition, use `material: "audio"` and `podcast: {show, basis, passage, check, url?}`. `passage` identifies a cue or exchange; `url` links to it, defaulting to the episode URL. Explain the guest’s claim and any pushback or omission in `check`. Use `by`, `voices`, `observation` and `access` for participants, context and listening limits. `basis` is `audio` (full listening), `transcript` (publisher transcript), `sample`, `automatic` or `listing`. Only the first two can qualify as `full` original reporting. An independently checked publisher description can be recorded under `podcast.description: {wording, label, url}` with a distinct corroborating publisher URL and a `versions` group. A description is not evidence of speech.
- Publish each episode once in the originating outlet’s dated coverage. Link to `outlets/<id>/#<item-id>` for its passage, participants and review limits. The episode count under **Liang items** is part of the total, not additional reporting. Group a recut (`review: "duplicate"`) with its radio source and any promotional posts under `versions`. In Sources, `sources/?event=liang&evidence=podcast` filters for Liang episodes, `?evidence=radio` for radio-only segments, and `?evidence=audio` includes both. A cross-share is not another episode.
- Record feed searches under an outlet’s `programChecks` (`show`, `passage`, `check`, `limit`, source `ids` and `links`). Use an empty `ids` array when the evidence is only a feed or an unrelated listing. Counts of titles and descriptions are not listens or case matches. Use `editionChecks` for matched broadcasts: `program`, `slot`, `limit` and two distinct sources `first` and `second`, each with `label`, `url` and `record`. Neither kind of check adds news items.
- Use `documentTitle` only for a verified, complete browser title that differs from the on-page headline. Keep the visible headline in `title`, describe exactly which fields were checked, supply corroborating `links` and group this `partial` record with the full original report. A URL slug or a search result is not enough.
- For a newsroom’s own social post, set `review` and `dateBasis` to `social`, add `platform`, and omit `signals` and `reports`. Keep the original caption separate from later statements. Use `change` (`update`, `correction`, `clarification` or `removal`) when the source documents a change. Reuse existing item IDs when a different share URL points to the same post.
- For a documented removal, keep the original URL for identification, describe its status in `unavailable`, and put an accessible source for the missing material first in `links`. The public link label warns that the original no longer works.
- Use `sampled: true` only when frames were actually checked. Give the player, cues and limits (including muted playback) in `access` and `visuals`. A transcript, upload time or listing alone does not establish what was shown or when it aired.
- `desk` preserves an outlet’s more specific edition or medium. Add supporting `links` (a list of `label` and `url` objects) to the outlet, item or comparison instead of putting URLs in the prose. Only the main item URLs count toward news source totals.
- For a transcript covering more than one case, identify each exchange with a distinct `passage` label. Use the same outlet, source URL, publication date and time, and a different case and item ID per passage. One episode can mix formats, such as a panel and a news brief. It counts once. Group multiple exchanges about the same case into a single item.
- For Liang items, set `review` using the classifications in [the model](scripts/model.mjs). Reserve `full` for complete original news reporting. In `reports`, record `attack` and/or `death` as the dates of the earliest verified versions explicitly reporting each fact. Use the update date if that is the first version that documents it. Omit unverified milestones, not just times. Do not infer a death report from the publication date.
- Optional `signals` describe general editorial concerns in a complete original report. They are separate from Liang’s Index. Give each observed aspect (`wording`, `framing` or `voices`) a reason; omit unknowns. Find these notes at `sources/?evidence=rated`.
- A comparison lists at least two `ids` from one outlet, plus `analysis` and `limit`. Include Liang and another case by default. Set `kind: "within"` only to contrast distinct Liang pieces; these are counted separately. Account for different facts, dates and genres.

## Liang’s Index

Liang’s Index examines signs of anti-East Asian bias in how a newsroom covered this case. A higher **whole-number grade from 1 to 5** means stronger evidence of fair treatment in the sample. It is an AI-assisted editorial judgment, not a measurement of intent, criminal motive or an outlet’s overall reliability.

Keep one entry per outlet in `data/reviews.json` → `reviews`. Each has `id`, `reviewedIds` (all evaluated Liang items), `harm` (recognition of harm, dignity and agency), `voice` (family, advocates and East Asian community experience), `scrutiny` (even-handed testing of claims and accountability), `limit` and optionally `summary`. Each judgment needs a reason, same-outlet source IDs and relevant counterevidence. Use `null` for unknown. A comparable case can supply context outside `reviewedIds` but never counts as a Liang report. Set `incidental: true` for passing mentions within otherwise fully reviewed work.

An original-report assessment needs a complete independent news report and support for each judgment. Where the label says **One original reviewed**, every judgment cites that work. A narrow sample limits the grade because it cannot demonstrate sustained care. It does not prove the newsroom published nothing else.

Caption-only, opinion, partial, duplicated, joint, syndicated, audience and automatically transcribed material cannot qualify as independent originals. A corroborated publisher caption can inform a judgment of presentation. Group versions of the same work under `versions: [{ids, note, links?}]`. Include any correction, note what was verified, and supply independent corroborating links for a stand-alone post. Related versions count together; a correction can mitigate an earlier problem without erasing it.

### Evidence without a full original

Keep `harm`, `voice` and `scrutiny` null. Do not infer treatment in inaccessible material or use failed requests, subscription prompts, audience criticism or missing search results as negative evidence.

**Presentation only** uses `review.presentations`, one example per distinct verified work. Give each an `id` in `reviewedIds`, a `type` and a `development`. For a substantive `news` excerpt, explain the visible `violence` and/or `response` (family or community concerns, safety or accountability) in the text itself. Tie a social caption to its source in `versions`. For `listing`, `pickup`, `discussion`, `screen` or `opinion`, supply a `note` describing what can actually be established. Use `screen` for a TV presentation with sampled frames and automatic speech notes. Unverified speech cannot substantiate a finding.

Separate newsroom excerpts covering different developments can show both the violence and the response. A factual finding on public text needs corroborating links. A signed column is not a news report and a guest’s position is not an outlet’s conclusion.

**Visibility only** concerns a demonstrated gap in a specific publisher index. Document a `coverage` finding with `ids: []`, the window, baseline, links, counterevidence and limits, and `inventory: {method, counterexample, sample, control, examples}`. Both windows require `label`, `from`, `through`, `days`, `urls`, `captions`, `matches` and publisher `links`. Cover every date starting with the attack for the sample, use an equal-length earlier control and cite each identifiable control in `examples`. A verified Liang item disqualifies this path. Without verified material or a demonstrated gap, show **No verified coverage**, not a numerical grade.

### Reporting and accountability

- **Timing**: use the earliest verified `reports.attack` and `reports.death` in the newsroom’s own reporting, not a page date before the fact was added. For a `partial` or `paywall` item, require `timingProof: {attack?: "reason", death?: "reason"}` explaining what the dated first-party preview establishes. A link or social post by itself, a listing without verified news, opinion, a duplicate and a wire pickup do not establish staff reporting. A credited copy can establish the authoring newsroom’s reporting, not that of the distributor. The directory’s first documented dates can include pickups.
- **Public accountability**: every review has `accountability: {kind, ids, reason, limit?, contextIds?, links?}`. Use `question` for challenging an official, `records` or `field` for independently testing an official claim or response, `request` for a specific demand put to the responsible office with a response or documented outstanding request. Cite reviewed original Liang news in `ids` and give a `limit` on what it shows. Keep related clips and other context in `contextIds`. Reporting a challenge from someone else does not establish that the reporter asked the question. A quotation, routine inquiry, commentary or amplification alone does not qualify. Use `unverified` with a reason and the relevant checked IDs (empty for a gap) when no qualifying example is established.
- `visibility: {ids, reason, links?}` describes where and how prominently the newsroom covered Liang. Cite the checked material; only an empty sample can have no IDs. A consequential omission needs a documented comparison as described below.

### Evidence across the sample

Stronger judgments need evidence of consistent reporting across developments, including serious objections and contrary evidence. Record these checks in `review.breadth`. Never invent a match.

- `developments: [{date, label, id}]`: distinct developments covered by different original works. Use the development date, not a repost date.
- `challenge: {objection, ids, answer, counterIds, status, links?}`: the strongest credible objection, its source IDs, and the answer with counterevidence including an original report. The status is `open` if a consequential qualification remains on the handling, otherwise `resolved`. Cite external discussion as context, never votes.
- `comparison: {number, note}` identifies a one-based same-outlet cross-case comparison and explains which aspect can fairly be compared. A different case elsewhere in the archive is not sufficient.
- `presentation: {ids, note}` links two verified presentations including an original: another format or a separately checked edition of the same work. Explain the contrast. Two unrelated articles of the same format do not suffice.

### Material findings

Every review has a `findings` array (empty if none qualify). Count one recurring problem only once across categories, editions or days. Each finding needs a stable `id`, `kind` (`wording`, `framing`, `coverage`), `title`, `reason`, `counter`, same-outlet primary `ids` and any supporting `contextIds` or external `links`. Do not use the same primary work in more than one finding. `screen` records other objections considered and why they do not qualify.

Each finding needs an `impact` and an `impactReason` explaining the specific effect. Use `direct` for material softening, reversing agency, documented visibility gaps, misrepresenting a concrete community demand or an unsupported insinuation used against Liang or advocates. These problems strongly limit a grade even in otherwise extensive reporting. Use `accuracy` for narrower factual or contextual problems, such as misstating legal options without minimizing the attack.

Read the entire alert or headline and available context. Distinguish a newsroom’s assertion from a guest’s view, an investigation of motive or a report of disagreement. A `coverage` finding must include a checked `window`, a comparable `baseline` and source links documenting both. Missing search hits, archive gaps or an audience allegation are not evidence of omission.

### Reading the records and download

Use `outlets/<id>/#grade` for the grade, `#actions` for timing and accountability, `#challenge` for counterevidence and `#findings` for specific issues. Directory filters include `?evidence=originals`, `single`, `presentation`, `visibility`, `prompt-attack`, `prompt-death`, `accountability`, `direct`, `accuracy`, `challenge` and `limited`. The `?evidence=evidence-limit` filter finds records marked **One original reviewed** or **Small sample**. The `?evidence=sample` and `?evidence=basis` source filters distinguish original reports from cited evidence.

`data.json` is a public reading copy, not a build input. `indexMethod` describes the approach. Join `indexResults`, `reviews` and `outlets` by `id`. Each result has a `grade` (or `null`), `assessment` scope, `fullReports` count, `reportIds`, `presentationIds` and documented `actions`. Filter by scope before comparing grades. Reviews and individual editorial notes use qualitative descriptions and source-linked reasons. `analysis`, `eveningMatrix`, `printReview` and `reactions` provide context without adding news reports.

## Audience discussions

In `data/audience.json`, each reaction has a stable `id`, `subject`, direct public `url`, `date`, `platform`, paraphrased `observation`, supporting or contrary `context`, and `access` limits. Mark estimated days with `inferred: true`. The latest YouTube comments use the approximate Pacific day from displayed ages, not the upload timestamp. X, Bluesky and Reddit dates use New York time. Never put handles in visible copy. Keep independent hosts and local stations separate from the national networks. These are examples and follow-ups, not a count of independent people.

Use `subjects` for discussion labels and kinds (`cross`, `program`, `outlet`). Optionally list actual outlet IDs in `outlets` when a discussion names them. Use `references` for labeled links. A reaction’s optional `coverage` points to a related source; it can exist outside the news sample. An exact match to a Liang item links to that record. Additional `checks` (references) and `checkIds` (item IDs) are independent context and **do not** associate a reaction with the outlets they cite. Keep unmatched and cross-outlet responses on the audience page rather than creating outlet records.

## Publish

Use GitHub Pages with **GitHub Actions** as the source. The **Publish media tracker** workflow runs manually on `main` only, after editorial approval. It tests and validates the records before uploading the static site. Verify the deployed revision, outlet deep links, comparison links and mobile controls at the project path after a release.
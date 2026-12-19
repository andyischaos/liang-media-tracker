import { changes, compile, dateBases, daysAfter, discussions, editorialNotes, events, evidenceRules, findingKinds, indexMethod, judgments, levels, media, platforms, podcastEvidence, reviews, scopes, sourceKind } from "./model.mjs";

const repo = "https://github.com/andyischaos/liang-media-tracker";
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const longDate = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const editionDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const escapes = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const h = value => String(value).replace(/[&<>"']/g, char => escapes[char]);
const count = (n, unit) => `${n.toLocaleString("en-US")} ${unit}${n === 1 ? "" : "s"}`;
const date = (iso, short = false) => `<time datetime="${iso}">${(short ? shortDate : longDate).format(Date.parse(iso))}</time>`;
const reviewed = iso => `Reviewed <time datetime="${iso}">${editionDate.format(Date.parse(iso))}</time>`;
function cutoff(asOf, zone = "America/New_York") {
  const stamp = new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: zone,
  }).format(Date.parse(asOf));
  return `<time datetime="${asOf}">${stamp} ${zone === "America/New_York" ? "ET" : "PT"}</time>`;
}
function reviewDates({ through, supplement, assessed, asOf }) {
  if (asOf) return `Base: ${date(through, true)} · Main cutoff: ${cutoff(asOf)}, ${asOf.slice(0, 4)}`;
  if (!supplement) return reviewed(through);
  const latest = assessed ?? supplement;
  return `Base: ${date(through, true)} · Selected checks: ${date(latest, true)}, ${latest.slice(0, 4)}`;
}
const lag = days => days === 0 ? "Same day" : `${count(days, "day")} later`;
const out = (url, label) => `<a href="${h(url)}">${h(label)}<span class="external" aria-hidden="true">↗</span></a>`;
const arrow = `<span class="arrow" aria-hidden="true">→</span>`;
const pathFor = record => `outlets/${record.id}/`;
const searchText = record => h([record.name, ...(record.aliases ?? [])].join(" "));

function issue(record) {
  const params = new URLSearchParams({
    title: `${record ? `${record.name}: ` : ""}Correction or missing source`,
    body: `Outlet and item:\n${record?.name ?? ""}\n\nWhat should change?\n\n\nSource URL and publication date:\n\n\nPlease omit private information, minors’ identities and graphic media. This issue is public.`,
  });
  return `${repo}/issues/new?${h(params)}`;
}

function page({ title, description, section, root, edition, record, body, interactive = false }) {
  const nav = [["Coverage", ""], ["Sources", "sources/"], ["Compare", "compare/"], ["Audience", "audience/"], ["Method", "method/"]];
  if (edition.supplement) nav.splice(1, 0, ["Claims", "claims/"]);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${h(title)} · Liang’s Media Tracker</title>
  <meta name="description" content="${h(description)}">
  <meta name="theme-color" content="#faf8f1">
  <link rel="icon" type="image/svg+xml" href="${root}mark.svg">
  <link rel="stylesheet" href="${root}style.css">
  ${interactive ? `<script defer src="${root}filters.js"></script>` : ""}
</head>
<body id="top">
  <a class="skip" href="#content">Skip to content</a>
  <header class="masthead wrap">
    <a href="${root}" class="brand"><img src="${root}mark.svg" width="36" height="40" alt="">Liang’s Media Tracker</a>
    <nav aria-label="Main">${nav.map(([name, path]) =>
      `<a href="${root}${path}"${section === name ? ` aria-current="${record ? "location" : "page"}"` : ""}>${name}</a>`).join("")}</nav>
    <a class="correction" href="${issue(record)}">Corrections<span class="external" aria-hidden="true">↗</span></a>
  </header>
  <main id="content" class="wrap">${body}</main>
  <footer class="wrap">
    <div><strong>Liang’s Media Tracker</strong> · ${reviewDates(edition)}</div>
    <div class="footer-links">
      <a href="${root}data.json">Download data</a>
      ${out(repo, "GitHub")}
      <a href="${issue(record)}">Report an error<span class="external" aria-hidden="true">↗</span></a>
      <a href="#top">Back to top ↑</a>
    </div>
  </footer>
</body>
</html>`;
}

function select(name, label, options) {
  return `<label class="select${name === "sort" ? " sorting" : ""}"><span>${label}</span>
    <select name="${name}">${options.map(([value, text]) =>
      `<option value="${h(value)}">${h(text)}</option>`).join("")}</select></label>`;
}

function searchForm(label, controls, placeholder = "Search outlets") {
  return `<form id="filters" role="search" aria-label="Find ${label}" hidden>
    <label class="search">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      <input type="search" name="q" aria-label="${placeholder}" placeholder="${placeholder}" autocomplete="off">
    </label>
    ${controls}
  </form>`;
}

const columns = [
  { key: "outlet", label: "Outlet", asc: ["name", "Outlet A–Z"], desc: ["name-desc", "Outlet Z–A"] },
  { key: "country", label: "Country", asc: ["country", "Country A–Z"], desc: ["country-desc", "Country Z–A"] },
  { key: "attack", label: "Attack report", note: "From Nov 25", asc: ["attack", "Earliest attack report"], desc: ["attack-desc", "Latest attack report"] },
  { key: "death", label: "Death report", note: "From Dec 4", asc: ["death", "Earliest death report"], desc: ["death-desc", "Latest death report"] },
  { key: "items", label: "Liang items", asc: ["items-asc", "Fewest Liang items"], desc: ["items", "Most Liang items"] },
  { key: "score", label: "Liang’s Index", note: "1–5 · Higher is fairer", asc: ["low", "Grade · low first"], desc: ["high", "Grade · high first"] },
];

function column({ key, label, note, asc, desc }) {
  const title = `${label}${note ? `<small>${note}</small>` : ""}`;
  return `<th scope="col" data-key="${key}" data-asc="${asc[0]}" data-desc="${desc[0]}">
    <span class="sort-static">${title}</span>
    <button hidden type="button" data-label="${label}${note ? `, ${note}` : ""}"><span>${title}</span><span aria-hidden="true" class="direction">↕</span></button>
  </th>`;
}

function filters() {
  const choices = list => list.map(value => [value, value]);
  return searchForm("outlets", `
      <button class="refine" type="button" aria-expanded="false" aria-controls="options">Filters <span></span></button>
      <div id="options">
      ${select("medium", "Medium", [["", "All media"], ...choices(media)])}
      ${select("scope", "Scope", [["", "All regions"], ...choices(scopes)])}
      ${select("evidence", "Evidence available", [
        ["", "All records"], ["liang", "Liang items"], ["rated", "Grade available"], ["limited", "Graded with findings"],
        ["direct", "Direct finding · cap 2"], ["accuracy", "Accuracy or context"], ["accountability", "Public accountability"],
        ["originals", "Original reporting"], ["single", "One original reviewed"],
        ["presentation", "Presentation only"], ["visibility", "Visibility only"],
        ["prompt-attack", "Attack by Nov 26"], ["prompt-death", "Death by Dec 5"],
        ["challenge", "High-grade checks"], ["evidence-limit", "Evidence limits grade"], ["sparse", "Not graded"],
        ["cross", "Across cases"], ["within", "Within Liang"], ["podcast", "Podcasts"], ["social", "Publisher posts"], ["reactions", "Audience reactions"], ["gap", "No Liang item found"],
      ])}</div>
      ${select("sort", "Sort by", [["", "Largest sample"], ...columns.flatMap(col => [col.asc, col.desc])])}`);
}

function resultLine(total, unit, note) {
  return `<div class="results-line">
    <span id="total" role="status" data-unit="${unit}">${count(total, unit)}</span>
    ${unit === "outlet" ? `<a id="find-sources" class="text-link" href="sources/">Find guests &amp; clips ${arrow}</a>` : ""}
    <button type="reset" form="filters" hidden>Clear filters</button>
    <span class="note">${note}</span>
  </div>
  <p id="no-results" hidden>No matches. Try another search or clear the filters.</p>`;
}

function timing(first, detailed = false) {
  if (!first) return `<span class="missing">Not documented</span>`;
  const basis = dateBases[first.basis];
  const bounded = ["indexed", "update"].includes(first.basis);
  const label = bounded ? basis : [lag(first.days), basis].filter(Boolean).join(" · ");
  const content = `${bounded ? "By " : ""}${date(first.date, !detailed)}<small>${label}</small>`;
  return detailed ? `<a href="#${first.id}">${content}</a>` : content;
}

function gradeBand(value) {
  return value <= 2 ? "low" : value >= 4 ? "high" : "mid";
}

function sampleLabel(index) {
  if (index.presentation || index.inventory) return `${indexMethod.assessmentLabels[index.assessment]} · 0 full reports reviewed`;
  return index.count === 1 ? indexMethod.assessmentLabels.single : count(index.count, "full report");
}

function scopeNote(index) {
  if (index.presentation) return "We grade the public material linked here, not an unseen article or broadcast.";
  if (index.inventory) return "This grade concerns the checked publication index, not the contents of articles or the newsroom’s intent.";
  if (index.value === null) return "No grade is assigned. Gaps in access or verification do not show the newsroom ignored Liang.";
  return "Higher means fairer treatment of Liang and East Asian communities in this sample.";
}

function gradeLimit(index) {
  if (index.directCeiling) return `Direct finding · cap ${index.directCeiling}/5`;
  if (index.sampleCeiling) return `One original · cap ${index.sampleCeiling}/5`;
  return "";
}

function score({ index }) {
  const { value, totalPoints, startingGrade } = index;
  if (value === null) return `<div class="score"><span class="missing">${indexMethod.assessmentLabels[index.assessment]}</span>
    <small>${index.count ? sampleLabel(index) : "No grade"}</small></div>`;
  const limit = gradeLimit(index);
  const scope = totalPoints === null ? sampleLabel(index) : "higher is fairer in this sample";
  return `<div class="score grade-${gradeBand(value)}">
    <strong aria-hidden="true">${value}<span>/5</span></strong>
    <meter min="1" max="5" optimum="5" value="${value}" aria-label="Liang’s Index"
      aria-valuetext="${value} out of 5; ${scope}${limit ? `; ${limit}` : ""}"></meter>
    <small${totalPoints === null ? ` class="scope-label"` : ""}>${sampleLabel(index)}</small>
    ${totalPoints !== null ? `<small class="effect">${totalPoints}/12 points · start ${startingGrade}</small>` : ""}
    ${index.directCeiling ? `<small class="minimum">${limit}</small>` : ""}
  </div>`;
}

function findingLabel(index) {
  return [index.directCount && `${index.directCount} direct`, index.accuracyCount && `${index.accuracyCount} accuracy`]
    .filter(Boolean).join(" · ");
}

function meta(record) {
  return `${h(record.medium)} <span aria-hidden="true">·</span> ${h(record.scope)}`;
}

function locationLabel(record) {
  return `<span class="location"><span class="flag" aria-hidden="true">${record.flag}</span>${h(record.country)}</span>`;
}

function pairCounts(comparisons) {
  const within = comparisons.filter(pair => pair.kind === "within").length;
  const cross = comparisons.length - within;
  return [cross && `${cross} cross-case`, within && `${within} within Liang`].filter(Boolean).join(" · ");
}

function row(record) {
  const { index, attack, death, comparisons, reactions, liang } = record;
  const flags = [liang.length ? "liang" : "gap"];
  flags.push(index.value !== null ? "rated" : "sparse");
  flags.push(...new Set(comparisons.map(pair => pair.kind)));
  if (record.posts.length) flags.push("social");
  if (liang.some(item => item.podcast)) flags.push("podcast");
  if (index.value !== null && index.findings.length) flags.push("limited");
  if (index.directCount) flags.push("direct");
  if (index.count) flags.push("originals");
  if (index.sampleCeiling) flags.push("single");
  if (index.presentation) flags.push("presentation");
  if (index.inventory) flags.push("visibility");
  if (index.accuracyCount) flags.push("accuracy");
  if (index.actions?.accountability.confirmed) flags.push("accountability");
  if (index.actions?.attack?.prompt) flags.push("prompt-attack");
  if (index.actions?.death?.prompt) flags.push("prompt-death");
  if (index.breadth) flags.push("challenge");
  if (index.evidenceCeiling !== null || index.sampleCeiling) flags.push("evidence-limit");
  if (reactions.length) flags.push("reactions");
  return `<tr data-name="${searchText(record)}" data-medium="${record.medium}" data-scope="${record.scope}"
      data-outlet="${h(record.name)}" data-country="${h(record.country)}"
      data-evidence="${flags.join(" ")}" data-attack="${attack?.date ?? ""}" data-death="${death?.date ?? ""}"
      data-score="${index.value ?? ""}" data-assessment="${index.assessment}" data-items="${liang.length}">
    <th scope="row"><a href="${pathFor(record)}">${h(record.name)}</a>
      <small>${meta(record)}<span class="mobile-base"> · ${locationLabel(record)}</span></small></th>
    <td class="base">${locationLabel(record)}</td>
    <td><span class="cell-label">Attack report</span>${timing(attack)}</td>
    <td><span class="cell-label">Death report</span>${timing(death)}</td>
    <td class="amount"><span class="cell-label">Liang items</span><strong>${liang.length}</strong>
      <small>${[record.posts.length && count(record.posts.length, "post"), pairCounts(comparisons)].filter(Boolean).join(" · ")
        || count(record.sourceCount - liang.length, "other source")}</small></td>
    <td><span class="cell-label">Liang’s Index</span>${score(record)}
      ${index.sampleCeiling ? `<a class="finding-link" href="${pathFor(record)}#grade">Coverage cap ${index.sampleCeiling}/5 ${arrow}</a>` : ""}
      ${index.presentation ? `<a class="finding-link" href="${pathFor(record)}#presentation">Public evidence ${arrow}</a>` : ""}
      ${index.inventory ? `<a class="finding-link" href="${pathFor(record)}#inventory">Check the inventory ${arrow}</a>` : ""}
      ${index.findings.length ? `<a class="finding-link" href="${pathFor(record)}#findings">${findingLabel(index)} ${arrow}</a>` : ""}
      ${index.actions?.accountability.confirmed ? `<a class="finding-link support-link" href="${pathFor(record)}#accountability">Accountability ${arrow}</a>` : ""}
      ${index.breadth ? `<a class="finding-link support-link" href="${pathFor(record)}#challenge">${index.evidenceCeiling ? "Why not higher?" : "Evidence check"} ${arrow}</a>` : ""}
      ${index.count === 2 ? `<small class="minimum">Small sample</small>` : ""}</td>
    <td class="go">${arrow}</td>
  </tr>`;
}

function home(records, edition) {
  const items = records.reduce((n, outlet) => n + outlet.liang.length, 0);
  const rated = records.filter(outlet => outlet.index.value !== null).length;
  const scoped = records.filter(outlet => outlet.index.presentation || outlet.index.inventory).length;
  const podcasts = records.flatMap(record => record.liang.filter(item => item.podcast));
  return page({
    edition, title: "Who covered Liang?", section: "Coverage", root: "./", interactive: true,
    description: "Compare newsrooms’ coverage of Jacky Liang. Liang’s Index runs from 1 to 5. Any verified direct treatment finding or a sample of one original limits the grade to 2.",
    body: `<section class="intro" aria-labelledby="title">
      <div>
        <p class="eyebrow memorial">In memory of Jacky Jie Cai Liang</p>
        <h1 id="title">Who covered <em>Liang?</em></h1>
        <p class="deck">Compare ${count(items, "item")} on the Brooklyn subway attack and Liang’s death. <a class="text-link" href="method/#timeline">Case timeline ${arrow}</a></p>
      </div>
      <img class="illustration" src="press.svg" width="220" height="180" alt="">
      <aside class="primer">
        <h2><mark>Liang’s Index</mark> <span>1–5</span></h2>
        <p><span class="grade-key"><b class="grade-low">1 · More concerns</b><b class="grade-high">5 · Fairer</b></span>
          We check for anti-East Asian bias. <a href="method/#limits-on-grades">One direct finding</a> caps the grade at 2. So does <a href="method/#one-original">one reviewed original</a>, for a different reason.</p>
        <a class="text-link" href="method/#index">How we grade ${arrow}</a>
      </aside>
    </section>
    ${edition.supplement || podcasts.length ? `<aside class="follow-up" aria-label="Latest review">
      <span class="eyebrow">${edition.asOf ? `Main check · ${cutoff(edition.asOf)}` : `${date(edition.assessed ?? edition.supplement ?? edition.through, true)} follow-up`}</span>
      ${podcasts.length ? `<a href="sources/?event=liang&amp;evidence=podcast">Podcasts (${podcasts.length}) ${arrow}</a>` : ""}
      ${edition.supplement ? `<a href="claims/">Eight claims checked ${arrow}</a>` : ""}
      ${records.some(r => r.printComparison) ? `<a href="claims/#times-post">Times vs. Post ${arrow}</a>` : ""}
      <a href="audience/?platform=X">X criticism ${arrow}</a>
      <a href="sources/?evidence=social">Publisher posts ${arrow}</a>
    </aside>` : ""}
    <section aria-label="Coverage directory" class="directory">
      ${filters()}
      ${resultLine(records.length, "outlet", `<span id="rated">${rated}</span> graded · <a href="method/#limited"><span id="scoped">${scoped}</span> without a full review</a> · Earliest found`)}
      <table>
        <caption class="sr-only">Outlets, country or territory, earliest documented reports, item counts and Liang’s Index from 1 to 5. Higher grades mean fairer coverage in the sample. Open an outlet for its evidence.</caption>
        <thead><tr>${columns.map(column).join("")}<th scope="col"><span class="sr-only">Record</span></th></tr></thead>
        <tbody id="results">${records.map(row).join("")}</tbody>
      </table>
      <p class="footnote">For <a href="?evidence=originals">original reporting</a>, up to 9 judgment points and <a href="method/#actions">3 documented actions</a> set a starting grade. <a href="?evidence=direct">Direct findings</a> lower it and rule out grades above 2. Accuracy issues have separate limits. <a href="?evidence=single">One original reviewed</a> means limited verified reporting, not proof of silence. <a href="?evidence=presentation">Presentation only</a> and <a href="?evidence=visibility">visibility only</a> are narrower assessments, not grades of unseen reports. The attack was Nov 25 and the death Dec 4. Dates can include pickups; only a newsroom’s own reporting earns timing points. Item totals include previews, commentary and posts. Flags identify the newsroom’s location. <a href="method/#timing">Timing rules</a>.</p>
    </section>`,
  });
}

function itemDate(item) {
  const { time } = item;
  if (!time) return date(item.date);
  const offset = time.endsWith("Z") ? "" : time.slice(-6);
  return `<time datetime="${h(time)}">${longDate.format(Date.parse(item.date))} · ${time.slice(11, offset ? -6 : -1)} UTC${offset}</time>`;
}

function caseLabel(item) {
  if (item.case === "liang") return "Jacky Liang";
  return events[item.case].name;
}

function comparisonDate(item) {
  if (["indexed", "update"].includes(item.dateBasis)) return `${date(item.date)} · ${dateBases[item.dateBasis]}`;
  const event = item.case === "liang"
    ? ["death", "attack"].find(key => item.reports?.[key] === item.date)
    : item.case;
  const stamp = [date(item.date), dateBases[item.dateBasis]].filter(Boolean).join(" · ");
  if (!event) return stamp;
  const basis = { attack: "the attack", death: "Liang’s death", milwaukee: "the attack", floyd: "Floyd’s death" };
  const gap = daysAfter(item.date, event);
  return `${stamp} · ${gap ? `${count(gap, "day")} after` : "Day of"} ${basis[event]}`;
}

function pairId(record, pair) {
  return `comparison-${record.comparisons.indexOf(pair) + 1}`;
}

function passage(item) {
  return item.passage ? `<p class="byline"><strong>Passage:</strong> ${h(item.passage)}</p>` : "";
}

function sharedSources(items, sourceCount) {
  return sourceCount < items.length
    ? `<p class="note">${items.length} case entries · ${count(sourceCount, "unique source")}. Separate passages from the same source count once.</p>`
    : "";
}

function citations(links) {
  return links?.length ? `<div class="citations">${links.map(ref => out(ref.url, ref.label)).join("")}</div>` : "";
}

function itemHeading(item) {
  return item.unavailable ? h(item.title) : out(item.url, item.title);
}

function unavailableNotice(item) {
  if (!item.unavailable) return "";
  const alternate = item.links[0];
  return `<p class="access"><strong>${h(item.unavailable)}.</strong> ${out(alternate.url, alternate.label)} · ${out(item.url, "Original address (unavailable)")}</p>`;
}

function comparison(record, pair, listing = false) {
  const path = listing ? `../${pathFor(record)}` : "";
  const id = pairId(record, pair);
  const within = pair.kind === "within";
  const tags = within ? "within" : `cross ${pair.sources.map(item => item.case).join(" ")}`;
  return `<article class="comparison" id="${listing ? `${record.id}-${id}` : id}"
      data-name="${searchText(record)}" data-event="${tags}">
    <div class="pair-kind">${within ? "Within Liang · formats and voices" : "Across cases"}</div>
    ${listing ? `<h2><a href="${path}#${id}">${h(record.name)} ${arrow}</a></h2>` : ""}
    ${sharedSources(pair.sources, pair.sourceCount)}
    <div class="sides">${pair.sources.map(item => `
      <section>
        <span class="eyebrow">${h(within ? formatLabel(item) : caseLabel(item))}</span>
        <small>${comparisonDate(item)}</small>
        <h3>${itemHeading(item)}</h3>
        ${unavailableNotice(item)}
        ${passage(item)}
        <p>${h(item.words ?? item.observation)}</p>
        <a class="text-link" href="${path}#${item.id}">${within ? "" : h(formatLabel(item)) + " · "}Review notes ${arrow}</a>
      </section>`).join("")}</div>
    <p><strong>What stands out:</strong> ${h(pair.analysis)}</p>
    <p class="limit"><strong>Limit:</strong> ${h(pair.limit)}</p>
    ${citations(pair.links)}
  </article>`;
}

function comparePage(records, edition) {
  const pairs = records.flatMap(record => record.comparisons);
  const highlights = records.flatMap(record => record.comparisons.filter(pair => pair.highlight)
    .map(pair => `<a href="./#${record.id}-${pairId(record, pair)}">${h(pair.highlight)}</a>`));
  return page({
    edition, title: "Comparisons", section: "Compare", root: "../", interactive: true,
    description: "Read same-outlet comparisons with the Milwaukee mosque attack and the killing of George Floyd and the 2020 Black Lives Matter protests.",
    body: `<div class="page-heading">
      <p class="eyebrow">Side by side</p><h1>One outlet, <em>different stories.</em></h1>
      <p class="deck">Compare Liang coverage with reporting on the Milwaukee mosque attack or George Floyd’s killing and the 2020 Black Lives Matter protests. “Within Liang” compares guests and formats on this case alone. A difference is not in itself evidence of a double standard.</p>
      <a class="text-link" href="../method/#context">Why these cases differ ${arrow}</a>
      <nav class="jump" aria-label="Selected comparisons">
        ${records.some(r => r.printComparison) ? `<a href="../claims/#times-post">Times vs. Post · front pages and reporting ${arrow}</a>` : ""}
        ${highlights.join("")}
      </nav>
    </div>
    <section class="directory compare-list" aria-label="Same-outlet comparisons">
      ${searchForm("comparisons", select("event", "Comparison type or case", [
        ["", "All comparisons"], ["cross", "Across cases"], ["milwaukee", "Milwaukee mosque attack"],
        ["floyd", "George Floyd / BLM"], ["within", "Within Liang · formats and voices"],
      ]))}
      ${resultLine(pairs.length, "comparison", `Full sample: ${pairCounts(pairs)} · ${reviewDates(edition)}`)}
      <div id="results">${records.flatMap(record => record.comparisons.map(pair => comparison(record, pair, true))).join("")}</div>
    </section>`,
  });
}

function formatLabel(item) {
  return [item.platform, changes[item.change], item.format].filter(Boolean).join(" · ");
}

function podcastCue(item) {
  const episode = item.podcast;
  if (!episode) return "";
  const copy = episode.description;
  return `<div class="episode-cue">
    <strong>${h(episode.show)}</strong> · ${out(episode.url ?? item.url, episode.passage)}
    ${copy ? `<p><strong>Publisher description, not a transcript:</strong> ${h(copy.wording)} ${out(copy.url, copy.label)}</p>` : ""}
    <p><strong>${episode.basis === "listing" ? "What the listing shows" : "Passage notes"}:</strong> ${h(episode.check)}</p>
  </div>`;
}

function podcastDiscussions(record, item) {
  if (!item.podcast) return "";
  const responses = record.reactions.filter(r =>
    r.matches.some(m => m.itemId === item.id) || r.sources.some(s => s.item === item));
  if (!responses.length) return "";
  return `<details class="reading-note">
    <summary>Audience questions checked against this episode (${responses.length})</summary>
    <p>These include earlier questions and responses to other editions, not necessarily to this recording.</p>
    ${responseLinks(responses)}
  </details>`;
}

function sourceResult(record, item, edition) {
  const kind = sourceKind(item);
  const episode = item.podcast;
  const byline = episode ? (item.by === episode.show ? "" : item.by)
    : [formatLabel(item), item.by].filter(Boolean).join(" · ");
  const tags = [kind];
  const fresh = edition.asOf && item.reviewed === edition.asOf.slice(0, 10);
  if (fresh) tags.push("refreshed");
  if (kind === "audio") tags.push(item.podcast ? "podcast" : "radio");
  if (item.change) tags.push("changes");
  if (item.voices) tags.push("voices");
  if (item.sampled) tags.push("sampled");
  if (item.sampled || item.clip || kind === "tv" || kind === "audio") tags.push("program");
  if (item.signals) tags.push("rated");
  if (record.index.reports.includes(item)) tags.push("sample");
  if (record.index.presentation?.examples.some(e => e.source === item) || record.index.actions?.cited.has(item)
    || record.index.breadth?.cited.has(item) || record.index.parts.some(part => part.sources.includes(item))
    || record.index.findings.some(f => f.sources.includes(item) || f.context.includes(item))) tags.push("basis");
  const notes = `../${pathFor(record)}#${item.id}`;
  return `<article class="result" data-event="${item.case}" data-medium="${record.medium}" data-evidence="${tags.join(" ")}"
    data-platform="${h(item.platform ?? "")}">
    <div>
      <strong>${h(record.name)}</strong>
      <small>${h(caseLabel(item))}</small>
      <small>${date(item.date)}${kind === "social" ? ` · <mark>Publisher post</mark>` : item.dateBasis ? ` · ${dateBases[item.dateBasis]}` : ""}</small>
      ${fresh ? `<small>${reviewed(item.reviewed)}</small>` : ""}
      ${item.followUp ? `<small>Separate follow-up · ${cutoff(item.followUp.asOf)}</small>` : ""}
      ${episode ? `<small><mark>Podcast</mark> · ${podcastEvidence[episode.basis]}</small>` : ""}
      ${episode && !["automatic", "full"].includes(item.review) ? `<small>${item.review === "duplicate" ? "Reused reporting · not another original" : item.review ? reviews[item.review] : "Comparison only"}</small>` : ""}
      ${tags.includes("sample") ? `<small>Full report in index sample</small>` : ""}
    </div>
    <div>
      <h2><a href="${notes}">${episode ? `${h(episode.show)}<span class="episode-title">Episode: ${h(item.title)}</span>` : h(item.title)}</a></h2>
      ${byline ? `<p class="byline">${h(byline)}</p>` : ""}
      ${unavailableNotice(item)}
      <p>${h(kind === "social" || episode ? item.observation : item.voices ?? item.observation)}</p>
      ${episode ? `<p class="post-note"><strong>Voices:</strong> ${h(item.voices)}</p>
        ${podcastCue(item)}
        <p class="access"><strong>Review limits:</strong> ${h(item.access)}</p>` : ""}
      ${kind === "social" && item.words ? `<p class="post-note"><strong>Wording:</strong> ${h(item.words)}</p>` : ""}
      ${kind === "social" && item.voices ? `<p class="post-note"><strong>Voices:</strong> ${h(item.voices)}</p>` : ""}
      <div class="citations">
        <a href="${notes}">Read source notes ${arrow}</a>
        ${tags.includes("basis") ? `<a href="../${pathFor(record)}#grade">Index evidence ${arrow}</a>` : ""}
        ${item.unavailable ? "" : out(item.url, "Open original")}
        ${item.clip ? out(item.clip.url, item.clip.label) : ""}
      </div>
    </div>
  </article>`;
}

function sourcesPage(records, edition) {
  const items = records.flatMap(record => record.items.map(item => ({ record, item })));
  items.sort((a, b) => b.item.date.localeCompare(a.item.date));
  const unique = records.reduce((n, record) => n + record.sourceCount, 0);
  const posts = records.flatMap(record => record.posts);
  const podcasts = items.filter(({ item }) => item.podcast);
  const caseEpisodes = podcasts.filter(({ item }) => item.case === "liang");
  const podcastOutlets = new Set(caseEpisodes.map(({ record }) => record.id));
  const programs = records.filter(r => r.programChecks.length);
  const networks = [...new Set(posts.map(post => post.platform))].sort();
  const publishers = records.filter(record => record.posts.length).length;
  const highlights = items.filter(({ item }) => item.review === "social" && item.highlight);
  const options = select("event", "Case", [
    ["", "All cases"], ["liang", "Jacky Liang"], ["milwaukee", "Milwaukee"], ["floyd", "George Floyd / BLM"],
  ]) + select("medium", "Outlet medium", [["", "All outlet types"], ...media.map(name => [name, name])])
    + select("evidence", "Material", [
      ["", "All material"], ["podcast", "Podcasts"], ["radio", "Radio only"], ["social", "Publisher posts"], ["changes", "Updates & corrections"],
      ...(edition.asOf ? [["refreshed", "Latest checks"]] : []),
      ["sample", "Index sample"], ["basis", "Index citations"],
      ["article", "Articles & pages"], ["tv", "TV & video"], ["audio", "Radio & podcasts"],
      ["program", "Shows & clips"], ["sampled", "Video samples"], ["voices", "Speaker notes"], ["rated", "Editorial notes"],
    ]) + `<div class="post-options" hidden>${select("platform", "Publisher platform", [
      ["", "All platforms"], ...networks.map(name => [name, name]),
    ])}<p>${count(publishers, "newsroom")} · Verified captions can show how a newsroom presented a story. They never count as extra reports or set reporting dates. <a href="../audience/">Audience responses</a> are separate.</p>
    ${highlights.length ? `<nav aria-label="Selected publisher examples" class="citations">
      <strong>Examples:</strong>
      ${highlights.map(({ record, item }) => `<a href="../${pathFor(record)}#${item.id}">${h(item.highlight)}</a>`).join("")}
    </nav>` : ""}</div>`;
  return page({
    edition, title: "Source finder", section: "Sources", root: "../", interactive: true,
    description: "Search source notes by guest, presenter, show, article or outlet. Open the original or go directly to a segment’s context.",
    body: `<div class="page-heading">
      <p class="eyebrow">Source finder · ${reviewDates(edition)}</p>
      <div class="source-intro">
        <h1>Guests, clips <em>&amp; reports.</em></h1>
        <p class="deck">Search by guest, show, headline or outlet. Notes distinguish descriptions from verified speech and images. External material may be disturbing.</p>
        <nav class="jump search-examples" aria-label="Example searches" hidden>
          ${podcasts.length ? `<a class="post-link" href="?evidence=podcast">All podcasts (${podcasts.length})</a>` : ""}
          <a class="post-link" href="?evidence=social">Publisher posts (${posts.length})</a>
          ${edition.asOf ? `<a href="?evidence=refreshed">Latest checks</a>` : ""}
          <a href="?q=Susan+Zhuang">Susan Zhuang</a>
          <a href="?q=Meet+the+Press&amp;evidence=program">Meet the Press</a>
          <a href="?q=The+Lead&amp;medium=Television&amp;evidence=program">The Lead</a>
          <a href="?evidence=sampled">Video frame samples</a>
        </nav>
      </div>
      <div class="podcast-info" hidden>
        <h1>Podcast <em>guide.</em></h1>
        <p class="deck">${caseEpisodes.length ? `Liang coverage: ${count(caseEpisodes.length, "episode note")} from ${count(podcastOutlets.size, "newsroom")}. ` : ""}Some episode titles name other stories. Use the time cues or speaker notes; ads can shift the clock. <a class="text-link" href="../method/#podcasts">What we checked ${arrow}</a></p>
        ${programs.length ? `<details class="reading-note">
          <summary>Show-by-show checks and missing editions</summary>
          <div class="citations">${programs.flatMap(r => r.programChecks.map((entry, n) =>
            `<a href="../${pathFor(r)}#program-${n + 1}">${h(r.name)} · ${h(entry.show)} ${arrow}</a>`)).join("")}</div>
        </details>` : ""}
      </div>
    </div>
    <section class="directory source-list" aria-label="Source directory">
      ${searchForm("sources", options, "Search guests, shows and stories")}
      ${resultLine(items.length, "item", `Full sample: ${count(unique, "unique source link")} · A single episode can have several case entries`)}
      <div id="results">${items.map(({ record, item }) => sourceResult(record, item, edition)).join("")}</div>
    </section>`,
  });
}

function itemRatings(item, record) {
  if (!item.signals) return "";
  const reportLink = `<a class="source-return text-link" href="#${item.id}">↑ ${h(record.name)} · ${date(item.date, true)} report</a>`;
  return `<div class="ratings">
    <div class="rating-key">General editorial notes · 0–2 concerns, not index points <a href="../../method/#notes">About these notes ${arrow}</a></div>
    ${Object.entries(editorialNotes).map(([key, name]) => {
      const rating = item.signals[key];
      return `<div id="rating-${item.id}-${key}">${reportLink}<strong>${name}</strong>${rating
        ? `<span class="level level-${rating[0]}">${rating[0]} · ${levels[rating[0]]}</span><p>${h(rating[1])}</p>`
        : `<span class="missing">Not rated</span>`}</div>`;
    }).join("")}
  </div>`;
}

function source(item, record) {
  const notes = [["words", "Language"], ["voices", "Voices & context"], ["visuals", "Images & video"]];
  const updates = Object.entries(item.reports ?? {}).filter(([, day]) => day !== item.date);
  const claims = record.claims.filter(claim => claim.related.some(ref => ref.id === item.id));
  const formats = record.comparisons.filter(pair => pair.kind === "within" && pair.ids.includes(item.id));
  const measures = record.index.parts.filter(part => part.sources.includes(item));
  const findings = record.index.findings.filter(f => f.sources.includes(item) || f.context.includes(item));
  const checked = record.index.breadth?.cited.has(item);
  const action = record.index.actions?.cited.has(item);
  const presented = record.index.presentation?.examples.some(e => e.source === item);
  return `<article class="source" id="${item.id}">
    <a class="source-return text-link" href="#top">↑ ${h(record.name)} overview</a>
    <div class="source-heading">${item.case !== "liang" ? `<span class="eyebrow">${h(caseLabel(item))}</span>` : ""}
      ${item.podcast ? `<span class="eyebrow">Podcast · ${podcastEvidence[item.podcast.basis]}</span>` : ""}
      <span>${itemDate(item)}</span> · ${item.dateBasis && item.review !== "social" ? `${dateBases[item.dateBasis]} · ` : ""}${h(formatLabel(item))}${item.sampled ? " · Sampled frames" : ""}
      <a href="#${item.id}" aria-label="Link to notes on ${h(item.title)}">#</a>
    </div>
    <h3>${itemHeading(item)}</h3>
    ${unavailableNotice(item)}
    ${passage(item)}
    ${item.by ? `<p class="byline">${h(item.by)}</p>` : ""}
    <p>${h(item.observation)}</p>
    ${item.documentTitle ? `<p><strong>Browser title, not the displayed headline:</strong> ${h(item.documentTitle)}</p>` : ""}
    ${notes.filter(([key]) => item[key]).map(([key, name]) => `<p><strong>${name}:</strong> ${h(item[key])}</p>`).join("")}
    ${podcastCue(item)}
    ${podcastDiscussions(record, item)}
    ${item.clip ? `<p>${out(item.clip.url, item.clip.label)}</p>` : ""}
    ${updates.map(([event, day]) => `<p class="note">${events[event].name} documented in an update dated ${date(day)}.</p>`).join("")}
    <p class="access"><strong>${item.incidental ? "Passing reference · context only" : item.review ? reviews[item.review] : "Comparison only"}</strong> · ${h(item.access)}</p>
    ${item.followUp ? `<p class="note"><strong>After the main cutoff:</strong> ${item.followUp.revised
      ? `revision at <time datetime="${h(item.followUp.revised)}">${h(item.followUp.revised.slice(11, 19))} ET</time>` : "new press listing"} · separate check through ${cutoff(item.followUp.asOf)}.</p>`
      : item.reviewed ? `<p class="note">Follow-up · ${reviewed(item.reviewed)}</p>` : ""}
    ${record.index.reports.includes(item) || measures.length || findings.length || checked || action || presented ? `<div class="citations">
      <a href="#grade">${record.index.reports.includes(item) ? "Full report in index sample" : "Context for Liang’s Index"} ${arrow}</a>
      ${presented ? `<a href="#presentation">Presentation assessment ${arrow}</a>` : ""}
      ${action ? `<a href="#actions">Timing and accountability ${arrow}</a>` : ""}
      ${checked ? `<a href="#challenge">Evidence check ${arrow}</a>` : ""}
      ${measures.map(part => `<a href="#grade-${part.key}">${part.name}</a>`).join("")}
      ${findings.map(f => `<a href="#finding-${f.id}">${h(f.title)} ${arrow}</a>`).join("")}
    </div>` : ""}
    ${itemRatings(item, record)}
    ${citations(item.unavailable ? item.links.slice(1) : item.links)}
    ${claims.length || formats.length ? `<div class="citations">
      ${claims.map(claim => `<a href="../../claims/#claim-${claim.number}">Claim ${claim.number}: ${h(claim.topic)} ${arrow}</a>`).join("")}
      ${formats.map(pair => `<a href="#${pairId(record, pair)}">Compare formats and voices ${arrow}</a>`).join("")}
    </div>` : ""}
  </article>`;
}

function citedItems(sources, root) {
  if (!sources.length) return "";
  return `<ul class="source-links">${sources.map(({ outlet, item }) =>
    `<li><a href="${root}outlets/${outlet}/#${item.id}">${h(item.title)} ${arrow}</a></li>`).join("")}</ul>`;
}

function response(entry, record) {
  const { id, subject, platform, observation, context, access, matches, coverage, checks } = entry;
  const links = coverage ? [coverage, ...checks] : checks;
  const heading = record ? "h3" : "h2";
  const search = [subject.label, entry.topic, ...matches.map(m => m.name), observation, context].join(" ");
  const anchor = `response-${id}`;
  const restrictions = { X: "X may require sign-in.", Reddit: "Reddit may request browser verification.", YouTube: "Comments may require sign-in.", Instagram: "Instagram may require sign-in." };
  return `<article class="reaction" id="${anchor}" data-name="${h(search)}" data-platform="${platform}" data-kind="${subject.kind}">
    <div class="response-meta">
      <span>${platform} · ${date(entry.date)}${entry.inferred ? ` · <mark>Estimated day</mark>` : ""}</span>
      ${out(entry.url, `Original ${platform === "X" ? "post" : "discussion"}`)}
    </div>
    <${heading}>${h(subject.label)}${entry.topic ? ` · ${h(entry.topic)}` : ""}</${heading}>
    <div class="response-content">
      <div><strong class="eyebrow">Audience response</strong><p>${h(observation)}</p></div>
      <div><strong class="eyebrow">What the sources show</strong><p>${h(context)}</p>
        ${citations(links)}
        ${citedItems(entry.sources, record ? "../../" : "../")}
      </div>
    </div>
    <p class="access"><strong>Limits:</strong> ${h(access)} ${restrictions[platform] ?? ""}${entry.reviewed ? ` ${reviewed(entry.reviewed)}.` : ""}</p>
    <div class="response-links">
      ${entry.claim ? `<a href="${record ? "../../" : "../"}claims/#claim-${entry.claim}">Read claim ${entry.claim} review ${arrow}</a>` : ""}
      ${matches.filter(match => match.id !== record?.id || match.itemId).map(match => {
        const path = match.id === record?.id ? "" : (record ? "../../" : "../") + pathFor(match);
        return `<a href="${path}${match.itemId ? `#${match.itemId}` : ""}">${h(match.name)} ${match.itemId ? "item notes" : "record"} ${arrow}</a>`;
      }).join("")}
      <a href="${record ? "../../audience/" : "./"}#${anchor}">Link to this response</a>
    </div>
  </article>`;
}

function audiencePage(reactions, edition) {
  const sources = platforms.map(name => [name, `${name} (${reactions.filter(r => r.platform === name).length})`]);
  return page({
    edition, title: "Audience", section: "Audience", root: "../", interactive: true,
    description: "Read public responses to coverage of Jacky Liang with source checks, counterexamples and access limits.",
    body: `<div class="page-heading">
      <p class="eyebrow">Audience · ${reviewDates(edition)}</p>
      <h1>What people <em>questioned.</em></h1>
      <p class="deck">These posts, comments and replies are leads, not votes. We check what people questioned against the original coverage. The criticism itself never changes Liang’s Index.</p>
      <details class="reading-note">
        <summary>How we selected and dated responses</summary>
        <p>We looked for public discussion in English and Chinese about wording, visibility, guests, clips and comparisons. We followed public replies, quoted posts and links in reporting. X search required sign-in and only some replies were visible. The sample includes media commentators and readers who disputed the criticism. Multiple entries can come from one thread or account. We can’t verify what someone read or watched.</p>
        <p>We paraphrase rather than display handles. A source linked for context is not necessarily one the reader cited. Dates for Reddit, Bluesky and X use New York time. Instagram and Wenxuecity dates follow the page. YouTube comment days are estimates based on relative ages and upload dates, not exact timestamps. In the latest check we used the Pacific day; a comment can fall a day either side. A time cue in a video is not the time a viewer posted.</p>
        <p>Searches and replies were sometimes restricted. Links can require sign-in or browser verification and may show names or disturbing material. We do not embed posts or footage.</p>
      </details>
      <nav class="jump" aria-label="Selected discussions"><a href="?platform=X">X criticism and checks</a>
        ${edition.supplement ? `<a href="../claims/">Eight claims checked ${arrow}</a>` : ""}
        ${reactions.filter(entry => entry.highlight).map(entry =>
        `<a href="./#response-${entry.id}">${h(entry.highlight)}</a>`).join("")}</nav>
    </div>
    <section class="directory audience-list" aria-label="Audience responses">
      ${searchForm("responses", select("kind", "Discussion type", [["", "All discussions"], ...Object.entries(discussions)])
        + select("platform", "Platform", [["", "All platforms"], ...sources]), "Search outlets, programs or topics")}
      ${resultLine(reactions.length, "response", "Most recent dates first · Original links may require sign-in or browser verification")}
      <div id="results">${reactions.map(entry => response(entry)).join("")}</div>
    </section>`,
  });
}

function itemLinks(items) {
  return `<ul class="source-links">${items.map(item => `<li>
    <small>${date(item.date, true)} · ${h(item.podcast ? `${item.podcast.show} · ${podcastEvidence[item.podcast.basis]}` : formatLabel(item))}</small>
    <a href="#${item.id}">${h(item.podcast?.passage ?? item.title)} ${arrow}</a>
    ${item.podcast ? `<small>Episode: ${h(item.title)}</small>` : ""}
  </li>`).join("")}</ul>`;
}

function responseLinks(replies, path = "") {
  return `<ul class="source-links">${replies.map(r =>
    `<li><a href="${path}#response-${r.id}">${h(r.platform)} · ${h(r.topic ?? r.highlight ?? r.subject.label)} · ${date(r.date, true)}${r.inferred ? " (estimated)" : ""}</a></li>`).join("")}</ul>`;
}

function decision(index) {
  if (index.inventory) return `Visibility only · documented index gap · direct cap ${index.directCeiling} · final ${index.value}/5`;
  const steps = [index.presentation ? "Presentation only" : `${index.totalPoints}/12 points`, `start ${index.startingGrade}`];
  if (index.sampleCeiling) steps.push(`one original: at most ${index.sampleCeiling}`);
  if (index.directCount) {
    steps.push(`${index.directCount} direct → ${index.afterDirect}${index.afterDirect === 1 ? " (minimum)" : ""}`);
    steps.push(`direct cap ${index.directCeiling}`);
  }
  if (index.accuracyCount) steps.push(`${index.accuracyCount} accuracy: at most ${index.accuracyCeiling}`);
  if (index.evidenceCeiling !== null) steps.push(`evidence limit ${index.evidenceCeiling}`);
  if (index.value === 5) steps.push("all top-grade requirements met");
  return `${steps.join(" · ")} · final ${index.value}/5`;
}

function presentationBlock(index) {
  const { examples, broad } = index.presentation;
  return `<section id="presentation">
    <h3>What the public material shows</h3>
    <p class="support-outcome">${broad
      ? "Distinct newsroom excerpts on different dates show the violence and its impact or the response. These support a starting grade of 3, the highest possible without a full report."
      : "The verified appearances do not establish two substantive newsroom accounts of different developments on different dates. The starting grade is 2. We do not subtract for a paywall or a failed search."}</p>
    <ul class="sequence">${examples.map(({ source, type, development, violence, response, note }) => `<li>
      <small>${date(source.date, true)} · ${indexMethod.presentationTypes[type]}</small>
      <h4><a href="#${source.id}">${h(development)} ${arrow}</a></h4>
      ${violence ? `<p>${h(violence)}</p>` : ""}${response ? `<p>${h(response)}</p>` : ""}${note ? `<p>${h(note)}</p>` : ""}
    </li>`).join("")}</ul>
    <a class="text-link" href="../../method/#limited">How presentation-only grades work ${arrow}</a>
  </section>`;
}

function inventoryBlock({ sample, control, examples, method, counterexample }) {
  return `<section id="inventory">
    <h3>Which destinations appeared in the index?</h3>
    <p>${h(method)}</p>
    <div class="print-summary">${[sample, control].map(part => `<div>
      <p><strong>${part.matches} of ${part.urls}</strong>${h(part.label)}</p>
      <small>${date(part.from)} – ${date(part.through)} · ${part.days} days · ${part.captions} captions</small>
      ${citations(part.links)}
    </div>`).join("")}</div>
    <h4>Identifiable reports in the comparison window</h4>
    ${citations(examples)}
    <p class="limit"><strong>Counterexample:</strong> ${h(counterexample)}</p>
    <a class="text-link" href="../../method/#limited">How visibility-only grades work ${arrow}</a>
  </section>`;
}

function actionsBlock(record) {
  const { index } = record;
  const { accountability, visibility } = index.actions;
  const { kind, confirmed, sources, context } = accountability;
  const scored = index.actionPoints !== null;
  const status = verified => verified
    ? `<strong class="met">${scored ? "+1 point" : "Documented"}</strong>`
    : `<span class="missing">Not established</span>`;
  return `<section id="actions" class="action-checks">
    <h3>Timing and public accountability${scored ? ` · ${index.actionPoints}/3` : ""}</h3>
    <p class="limit">Only the newsroom’s own reports qualify. Missing evidence is not a finding of silence.${scored ? "" : " These checks are context only. No action points were assigned."}</p>
    ${Object.entries(indexMethod.promptThrough).map(([key, through]) => {
      const report = index.actions[key];
      const source = report && record.items.find(i => i.id === report.id);
      return `<div class="action" id="prompt-${key}">
        <h4>${key === "attack" ? "Attack" : "Death"} reported by ${date(through, true)} · ${status(report?.prompt)}</h4>
        ${source ? `<p>${report.prompt ? "Confirmed" : "Later verified report"} ${date(report.date, true)} · <a href="#${source.id}">${h(source.title)}</a></p>
          ${report.proof ? `<p class="limit">${h(report.proof)}</p>` : ""}`
          : `<p>No qualifying report verified for this deadline.</p>`}
      </div>`;
    }).join("")}
    <div class="action" id="accountability">
      <h4>Public accountability · ${status(confirmed)}</h4>
      <p>${confirmed ? `<strong>${indexMethod.accountabilityKinds[kind]}.</strong> ` : ""}${h(accountability.reason)}</p>
      ${accountability.limit ? `<p class="limit">${h(accountability.limit)}</p>` : ""}
      ${sources.length || context.length || accountability.links?.length ? `<details class="reading-note">
        <summary>${confirmed ? "Reporting behind this point" : "What we checked"}</summary>
        ${sources.length ? itemLinks(sources) : ""}
        ${context.length ? `<strong>Context only</strong>${itemLinks(context)}` : ""}
        ${citations(accountability.links)}
      </details>` : ""}
    </div>
    <div class="action" id="visibility">
      <h4>Where the story appeared</h4><p>${h(visibility.reason)}</p>
      ${visibility.sources.length || visibility.links?.length ? `<details class="reading-note">
        <summary>Sources and limits</summary>${itemLinks(visibility.sources)}${citations(visibility.links)}
      </details>` : ""}
    </div>
    <a class="text-link" href="../../method/#actions">What counts as a newsroom action ${arrow}</a>
  </section>`;
}

function findingsBlock(record) {
  const { index } = record;
  if (!index.findings.length) return "";
  return `<section id="findings">
    <h3>${index.value === null ? "Findings without a grade" : "What limits this grade"}</h3>
    ${index.value === null ? "" : `<p class="finding">${decision(index)}</p>`}
    ${index.directCeiling && !index.inventory ? `<p class="limit"><strong>Direct treatment limit: ${index.directCeiling}/5.</strong> ${index.afterDirect > index.directCeiling
      ? `The grade after the deduction is ${index.afterDirect}. The cap rules out that higher result.`
      : "The deduction already leaves the grade at or below the cap. The cap does not subtract again or raise the grade."}</p>` : ""}
    ${index.findings.map(f => `<div class="case-finding" id="finding-${f.id}">
      <span class="eyebrow">${indexMethod.impacts[f.impact]} · ${findingKinds[f.kind]}</span>
      <h4>${h(f.title)}</h4>
      <p class="impact"><strong>${f.impact === "direct" ? "Direct effect" : "Accuracy limit"}:</strong> ${h(f.impactReason)}</p>
      ${f.window ? `<p class="note"><strong>Window:</strong> ${h(f.window)}</p>` : ""}
      <p>${h(f.reason)}</p>
      ${f.baseline ? `<p><strong>Comparison:</strong> ${h(f.baseline)}</p>` : ""}
      ${f.inventory ? inventoryBlock(f.inventory) : ""}
      <p class="limit"><strong>Counterevidence and limits:</strong> ${h(f.counter)}</p>
      <div class="citations">
        ${f.sources.length ? `<a href="#${f.sources[0].id}">Source notes ${arrow}</a>` : ""}
        ${f.kind === "coverage" && record.printComparison ? `<a href="../../claims/#times-post">Print comparison ${arrow}</a>` : ""}
        ${f.kind === "coverage" && record.editionChecks.length ? `<a href="#lineups">Check the broadcasts ${arrow}</a>` : ""}
        <a href="#finding-${f.id}">Link to finding</a>
      </div>
      <details>
        <summary>Evidence and context</summary>
        ${f.sources.length ? itemLinks(f.sources) : ""}
        ${f.context.length ? `<strong>For comparison</strong>${itemLinks(f.context)}` : ""}
        ${citations(f.links)}
      </details>
    </div>`).join("")}
  </section>`;
}

function evidenceDecision(index) {
  if (index.value === null) return "The evidence check cannot substitute for the minimum sample or missing judgments.";
  if (index.evidenceCeiling !== null) {
    return `The evidence supports at most ${index.evidenceCeiling}/5. This is not a finding of bias.`;
  }
  if (index.value === 5) return "All 9 judgment points, public accountability, prompt reporting and both evidence checks are documented. No material finding qualified.";
  if (index.findings.length) return "Meeting the evidence requirements does not cancel a finding. The checks below do not lower this grade again.";
  return `${index.judgmentPoints}/9 judgment points. A 5 also needs all 9, at least one prompt report, public accountability, no material findings and both sets of evidence checks.`;
}

function breadthBlock(record) {
  const { index } = record;
  if (!index.breadth) return "";
  const { checks, challenge, presentation, comparison, developments } = index.breadth;
  const sources = ids => itemLinks(ids.map(id => record.items.find(item => item.id === id)));
  return `<section class="breadth" id="challenge">
    <h3>Testing the grade</h3>
    <p class="support-outcome">${evidenceDecision(index)}</p>
    ${challenge ? `<div class="objection">
      <span class="eyebrow">Strongest objection</span>
      <h4>${h(challenge.objection)}</h4>
      <details><summary>What prompted the question</summary>${sources(challenge.ids)}${citations(challenge.links)}</details>
      <p><strong>What the evidence shows:</strong> ${h(challenge.answer)}</p>
      <details><summary>Counterevidence and context</summary>${sources(challenge.counterIds)}</details>
    </div>` : ""}
    <div class="requirements">${Object.entries(evidenceRules).map(([grade, rules]) => `<div>
      <h4>${grade === "4" ? "For 4 or 5" : "Also required for 5"}</h4>
      <ul>${Object.entries(rules).map(([key, label]) =>
        `<li><strong class="${checks[key] ? "met" : "missing"}">${checks[key] ? "Met" : key === "resolved" && challenge ? "Open" : "Not shown"}</strong> ${h(label)}</li>`).join("")}</ul>
    </div>`).join("")}</div>
    ${developments.length ? `<p><strong>Developments:</strong> ${developments.map(entry =>
      `<a href="#${entry.id}">${date(entry.date, true)} · ${h(entry.label)}</a>`).join("; ")}.</p>` : ""}
    ${comparison ? `<p><strong>Other case:</strong> ${h(comparison.note)} <a href="#comparison-${comparison.number}">Compare coverage ${arrow}</a></p>` : ""}
    ${presentation ? `<p><strong>Second presentation:</strong> ${h(presentation.note)}</p>
      <details><summary>Compare the two presentations</summary>${sources(presentation.ids)}</details>` : ""}
    <a class="text-link" href="../../method/#top-grades">What a high grade requires ${arrow}</a>
  </section>`;
}

function basis(record) {
  const { index } = record;
  if (!index.parts.length) return "";
  const replies = record.reactions;
  return `<section class="block basis" id="basis">
    <h2>${index.value === null ? "What we could check" : "Why this grade"}</h2>
    ${index.summary ? `<p>${h(index.summary)}</p>` : ""}
    ${index.presentation ? presentationBlock(index) : ""}
    ${index.inventory ? "" : actionsBlock(record)}
    ${findingsBlock(record)}
    ${index.inventory ? actionsBlock(record) : ""}
    ${breadthBlock(record)}
    ${index.screen ? `<p class="note"><strong>Other checks:</strong> ${h(index.screen)}</p>` : ""}
    <p class="limit"><strong>Limits:</strong> ${h(index.limit)}</p>
    ${index.judgmentPoints !== null ? `<h3 class="points-heading">Judgment points · ${index.judgmentPoints}/9</h3>
      <p class="limit">${index.sampleCeiling ? "Each judgment cites the one reviewed original and can earn at most 2." : "These three judgments describe the broader sample."} ${index.findings.length ? "The findings above describe specific problems." : "There were no material findings in this sample."}</p>` : ""}
    ${index.parts.map(part => `<section class="measure" id="grade-${part.key}">
      <h3>${part.name}</h3>
      ${part.score === null ? `<span class="missing">Not assessed</span>` : `
        <strong class="judgment">${part.score}/3 · ${judgments[part.score]}</strong>
        <p>${h(part.reason)}</p>
        ${part.counter ? `<p><strong>Counterpoint:</strong> ${h(part.counter)}</p>` : ""}
        <details><summary>Evidence · ${count(part.sources.length, "source")}</summary>${itemLinks(part.sources)}</details>`}
    </section>`).join("")}
    ${index.count ? `<details class="sample-list"><summary>Full reports in this sample (${index.count})</summary>${itemLinks(index.reports)}</details>` : ""}
    ${index.versions.length ? `<details class="sample-list" id="versions">
      <summary>Related versions and corrections</summary>
      ${index.versions.map(group => `<p>${h(group.note)}</p>${itemLinks(group.sources)}${citations(group.links)}`).join("")}
    </details>` : ""}
    ${replies.length ? `<details class="sample-list">
      <summary>Audience questions checked (${replies.length})</summary>
      ${responseLinks(replies)}
      <p class="note">Responses are leads, not votes. An upload and a podcast can have different edits and audiences.</p>
    </details>` : ""}
  </section>`;
}

function scorecard(record) {
  const { index } = record;
  const graded = index.value !== null;
  const scored = index.judgmentPoints !== null;
  return `<aside class="scorecard" aria-label="Liang’s Index and timing">
    <section id="grade">
      <a class="source-return text-link" href="#top">↑ ${h(record.name)} overview</a>
      <h2><mark>Liang’s Index</mark> · 1–5</h2>${score(record)}
      <p>${scopeNote(index)}</p>
      ${index.presentation ? `<a class="text-link" href="#presentation">See the public material ${arrow}</a>` : ""}
      ${index.inventory ? `<a class="text-link" href="#inventory">Inspect the matched periods ${arrow}</a>` : ""}
      ${index.actions ? `<dl class="points">
        ${scored ? `<div><dt>Three judgments</dt><dd>${index.judgmentPoints}/9</dd></div>` : ""}
        ${[["attack", "Attack by Nov 26"], ["death", "Death by Dec 5"], ["accountability", "Accountability"]].map(([key, label]) => {
          const verified = key === "accountability" ? index.actions.accountability.confirmed : index.actions[key]?.prompt;
          return `<div><dt><a href="#${key === "accountability" ? key : `prompt-${key}`}">${label}</a></dt>
            <dd>${verified ? scored ? "+1" : "Verified" : "Not shown"}</dd></div>`;
        }).join("")}
      </dl>
      ${graded ? `<p class="calculation">${decision(index)}</p>` : `<p class="note">Missing evidence is not a zero.</p>`}` : ""}
      ${index.findings.length ? `<p class="grade-limit"><a href="#findings">${count(index.findings.length, "finding")}${graded ? "" : " · no grade"} ${arrow}</a>
        ${index.findings.map(f => `<a href="#finding-${f.id}">${h(f.title)}</a>`).join("")}</p>` : ""}
      ${index.breadth ? `<p class="support-outcome"><a href="#challenge">${index.evidenceCeiling ? "Why not higher?" : "Check the evidence"} ${arrow}</a>
        ${index.breadth.challenge ? h(index.breadth.challenge.objection) : "See what the sample can establish."}</p>` : ""}
      ${index.sampleCeiling ? `<p class="caution"><strong>One original reviewed.</strong> The <a href="../../method/#one-original">limited-coverage penalty</a> caps the starting grade at ${index.sampleCeiling}. It does not prove this was the only coverage published.</p>` : ""}
      ${index.count === 2 ? `<p class="caution"><strong>Small sample.</strong> Only two full reports. Other coverage could change this picture.</p>` : ""}
      ${index.count && index.parts.length ? `<dl class="points">${index.parts.map(part => `<div>
        <dt><a href="#grade-${part.key}">${part.name}</a></dt>
        <dd>${part.score === null ? "Unknown" : `${part.score}/3`}</dd>
      </div>`).join("")}</dl>` : ""}
      ${graded && !scored ? `<p class="note">No full-report judgments or action points. <a href="../../method/#limited">Limits of this grade</a></p>` : ""}
      <a class="text-link" href="../../method/#index">Grading rules ${arrow}</a>
    </section>
    <section>
      <h2>Earliest documented</h2>
      <p class="note">Includes pickups and previews. Only verified newsroom reporting can earn a timing point.</p>
      <dl>
        <div><dt>Attack report</dt><dd>${timing(record.attack, true)}</dd></div>
        <div><dt>Death report</dt><dd>${timing(record.death, true)}</dd></div>
      </dl>
      <a class="text-link" href="../../method/#timing">How dates are counted ${arrow}</a>
    </section>
  </aside>`;
}

function outletPage(record, edition) {
  const { name, liang, comparisons, other, reactions, posts } = record;
  const reporting = liang.filter(item => item.review !== "social");
  const stamp = edition.asOf ? `Main cutoff: ${cutoff(edition.asOf)}` : reviewDates(edition);
  const episodes = reporting.filter(item => item.podcast);
  return page({
    edition, title: name, section: "Coverage", root: "../../", record,
    description: `${name} on Liang’s Index: ${record.index.value === null ? "not graded" : `${record.index.value}/5`}. ${indexMethod.assessmentLabels[record.index.assessment]}. ${gradeLimit(record.index) ? `${gradeLimit(record.index)}. ` : ""}${scopeNote(record.index)}`,
    body: `<div class="page-heading">
      <a href="../../" class="text-link">← All outlets</a>
      <h1>${h(name)}</h1><p class="eyebrow">${locationLabel(record)} · ${meta(record)} · ${stamp}</p>
      <p class="audit">${record.desk ? `<strong>${h(record.desk)}.</strong> ` : ""}${h(record.audit)}</p>
      ${citations(record.links)}
      ${sharedSources(record.items, record.sourceCount)}
      <nav class="jump" aria-label="On this page">
        <a href="#grade">${record.index.value === null ? "Why no grade?" : "Grade breakdown"}</a>
        ${record.index.presentation ? `<a href="#presentation">Public material</a>` : ""}
        ${record.index.inventory ? `<a href="#inventory">Visibility check</a>` : ""}
        ${record.index.actions ? `<a href="#actions">Timing &amp; accountability</a>` : ""}
        ${record.index.findings.length ? `<a href="#findings">${record.index.value === null ? "Findings without a grade" : "What limits the grade"}</a>` : ""}
        ${record.index.breadth ? `<a href="#challenge">Testing the grade</a>` : ""}
        ${record.editionChecks.length ? `<a href="#lineups">Broadcast checks</a>` : ""}
        ${episodes.length ? `<a href="#podcasts">Podcasts (${episodes.length})</a>` : ""}
        ${record.programChecks.length ? `<a href="#programs">Program checks</a>` : ""}
        <a href="#liang">Coverage (${reporting.length})</a>
        ${posts.length ? `<a href="#posts">Publisher posts (${posts.length})</a>` : ""}
        ${comparisons.length ? `<a href="#comparisons">Comparisons (${pairCounts(comparisons)})</a>` : ""}
        ${other.length ? `<a href="#context">Other cases (${other.length})</a>` : ""}
        ${reactions.length ? `<a href="#audience">Audience (${reactions.length})</a>` : ""}
        ${record.printComparison ? `<a href="../../claims/#times-post">Times vs. Post ${arrow}</a>` : ""}
        ${record.claims.map(({ number }) => `<a href="../../claims/#claim-${number}">Claim ${number} review ${arrow}</a>`).join("")}
      </nav>
    </div>
    <div class="record">
      ${scorecard(record)}
      <div>
        ${basis(record)}
        ${record.editionChecks.length ? `<section id="lineups" class="block">
          <h2>Broadcast checks</h2>
          <p>Compare the named editions, not the network’s entire day. An empty caption block is not evidence of silence.</p>
          ${record.editionChecks.map(pair => `<details class="reading-note">
            <summary>${h(pair.program)} · ${h(pair.slot)}</summary>
            ${[pair.first, pair.second].map(entry =>
              `<p><strong>${out(entry.url, entry.label)}</strong> ${h(entry.record)}</p>`).join("")}
            <p class="limit">${h(pair.limit)}</p>
          </details>`).join("")}
        </section>` : ""}
        ${episodes.length ? `<section id="podcasts" class="block">
          <h2>Podcasts</h2>
          <p>Some titles name other stories. Open an episode for the passage, speakers and review limits.</p>
          ${itemLinks(episodes)}
          <a class="text-link" href="../../sources/?event=liang&amp;evidence=podcast">All Liang podcast notes ${arrow}</a>
        </section>` : ""}
        ${record.programChecks.length ? `<section id="programs" class="block">
          <h2>Program checks</h2>
          ${record.programChecks.map((entry, n) => `<article class="source" id="program-${n + 1}">
            <h3>${h(entry.show)}</h3>
            <p class="byline">${h(entry.passage)}</p>
            <p>${h(entry.check)}</p>
            <p class="limit"><strong>Limits:</strong> ${h(entry.limit)}</p>
            <details class="reading-note"><summary>Source notes and program links</summary>
              ${entry.ids.length ? itemLinks(entry.ids.map(id => record.items.find(item => item.id === id))) : ""}
              ${citations(entry.links)}
            </details>
          </article>`).join("")}
        </section>` : ""}
        <section id="liang" class="block">
          <h2>Liang coverage</h2>
          ${reporting.length ? reporting.map(item => source(item, record)).join("") :
            `<p>No dated Liang report was verified in this search. This does not establish that ${h(name)} published nothing.</p>`}
        </section>
        ${posts.length ? `<section id="posts" class="block">
          <h2>Publisher posts</h2>
          <p>Verified newsroom captions can inform a judgment about presentation. A post is never an additional original report or proof of airtime. <a href="../../sources/?evidence=social">All publisher posts</a></p>
          ${posts.map(item => source(item, record)).join("")}
        </section>` : ""}
        ${comparisons.length ? `<section id="comparisons" class="block">
          <h2>Side by side</h2>${comparisons.map(pair => comparison(record, pair)).join("")}
          <p class="note"><a href="../../method/#context">Different facts and reporting conditions</a> limit what comparisons can show. They are context, not extra reports or points.</p>
        </section>` : ""}
        ${other.length ? `<section id="context" class="block">
          <h2>Other cases</h2>${other.map(item => source(item, record)).join("")}
        </section>` : ""}
        ${reactions.length ? `<section id="audience" class="block">
          <h2>Audience reactions</h2>
          <p>These examples include follow-ups, not independent votes. They never count toward the index. <a href="../../audience/">All audience discussions</a></p>
          ${reactions.map(entry => response(entry, record)).join("")}
        </section>` : ""}
        <p class="correction-note">Missing a report or spotted an error? <a href="${issue(record)}">Suggest a correction on GitHub ↗</a></p>
      </div>
    </div>`,
  });
}

function eveningLog(rows) {
  const dates = Object.groupBy(rows, row => row.date);
  return `<details class="evening-log">
    <summary>Evening news log · ${rows.length} network checks, Nov 25–Dec 6</summary>
    <p>Each date is the New York program date. The Nov 25 attack occurred around 9:20 p.m. Eastern, after the usual Eastern news slot. Relay times below are Pacific. A delayed feed or overnight replay is not another edition.</p>
    <p>We searched available captions and listings for name variants, unnamed riders, the station, the D train, a chef and related descriptions. We checked nearby passages for false matches. “No match” means no report was located in available text. Gaps and unverified editions remain unknown.</p>
    ${Object.entries(dates).map(([day, checks]) => `
      <details class="night">
        <summary>${date(day, true)}<span>${checks.map(row => `<span class="outcome ${row.result}">${row.outlet.toUpperCase()} · ${row.label}</span>`).join("")}</span></summary>
        ${checks.map(row => `<section class="network-check">
          <h3>${h(row.program)} · ${row.label}</h3>
          <p>${h(row.note)}</p>
          ${citations(row.links)}
        </section>`).join("")}
      </details>`).join("")}
  </details>`;
}

function outletFinding(record) {
  const { index } = record;
  const grade = index.value === null ? "Not graded" : `${index.value}/5`;
  return `<div class="claim-grade">
    <a href="../${pathFor(record)}#grade">${h(record.name)} · ${grade} ${arrow}</a>
    <small>${sampleLabel(index)}${index.count === 2 ? " · Small sample" : ""}</small>
    ${index.value === null ? "" : `<p class="grade-effect">${decision(index)}</p>`}
    ${index.sampleCeiling ? `<p>The <a href="../method/#one-original">coverage limit</a> applies to the sample, not the allegation.
      Reviewed: <a href="../${pathFor(record)}#${index.reports[0].id}">${h(index.reports[0].title)}</a></p>` : ""}
    ${index.actions ? `<p><a href="../${pathFor(record)}#actions">Timing &amp; accountability${index.actionPoints === null ? "" : ` · ${index.actionPoints}/3`} ${arrow}</a></p>` : ""}
    ${index.findings.length ? `<div class="citations">${index.findings.map(f =>
        `<a href="../${pathFor(record)}#finding-${f.id}">${h(f.title)} ${arrow}</a>`).join("")}</div>` : ""}
    ${index.breadth ? `<p><a href="../${pathFor(record)}#challenge">Evidence check ${arrow}</a></p>` : ""}
    ${index.parts.length ? `<small>${index.parts.map(part =>
      `${part.name}: ${part.score === null ? "unknown" : `${part.score}/3`}`).join(" · ")}</small>` : ""}
    ${index.summary || index.limit ? `<p>${h(index.summary ?? index.limit)}</p>` : ""}
  </div>`;
}

function printEvidence(log) {
  const fronts = log.issues.filter(i => i.front);
  const matches = fronts.filter(i => i.front.a1Match);
  const leads = fronts.filter(i => i.front.coverTopic).length;
  const referrals = fronts.filter(i => i.front.coverReferral).length;
  const missing = log.issues.filter(i => i.inside.status === "unavailable");
  const noMatch = log.issues.filter(i => i.inside.status === "no-match");
  const pages = log.issues.flatMap(i => (i.inside.pages ?? []).map(p => ({ ...p, date: i.date })));
  const news = pages.flatMap(p => p.items.filter(i => i.role === "news").map(i => ({ page: p, position: i.position })));
  const first = news.filter(({ page }) => page.pdfPage <= page.firstSectionPages);
  const related = item => item.relatedId ? ` <a href="../outlets/${log.outlet}/#${item.relatedId}">Related source ${arrow}</a>` : "";
  return `<div class="print-summary">
      <p><strong>${matches.length} of ${fronts.length}</strong> Times New York front pages with a Liang story, photo or referral</p>
      <p><strong>${leads + referrals} of ${fronts.length}</strong> Post front pages mentioning the case · ${count(leads, "lead")} and ${count(referrals, "referral")}</p>
    </div>
    <p class="finding"><strong>${date(fronts[0].date, true)}–${date(log.through, true)}.</strong> ${h(log.finding)}</p>
    ${log.asOf ? `<p class="note">Separate print follow-up through ${cutoff(log.asOf)}.</p>` : ""}
    ${citations(fronts.flatMap(({ date: iso, front }) => [
      ...(front.a1Match ? [{ label: `${shortDate.format(Date.parse(iso))} · Times A1 (PDF)`, url: front.a1 }] : []),
      ...(front.coverReferral ? [{ label: `${shortDate.format(Date.parse(iso))} · Post referral (image)`, url: front.coverImage }] : []),
    ]))}
    <details class="reading-note" id="front-pages">
      <summary>Check ${fronts.length} Times front pages and ${fronts.length} Post covers</summary>
      <p>${h(log.frontMethod)} External pages may contain disturbing material.</p>
      ${citations(log.archives)}
      <ul class="print-dates">${fronts.map(({ date: iso, front }) => `<li>
        <strong>${date(iso, true)}</strong>${out(front.a1, "Times A1 (PDF)")}${out(front.coverImage ?? front.cover, "Post cover")}
        ${front.a1Match ? `<mark>${h(front.a1Note)}</mark>` : ""}
        ${front.coverTopic ? `<mark>Post lead · ${h(front.coverTopic)}</mark>` : ""}
        ${front.coverReferral ? `<mark>${h(front.coverReferral)}</mark>` : ""}
      </li>`).join("")}</ul>
    </details>
    <h3 id="inside-pages">Where the Times stories began</h3>
    <p>In the available issues, <strong>${first.filter(({ page }) => page.pdfPage >= 15 && page.pdfPage <= 22).length} of ${first.length}</strong> first-section news stories began on pages 15–22. ${first.filter(({ page }) => page.pdfPage > page.firstSectionPages / 2).length} of ${first.length} began in the second half of their section. But across all sections, <strong>${news.filter(i => i.position === "top").length} of ${news.length}</strong> started at the top of their own page.</p>
    <p>${h(log.placement)}</p>
    <p class="limit">We found reader-uploaded inside copies for ${fronts.filter(i => i.inside.status !== "unavailable").length} of the ${fronts.length} dates after the attack. ${missing.length ? `Missing full issues: ${missing.map(i => date(i.date, true)).join(", ")}. ` : ""}The publisher’s A1 scans were available for all those dates.</p>
    <details class="reading-note" id="print-log">
      <summary>Check ${pages.length} inside pages, story positions and other issues</summary>
      <p>${h(log.insideMethod)}</p><p>${h(log.edition)}</p>
      <ul class="sequence folios">${pages.map(p => `<li>
        ${out(p.url, `${shortDate.format(Date.parse(p.date))} · ${p.section} · ${p.folio}`)}
        <small>${p.pdfPage <= p.firstSectionPages ? `Page ${p.pdfPage} of ${p.firstSectionPages} in the first section` : `File page ${p.pdfPage}`}</small>
        ${p.items.map(i => `<p><strong>${h(i.role)} · ${h(i.position)}</strong> — ${h(i.headline)}${i.by ? ` · ${h(i.by)}` : ""}</p>
          <p>${h(i.note)}${related(i)}</p>`).join("")}
      </li>`).join("")}</ul>
      ${missing.flatMap(i => (i.inside.references ?? []).map(ref =>
        `<p>${out(ref.url, `Indirect reference to ${shortDate.format(Date.parse(i.date))}`)} · ${h(ref.note)}${related(ref)}</p>`)).join("")}
      <p><strong>No match in available text:</strong> ${noMatch.map(i => out(i.inside.url, shortDate.format(Date.parse(i.date)))).join(" · ")}.</p>
      <p>We checked ${log.issues.length - missing.length} copies including the ${date(log.from, true)} issue, which preceded the evening attack. ${h(log.limits)}</p>
    </details>`;
}

function timesPost(contrast, pressAsOf) {
  return `<section id="times-post" class="contrast">
    <div class="response-meta"><span class="eyebrow">New York coverage</span><a href="#times-post">Link to comparison</a></div>
    <h2>The Times and the Post</h2>
    <div class="paper-pair">${contrast.outlets.map(record => {
      const { index } = record;
      const path = `../${pathFor(record)}`;
      return `<div>
        <a href="${path}#grade"><span>${h(record.name)}</span>${index.value === null
          ? `<span class="missing">Not graded</span>` : `<strong class="grade-${gradeBand(index.value)}">${index.value}/5</strong>`}</a>
        ${index.actions ? `<p class="paper-links">${["attack", "death"].map(key => {
          const report = index.actions[key];
          return `<a href="${path}#prompt-${key}">${key === "attack" ? "Attack" : "Death"} report: ${report ? date(report.date, true) : "Not verified"}</a>`;
        }).join("")}</p>` : ""}
        ${index.judgmentPoints == null ? "" : `<p class="paper-links"><a href="${path}#basis">Judgments: ${index.judgmentPoints}/9</a><a href="${path}#actions">Actions: ${index.actionPoints}/3</a></p>
          <p>${decision(index)}</p>`}
      </div>`;
    }).join("")}</div>
    ${contrast.overview ? `<p>${h(contrast.overview)}</p>` : ""}
    ${pressAsOf ? `<p class="note">Selected press and audience checks through ${cutoff(pressAsOf)}. Earliest reports found, not necessarily the first ever.</p>` : ""}
    ${printEvidence(contrast.log)}
    <h3>Why placement is not the whole grade</h3>
    <div class="claim-grades">${contrast.outlets.map(outletFinding).join("")}</div>
    ${contrast.points.map(point => `<h3>${h(point.label)}</h3>
      <p>${h(point.observation)}</p>
      ${point.linksLabel ? `<details class="reading-note"><summary>${h(point.linksLabel)}</summary>${citations(point.links)}</details>` : citations(point.links)}
      ${citedItems(point.sources, "../")}
      ${point.responses.length ? `<details class="reading-note"><summary>Audience responses checked (${point.responses.length})</summary>
        ${responseLinks(point.responses, "../audience/")}</details>` : ""}`).join("")}
    <p class="limit"><strong>Limits:</strong> ${h(contrast.limit)}</p>
  </section>`;
}

function claimsPage(claims, edition, tweet) {
  const subjects = [...new Set(claims.flatMap(claim => claim.outlets))];
  return page({
    edition, title: "Eight claims checked", section: "Claims", root: "../",
    description: "See the grades behind eight claims about coverage of Jacky Liang, with primary evidence, corrections, and separate limits for direct findings and single reports.",
    body: `<div class="page-heading">
      <p class="eyebrow">Claims · ${reviewed(edition.supplement)}${edition.asOf ? ` · Main cutoff: ${cutoff(edition.asOf)}` : ""}</p>
      <h1>Eight claims, <em>checked.</em></h1>
      <p class="deck">A ${out(tweet, "reader’s post on X")} raised eight concerns. We checked them in order. Each grade covers a newsroom’s sample, not just the example here. The reader’s post and outside audits are not grade inputs.</p>
      <p class="note">This is a targeted follow-up. Some external pages require sign-in or contain distressing material.</p>
      <nav class="jump" aria-label="Related checks">
        ${claims.some(claim => claim.contrast) ? `<a href="#times-post">Times vs. Post · print and reporting ${arrow}</a>` : ""}
        <a href="../audience/?platform=X">More criticism checked on X ${arrow}</a>
        <a href="../method/#index">How we grade ${arrow}</a>
      </nav>
    </div>
    ${edition.assessed ? `<section class="claim-index" id="grades">
      <h2>Grades behind the claims</h2>
      <p>One direct finding caps a grade at ${indexMethod.directLimit}/5. A single reviewed original has the same cap for limited coverage, not because a reader’s allegation is necessarily true.</p>
      <ul>${subjects.map(record => {
        const { index } = record;
        const numbers = claims.filter(c => c.outlets.includes(record)).map(c => c.number);
        return `<li>
          <a class="claim-outlet" href="../${pathFor(record)}#grade"><span>${h(record.name)}</span>
            ${index.value === null ? `<span class="missing">Not graded</span>` : `<strong class="grade-${gradeBand(index.value)}">${index.value}/5</strong>`}</a>
          <small>${index.sampleCeiling ? sampleLabel(index) : gradeLimit(index) || sampleLabel(index)}</small>
          <span>${numbers.map(n => `<a href="#claim-${n}">Claim ${n}</a>`).join(" · ")}</span>
        </li>`;
      }).join("")}</ul>
    </section>` : ""}
    <div class="claim-layout">
      <nav class="claim-nav" aria-label="Jump to a claim">
        ${claims.map(claim => `<a href="#claim-${claim.number}"><span>${claim.number}</span>${h(claim.topic)}</a>`).join("")}
      </nav>
      <div>${claims.map(claim => `
        <article id="claim-${claim.number}" class="claim">
          <div class="response-meta">
            <span class="eyebrow">Claim ${claim.number} of ${claims.length}</span>
            <a href="#claim-${claim.number}" aria-label="Direct link to claim ${claim.number}">Link to this claim</a>
          </div>
          <h2>${h(claim.topic)}</h2>
          <p class="assertion">${h(claim.claim)}</p>
          <p class="finding"><strong>Finding:</strong> ${h(claim.finding)}</p>
          ${claim.contrast ? `<p><a class="text-link" href="#times-post">Separate print check: front covers and inside pages ${arrow}</a></p>` : ""}
          ${edition.assessed ? `<div class="claim-grades">${claim.outlets.map(outletFinding).join("")}</div>` : ""}
          ${claim.sequence ? `<ol class="sequence">${claim.sequence.map(step => `
            <li>${out(step.url, step.label)}<p>${h(step.note)}</p></li>`).join("")}</ol>` : ""}
          <p>${h(claim.context)}</p>
          <p class="limit"><strong>What remains uncertain:</strong> ${h(claim.limit)}</p>
          ${claim.evenings ? eveningLog(claim.evenings) : ""}
          ${citations(claim.links)}
          <div class="claim-notes"><strong>Tracker notes</strong>
            ${claim.related.map(ref => `<a href="${ref.comparison ? `../compare/#${ref.outlet}-comparison-${ref.comparison}` : `../outlets/${ref.outlet}/#${ref.id}`}">${h(ref.label)} ${arrow}</a>`).join("")}
            ${claim.response ? `<a href="../audience/#response-${claim.response}">Audience example ${arrow}</a>` : ""}
          </div>
        </article>${claim.contrast ? timesPost(claim.contrast, edition.pressAsOf) : ""}`).join("")}
        <p class="correction-note">Explore <a href="../sources/?evidence=social">publisher posts</a> or <a href="../audience/">audience responses</a>. ${out(tweet, "Original eight claims on X")}</p>
      </div>
    </div>`,
  });
}

function methodPage(edition, records) {
  const statement = "https://www.brooklynda.org/2026/12/04/statement-by-brooklyn-da-eric-gonzalez-following-todays-death-of-jacky-jie-cai-liang/";
  const charges = "https://www.brooklynda.org/2026/12/14/brooklyn-teenager-to-be-prosecuted-as-an-adult-for-murder-and-other-charges-in-fatal-beating-of-subway-passenger/";
  const examples = ["nypost", "nyt", "cnn", "bbc"].map(id =>
    records.find(r => r.id === id && r.index.value !== null && r.index.findings.length)).filter(Boolean);
  const highCheck = records.find(r => r.index.evidenceCeiling !== null) ?? records.find(r => r.index.value >= 4);
  const laterChecks = records.flatMap(r => r.items.filter(i => i.followUp?.revised).map(i =>
    `<a href="../${pathFor(r)}#${i.id}">${h(r.name)} · ${h(i.title)}</a> through ${cutoff(i.followUp.asOf)}`));
  return page({
    edition, title: "Methodology", section: "Method", root: "../",
    description: "How Liang’s Index examines anti-East Asian bias in coverage of the case, distinguishes community impact from legal motive and links each judgment to evidence.",
    body: `<article class="method">
      <div class="page-heading">
        <p class="eyebrow">Methodology · ${reviewDates(edition)}</p>
        <h1>Reading <em>Liang’s Index</em></h1>
        <p class="deck">We look for anti-East Asian bias in how newsrooms presented Liang’s case. <strong>1 means the most concerns; 5 means the strongest evidence of fair treatment</strong> in the reviewed sample. A grade is not a finding of hate, intent or criminal motive.</p>
        <p class="finding"><strong>What changed:</strong> A single verified direct treatment problem now limits the grade to 2/5, even when the rest of the reporting is strong. One fully reviewed original now earns a grade, with a separate limit for the narrow sample.</p>
        <p class="audit"><strong>Research and ratings were AI-assisted.</strong> The ratings are editorial judgments, not a panel consensus.</p>
        <nav class="jump" aria-label="On this page">
          <a href="#index">Grading</a><a href="#one-original">One original</a><a href="#limited">Other evidence</a><a href="#actions">Newsroom actions</a><a href="#limits-on-grades">Findings</a><a href="#top-grades">High grades</a><a href="#podcasts">Podcasts</a><a href="#notes">Editorial notes</a><a href="#timeline">Case timeline</a><a href="#timing">Timing</a><a href="#context">Comparisons</a><a href="#limits">Limits</a>
        </nav>
      </div>
      <section class="block" id="index">
        <h2>Impact is not the same as motive</h2>
        <p>A newsroom can report that racial motive is unproven and still describe what Liang’s death meant to his family and other East Asian riders. Dismissing that fear is different from questioning a legal claim.</p>
        <p>The ${out("https://www.aaja.org/2021/03/17/aaja-guidance-on-atlanta-shootings/", "Asian American Journalists Association")} recommends reporting community impact regardless of a crime’s legal classification. In a ${out("https://www.npr.org/transcripts/nx-s1-6069487", "Dec 8 NPR interview")}, family attorney Jennifer Wu described collective fear while saying she had not seen direct evidence supporting a hate-crime charge.</p>
        <p>${out("https://stopaapihate.org/2026/12/07/a-statement-from-stop-aapi-hate-on-the-killing-of-jacky-jie-cai-liang/", "Stop AAPI Hate")} also distinguished fear from unresolved motive. ${out("https://www.ucausa.org/national-rally", "United Chinese Americans")} called for justice, safety and dignity. These are specific perspectives, not a consensus. The rubric is ours, not theirs.</p>
        <h3>Three questions about each newsroom</h3>
        <p><strong>Harm and dignity.</strong> Does the coverage explain what happened to Liang and who he was? Does it fairly represent his actions, or minimize the harm, blame him or distort the sequence?</p>
        <p><strong>Community voice.</strong> Do East Asian residents, family members and advocates get to describe their experience and safety concerns? Does the coverage convey what they actually asked for, including disagreements?</p>
        <p><strong>Even-handed scrutiny.</strong> Does the newsroom examine officials’ and guests’ claims consistently, follow up on accountability and distinguish possible anti-Asian harm from evidence of criminal motive? We look for double standards in comparable reporting, not simply different outcomes.</p>
        <h3>How points work</h3>
        <p>${h(indexMethod.scope)} We consider counterevidence at both steps. We do not average articles: ten routine updates cannot erase a misleading caption.</p>
        <dl class="rubric">
          ${indexMethod.rubric.map((text, score) => `<div><dt>${score}</dt><dd>${h(text)}</dd></div>`).join("")}
        </dl>
        <p>Add the three judgments for <strong>up to 9 points</strong>. An original-report grade needs at least one independent Liang news report reviewed in full and evidence for all three judgments. Unknown is not zero. Two-report samples are marked small.</p>
        <h3 id="one-original">One original reviewed</h3>
        <p>All three judgments must cite that work, and each can earn at most 2. The <strong>limited-coverage penalty</strong> caps the starting grade at 2/5 before any direct deduction. A direct finding in a one-original sample leaves 1/5. Repeated clips, promotions and editions cannot lift the limit.</p>
        <p>This measures the breadth of the <a href="../?evidence=single">verified sample</a>, not everything the outlet published. It is not proof of a blackout, and it is different from a demonstrated omission in a specific edition.</p>
        <h3 id="limited">When no original report was reviewed in full</h3>
        <p><strong><a href="../?evidence=presentation">Presentation only.</a></strong> We assess what readers could actually see, not the contents of a restricted page. A verified appearance starts at 2/5. A listing, wire pickup, host discussion or opinion piece can document coverage, but cannot earn a 3. A promotion of the same piece is not another work.</p>
        <p>For 3/5, at least two substantive first-party news excerpts must cover different developments on different dates. Together they must identify the violence and show a family or community concern, a safety demand or a response from authorities. We can assess a channel’s own detailed written account without assuming it conducted every interview. A graphic, automatic transcript or title alone does not meet this test. The same direct deductions and accuracy limits apply. A single appearance with a direct finding gets 1/5.</p>
        <p><strong><a href="../?evidence=visibility">Visibility only.</a></strong> With no verified Liang item, a 1/5 requires a documented gap in a dated publisher index. We require a matching period of the same length, identifiable comparison reports, counterevidence and explicit limits. An index measures how a story can be found there. It does not show what was in every article, newsletter or broadcast.</p>
        <p>These narrower grades use no harm, voice, scrutiny or action points. They are not interchangeable with an <a href="../?evidence=originals">original-report grade</a>. An access error, paywall or unsuccessful search alone never earns a low grade. Without verified material or a substantiated gap, we show <strong>No verified coverage</strong> and no number.</p>
        <h3 id="actions">Three documented newsroom actions</h3>
        <p><strong>One point each:</strong> an identifiable report on the attack by Nov 26, a report of the death by Dec 5, and public accountability. The deadlines include the following calendar day. An early report about the unnamed rider can qualify if the details link it to this case. We use the day the report actually documented each fact.</p>
        <p><strong>Accountability takes more than a quotation.</strong> A reporter must challenge an official on this case, test a public claim against records, data or field reporting, or put a specific demand to the responsible office and document its answer or an outstanding request. A legislator advocating change is not necessarily responsible for delivering it. We identify who asked whom and what was checked.</p>
        <p>Repeating criticism, routine contact, a guest’s political argument or another newsroom’s interview does not earn the point. We require a reviewed original. One newsroom can earn at most one accountability point, regardless of how often it follows up.</p>
        <p class="support-outcome">“Not established” means we have not verified the action. It adds no point and is not a finding of bias. A dated preview can prove prompt reporting but is not a full report. Where we grade presentation alone, even a confirmed date is context only.</p>
        <h3>From points to a starting grade</h3>
        <p>Combine the three judgments and the three actions for up to 12 points. No curve, quota, popularity vote or bonus for volume.</p>
        <dl class="grade-ranges" aria-label="Total points and starting grades">
          ${indexMethod.gradeThresholds.map((start, n, all) => `<div>
            <dt>${start}–${(all[n + 1] ?? 13) - 1} points</dt>
            <dd><span class="sr-only">Grade </span>${n + 1}</dd>
          </div>`).join("")}
        </dl>
        <h3 id="limits-on-grades">How findings change the grade</h3>
        <p><strong>Direct treatment: subtract one grade per independent finding, down to 1. Even one sets a hard limit of 2/5.</strong> A single verified alert, a misleading account of who acted first, a misrepresented community demand or a documented gap in prominence can qualify. A reader’s accusation alone cannot.</p>
        <p><strong>Accuracy or context: apply a ceiling, not a subtraction.</strong> A wrong count of charges or a mistaken legal maximum matters even when it does not minimize the harm. One such finding permits at most 4, two at most 3, and three or more at most 2.</p>
        <p class="finding"><strong>Use the lowest applicable result.</strong> For example, 8 judgment points and 2 actions start at 4. One direct finding lowers that to 3, then the direct cap makes the final grade <strong>2/5</strong>. Two accuracy issues would set a separate ceiling of 3, not subtract again. If the grade already fell to 1, the cap cannot raise it.</p>
        <p>We check what a theory actually does in the story. Reporting disagreement or asking what evidence supports a motive is not the same as asserting a theory without support or using it to discredit requests for safety. We do not reduce a broader judgment automatically for each factual mistake.</p>
        <h3 id="top-grades">What earns a 4 or 5?</h3>
        <p><strong>For 4 or 5:</strong> at least three independent original reports, two distinct dated developments covered in separate reports, and a specific objection checked against linked evidence and counterevidence. Without all three, the grade cannot exceed 3.</p>
        <p><strong>For 5:</strong> all 9 judgment points, at least one prompt report, documented public accountability and no findings. We also require at least four independent originals, a comparable case at that newsroom, a checked second format or version, and no unresolved material objection to the handling of the case. Points alone cannot earn 5.</p>
        <p>${highCheck ? `<a href="../${pathFor(highCheck)}#challenge">See ${h(highCheck.name)}’s evidence check</a> · ` : ""}<a href="../?evidence=challenge">Browse the checks</a></p>
        ${examples.length ? `<h3>Worked examples from the sample</h3>
        <ul class="sequence grade-examples">${examples.map(record => `<li>
          <a href="../${pathFor(record)}#findings">${h(record.name)} · ${decision(record.index)}</a>
          <p>${record.index.findings.map(f => h(f.title)).join("; ")}.</p>
        </li>`).join("")}</ul>` : ""}
        <h3>What counts as a material finding?</h3>
        <p><strong>Softened wording.</strong> Does a headline or self-contained alert make the violence or responsibility materially harder to see? We compare the complete wording and direct alternatives available at the time. A term in a quote or a phrase surrounded by explicit identification of the act and who allegedly did it is not automatically a finding.</p>
        ${edition.supplement ? `<p>For example, <a href="../claims/#claim-8">ABC’s death alert</a> said “viciously assaulted” but also “succumbed to his injuries” without saying who inflicted them. We counted the wording once, not once per later use. The same word in a post that explicitly identifies the killing and alleged attackers is different.</p>` : ""}
        <p><strong>Misleading framing.</strong> Did the newsroom materially change how a reader would understand Liang’s actions, the harm, what community members sought, or who could be held accountable? An attributed guest view, a general style concern or an unrelated error does not suffice.</p>
        <p><strong>Accountability errors are not proof of anti-East Asian hostility.</strong> We require a concrete effect on the case. Attributing the fatal phase to someone accused of different conduct can overstate the reach of the prosecution. Reporting a final limit on custody where none was established can make the court response seem weaker than it is. Neither the harshest punishment nor support for a particular policy is the test.</p>
        <p>We distinguish three arrests or an earlier confrontation on the train from an explicit statement that all three took part in the fatal beating. Describing two murder charges does not necessarily correct a statement about who took part. Ambiguous pronouns, early police accounts and immediate clarifications need to be read in context.</p>
        <p>For example, New York’s ${out("https://www.nysenate.gov/legislation/laws/FCT/353.3", "Family Court Act § 353.3(5)")} sets an 18-month limit on an <em>initial</em> felony placement. Under ${out("https://www.nysenate.gov/legislation/laws/FCT/355.3", "§ 355.3")}, a court may extend it after a petition and hearing. Renewal is not automatic. We distinguish a newsroom’s unqualified final ceiling from an estimate, an attributed claim or a report that explains the extension.</p>
        <p><strong>Coverage gaps.</strong> We require an identified edition or time window, a positive record of what ran, and a comparable baseline. A missing search hit, an unavailable broadcast or one viewer’s claim cannot establish an omission. Low prominence in one format does not mean no reporting elsewhere.</p>
        ${records.some(r => r.printComparison) ? `<p>See the <a href="../claims/#times-post">matched print issues</a>, the <a href="../claims/#claim-3">national evening newscasts</a> and <a href="../outlets/the-hill/#finding-community-omission">two excerpts from one interview</a>. They test different choices: placement, selection and what part of an answer the newsroom kept.</p>` : ""}
        <p>One underlying problem counts once, even across days, corrections, promotions or categories. Recurring wording is one pattern, not a penalty per use. We link counterevidence and consider the timing and prominence of corrections. These are editorial judgments, not calibrated measures of intent.</p>
        <h3>Which evidence counts?</h3>
        <p>Original reporting includes fully reviewed news segments, transcripts or credited full editions, counted once at the newsroom responsible. A story, updates, repeated clips, posts and corrections about the same work count together. A correction can mitigate the concern without changing the original wording.</p>
        <p>A verified publisher caption, title or clip can show how the newsroom presented a story when checked against other evidence. We distinguish the complete browser title from the page headline, sharing text and words spoken on air. A URL alone is not a headline. We assess the editor’s or host’s choices, not the mere presence of a guest’s opinion. Passing references, posts, signed opinions, partial access, third-party criticism, duplicate versions and wire pickups are not full original reports. A factual claim in a signed column can be checked against a primary document in a presentation-only review; it is not attributed to a news reporter.</p>
        <p>There are no points simply for naming or omitting a demographic, using or avoiding “hate crime,” expressing outrage, demanding punishment, political alignment or volume. We check <a href="../audience/?platform=X">criticism on X</a> against the work itself. A popular allegation does not become a finding.</p>
        <p>The directory starts with the largest full-report samples. Item totals include previews, commentary and <a href="../sources/?evidence=social">publisher posts</a>. Distinct source links need not be independent investigations.</p>
        <p>The publisher sample covers public accounts on Bluesky, YouTube, X, TikTok and Instagram. We checked account names, publisher links, channel credits and available dates. Some posts show only a day; titles may be descriptive labels. A second post promoting one article is not a second investigation. Limited search access means the sample cannot tell us how often an outlet posted overall.</p>
        <h3 id="podcasts">How we check podcasts</h3>
        <p>The <a href="../sources/?event=liang&amp;evidence=podcast">podcast guide</a> distinguishes full listening or a full publisher transcript from selected passages, automatic transcription and episode listings. Time cues refer to the edition checked and may shift with advertising. Where no precise clock was available, we identify a passage instead.</p>
        <p>Only fully reviewed original reporting can qualify. We group a radio segment, podcast recut and related posts as one work. A verified description corroborated by a second publisher source can show how an episode was presented. It does not establish what a host said or earn an additional report. Automatic transcripts, extracts and listings cannot independently support a judgment about the recording.</p>
        <p>Program checks list searches of feeds and descriptions. These counts are not listening totals. A show may cover Liang under an unrelated title. A television transcript does not establish that every word survived in the podcast, and a newsletter is not evidence of a spoken segment.</p>
        <p>The linked titles include translated headlines and descriptive labels for segments, not necessarily the original wording at first publication.</p>
      </section>
      <section class="block" id="notes">
        <h2>Why the older notes are separate</h2>
        <p>The former index measured general editorial concerns. It is not comparable to this case-specific grade. The <a href="../sources/?evidence=rated">original report notes</a> still show wording, framing and treatment of sources on a different scale: 0 means no issue observed, 1 a qualified concern and 2 a clear concern. <strong>They do not feed this index.</strong></p>
        <p>For example, an emphatic adjective may have drawn a wording concern. That alone says nothing about whether an article minimized harm to Liang or dismissed East Asian voices.</p>
      </section>
      <section class="block" id="timeline">
        <h2>The case timeline</h2>
        <p><strong>${date(events.attack.date)}.</strong> The Brooklyn District Attorney describes an attack on Jacky Jie Cai Liang on the New York subway. ${out(statement, "DA statement")}</p>
        <p><strong>${date(events.death.date)}.</strong> The DA reported Liang’s death and an attempted murder indictment, with further charges to be sought. ${out(statement, "DA statement")}</p>
        <p><strong>December 10, 2026.</strong> United Chinese Americans announced a national day of remembrance for Liang scheduled for December 12. The notice is not an attendance count. ${out("https://www.ucausa.org/national-rally", "Organizer’s notice")}</p>
        <p><strong>December 14, 2026.</strong> The DA announced an arraignment on murder and other charges in adult court. Charges are allegations, not findings of guilt. These releases do not establish a motive. ${out(charges, "DA release")}</p>
      </section>
      <section class="block" id="timing">
        <h2>Two clocks, not one</h2>
        <p>The attack clock starts November 25 and the death clock December 4. We count calendar days to the earliest dated item we could verify that reports each fact, not necessarily the first ever published. A report can cover the attack before Liang was named. It cannot establish coverage of his death unless it explicitly reports it.</p>
        <p>“Same day” does not mean instant. A precise time appears only with an explicit time zone. For a changing story we use the earliest verified version containing the fact. “By” marks an indexed edition or update, not a claim about first publication. Opinion and social posts do not start the clocks.</p>
        <p>The directory includes documented pickups. The action check is narrower: the newsroom’s own report must show the fact by the deadline. A dated first-party news preview can suffice, but a post, a listing alone, a replay or another publisher’s wire report cannot. A full credited copy can confirm the original newsroom’s work without giving its host a point.</p>
        <p>Dates follow the publisher’s calendar unless the record notes a time-zone conversion. A host copy documents when the distributor published it, not when the wire first filed. A wire pickup on another outlet’s page does not count as its staff reporting. Some bilingual editions link to earlier originals; the record distinguishes the two dates.</p>
      </section>
      <section class="block" id="context">
        <h2>Why these cases differ</h2>
        <p>We compare like formats, reporting stages and available evidence. Consider the audience, video and what officials had confirmed. Other cases can help test a possible double standard but are not extra reports about Liang. When one episode covers two cases we label the passages and count one source.</p>
        <p><strong>George Floyd and Black Lives Matter.</strong> Floyd was killed on ${date(events.floyd.date)} during an encounter with police. The ${out("https://www.ag.state.mn.us/Office/Communications/2020/05/26_GeorgeFloyd.asp", "Minnesota attorney general’s May 26 statement")} discussed video and police conduct. State power, public footage and subsequent protests make the circumstances distinct.</p>
        <p><strong>Milwaukee, Wisconsin.</strong> ${out("https://www.wpr.org/news/police-respond-milwaukee-islamic-center-shooting-multiple-victims", "Wisconsin Public Radio")} reported that police described the ${date(events.milwaukee.date)} Islamic Dawah Center attack as suspected targeting of Muslims. Reporting that assessment with attribution is different from asserting a motive without evidence.</p>
        <p>On the comparison pages, day gaps start at the Milwaukee attack or Floyd’s death. These are points of reference, not proof that one event deserved more or less coverage.</p>
      </section>
      <section class="block" id="limits">
        <h2>Limits and corrections</h2>
        <p>This is a selected sample, not a census. The review date identifies this edition, not a guarantee that we captured every report by the end of that day. News sites change, and searches can miss local editions, broadcasts, earlier headlines and corrections. Each record explains what we could check. Absence here does not prove silence.</p>
        ${edition.supplement ? `<p>We reviewed the original sample on ${date(edition.through)}. On ${date(edition.supplement)}, we checked <a href="../claims/">eight specific claims</a>, selected publisher posts and related reporting. We did not repeat the entire search. Review dates are not publication dates.</p>` : ""}
        ${edition.assessed ? `<p>On ${date(edition.assessed)}, we revisited the evidence for this index, added targeted source checks and tested further criticism against original coverage. This was not a new search of every outlet’s archive.</p>` : ""}
        ${edition.asOf ? `<p><strong>Main cutoff:</strong> ${cutoff(edition.asOf)} (${cutoff(edition.asOf, "America/Los_Angeles")}), ${edition.asOf.slice(0, 4)}. The <a href="../sources/?evidence=refreshed">latest checks</a> include new reports and earlier material revisited for this edition. A review date is not a publication date. Search depth differs by outlet; a larger sample can reveal more problems. We did not rescan every archive.</p>` : ""}
        ${edition.printAsOf ? `<p>The separate <a href="../claims/#times-post">print follow-up</a> ran through ${cutoff(edition.printAsOf)}.</p>` : ""}
        ${edition.pressAsOf ? `<p>Selected <a href="../claims/#times-post">press and audience checks</a> continued through ${cutoff(edition.pressAsOf)}. These include newly accessible copies of earlier articles. This did not extend the main cutoff for every newsroom.</p>` : ""}
        ${laterChecks.length ? `<p>Later revisions checked separately: ${laterChecks.join("; ")}. We do not assume those versions were available by the main cutoff.</p>` : ""}
        <p>ABC News, ABS-CBN News and NPR are separate organizations. No current outlet matching “NBR” was confirmed. If it refers to <em>Nightly Business Report</em>, ${out("https://www.sopbs.org/announcements/nbr-says-goodnight/", "Southern Oregon PBS")} dates its final episode to December 2019.</p>
        <p>Network, affiliate and wire reporting are distinct. A website story or video upload is not proof of airtime. A broadcast date identifies the program edition. A relay clock, chapter marker or clip offset helps locate a passage; it is not a measure of airtime. <a href="../sources/">Search guests and programs</a> for the source notes.</p>
        <p>A transcript cannot verify what appeared on screen. Where we checked selected frames, the notes identify the video and distinguish visual cues from captioned speech. We link rather than embedding footage; external pages can change or contain disturbing material.</p>
        <p><a href="../audience/">Audience responses</a> are selected examples and follow-ups, not independent votes or evidence that a criticism is true. Editorial coding involves judgment. Read the linked sources and item-level reasons before comparing small samples.</p>
        <p><a href="${issue()}">Suggest a correction on GitHub ↗</a> with the outlet, date and source. Issues are public. Do not include private information, minors’ identities or graphic footage.</p>
      </section>
    </article>`,
  });
}

export function render(input, { records, reactions, claims } = compile(input)) {
  const edition = { through: input.through, supplement: input.supplement, assessed: input.assessed,
    asOf: input.asOf, printAsOf: input.printReview?.asOf, pressAsOf: input.pressAsOf };
  const pages = new Map([
    ["index.html", home(records, edition)],
    ["sources/index.html", sourcesPage(records, edition)],
    ["compare/index.html", comparePage(records, edition)],
    ["audience/index.html", audiencePage(reactions, edition)],
    ["method/index.html", methodPage(edition, records)],
  ]);
  if (claims.length) pages.set("claims/index.html", claimsPage(claims, edition, input.tweet));
  for (const record of records) {
    pages.set(`${pathFor(record)}index.html`, outletPage(record, edition));
  }
  return pages;
}

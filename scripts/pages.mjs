import { changes, compile, dateBases, daysAfter, dimensions, discussions, events, levels, media, minimum, platforms, reviews, scopes } from "./model.mjs";

const repo = "https://github.com/andyischaos/liang-media-tracker";
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const longDate = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const editionDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const deduction = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const escapes = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const h = value => String(value).replace(/[&<>"']/g, char => escapes[char]);
const count = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;
const date = (iso, short = false) => `<time datetime="${iso}">${(short ? shortDate : longDate).format(Date.parse(iso))}</time>`;
const reviewed = iso => `Reviewed <time datetime="${iso}">${editionDate.format(Date.parse(iso))}</time>`;
const reviewDates = ({ through, supplement }) => supplement
  ? `Base: ${date(through, true)} · Selected checks: ${date(supplement, true)}, ${supplement.slice(0, 4)}`
  : reviewed(through);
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
  { key: "score", label: "Liang’s Index", note: "Higher is fairer", asc: ["low", "Low · most concerns"], desc: ["high", "High · fairest"] },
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
        ["", "All records"], ["liang", "Liang items"], ["rated", "Grade available"], ["sparse", "Insufficient data"],
        ["cross", "Across cases"], ["within", "Within Liang"], ["social", "Publisher posts"], ["reactions", "Audience reactions"], ["gap", "No Liang item found"],
      ])}</div>
      ${select("sort", "Sort by", [["", "Most rated items"], ...columns.flatMap(col => [col.asc, col.desc])])}`);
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

function score({ index, liang }) {
  const { value } = index;
  const sample = `<small>${liang.length ? `${index.count} of ${liang.length} rated` : "No Liang items"}</small>`;
  if (value === null) return `<div class="score"><span class="missing">Insufficient data</span>${sample}</div>`;
  const band = value <= 3 ? "low" : value >= 8 ? "high" : "mid";
  return `<div class="score grade-${band}">
    <strong aria-hidden="true">${value}<span>/10</span></strong>
    <meter min="1" max="10" optimum="10" value="${value}" aria-label="Liang’s Index"
      aria-valuetext="${value} out of 10; higher is fairer in this sample"></meter>
    ${sample}
  </div>`;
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
  if (reactions.length) flags.push("reactions");
  return `<tr data-name="${searchText(record)}" data-medium="${record.medium}" data-scope="${record.scope}"
      data-outlet="${h(record.name)}" data-country="${h(record.country)}"
      data-evidence="${flags.join(" ")}" data-attack="${attack?.date ?? ""}" data-death="${death?.date ?? ""}"
      data-score="${index.value ?? ""}" data-items="${liang.length}">
    <th scope="row"><a href="${pathFor(record)}">${h(record.name)}</a>
      <small>${meta(record)}<span class="mobile-base"> · ${locationLabel(record)}</span></small></th>
    <td class="base">${locationLabel(record)}</td>
    <td><span class="cell-label">Attack report</span>${timing(attack)}</td>
    <td><span class="cell-label">Death report</span>${timing(death)}</td>
    <td class="amount"><span class="cell-label">Liang items</span><strong>${liang.length}</strong>
      <small>${[record.posts.length && count(record.posts.length, "post"), pairCounts(comparisons)].filter(Boolean).join(" · ")
        || count(record.sourceCount - liang.length, "other source")}</small></td>
    <td><span class="cell-label">Liang’s Index</span>${score(record)}
      ${index.atMinimum ? `<small class="minimum">Small sample</small>` : ""}</td>
    <td class="go">${arrow}</td>
  </tr>`;
}

function home(records, edition) {
  const items = records.reduce((n, outlet) => n + outlet.liang.length, 0);
  const rated = records.filter(outlet => outlet.index.value !== null).length;
  return page({
    edition, title: "Who covered Liang?", section: "Coverage", root: "./", interactive: true,
    description: "Compare reporting on Jacky Jie Cai Liang and check eight claims about coverage. Liang’s Index grades fairness from 1 to 10. Higher is fairer in the sample.",
    body: `<section class="intro" aria-labelledby="title">
      <div>
        <p class="eyebrow memorial">In memory of Jacky Jie Cai Liang</p>
        <h1 id="title">Who covered <em>Liang?</em></h1>
        <p class="deck">Compare ${count(items, "item")} on the Brooklyn subway attack and Liang’s death. <a class="text-link" href="method/#timeline">Case timeline ${arrow}</a></p>
      </div>
      <img class="illustration" src="press.svg" width="220" height="180" alt="">
      <aside class="primer">
        <h2><mark>Liang’s Index</mark> <span>1–10</span></h2>
        <p><span class="grade-key"><b class="grade-low">1 · More concerns</b><b class="grade-high">10 · Fairer</b></span>
          We check this sample for bias in wording, framing and use of sources, not speed.</p>
        <a class="text-link" href="method/#index">Grading rules ${arrow}</a>
      </aside>
    </section>
    ${edition.supplement ? `<aside class="follow-up" aria-label="Latest review">
      <span class="eyebrow">${date(edition.supplement, true)} follow-up</span>
      <a href="claims/">CBS’s courthouse video + 7 more claims ${arrow}</a>
      <a href="sources/?evidence=social">Publisher posts ${arrow}</a>
    </aside>` : ""}
    <section aria-label="Coverage directory" class="directory">
      ${filters()}
      ${resultLine(records.length, "outlet", `<span id="rated">${rated}</span> graded · Earliest found · Nov 25 attack / Dec 4 death`)}
      <table>
        <caption class="sr-only">Outlets, country or territory, earliest documented reports, item counts and Liang’s Index. Higher grades mean fairer coverage in the sample. Open an outlet for its evidence.</caption>
        <thead><tr>${columns.map(column).join("")}<th scope="col"><span class="sr-only">Record</span></th></tr></thead>
        <tbody id="results">${records.map(row).join("")}</tbody>
      </table>
      <p class="footnote">Grades describe the sample, not the whole outlet. Small samples can change sharply. “Insufficient data” means no grade. Flags mark the newsroom’s country or territory. A missing date is not evidence of silence. <a href="method/#timing">Timing rules</a>.</p>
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
      <p class="deck">Compare Liang coverage with reporting on the Milwaukee mosque attack or George Floyd’s killing and the 2020 Black Lives Matter protests. “Within Liang” compares guests and formats on this case alone. Neither kind changes the index.</p>
      <a class="text-link" href="../method/#context">Why these cases differ ${arrow}</a>
      ${highlights.length ? `<nav class="jump" aria-label="Selected comparisons">${highlights.join("")}</nav>` : ""}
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

function sourceKind(item) {
  if (item.review === "social") return "social";
  if (item.material) return item.material;
  if (["aired", "upload", "listing", "program"].includes(item.dateBasis)) return "tv";
  return "article";
}

function formatLabel(item) {
  return [item.platform, changes[item.change], item.format].filter(Boolean).join(" · ");
}

function sourceResult(record, item) {
  const kind = sourceKind(item);
  const tags = [kind];
  if (item.change) tags.push("changes");
  if (item.voices) tags.push("voices");
  if (item.sampled) tags.push("sampled");
  if (item.sampled || item.clip || kind === "tv" || kind === "audio") tags.push("program");
  if (item.signals) tags.push("rated");
  const notes = `../${pathFor(record)}#${item.id}`;
  return `<article class="result" data-event="${item.case}" data-medium="${record.medium}" data-evidence="${tags.join(" ")}"
    data-platform="${h(item.platform ?? "")}">
    <div>
      <strong>${h(record.name)}</strong>
      <small>${h(caseLabel(item))}</small>
      <small>${date(item.date)}${kind === "social" ? ` · <mark>Publisher post</mark>` : item.dateBasis ? ` · ${dateBases[item.dateBasis]}` : ""}</small>
    </div>
    <div>
      <h2><a href="${notes}">${h(item.title)}</a></h2>
      <p class="byline">${h([formatLabel(item), item.by].filter(Boolean).join(" · "))}</p>
      ${unavailableNotice(item)}
      <p>${h(kind === "social" ? item.observation : item.voices ?? item.observation)}</p>
      ${kind === "social" && item.words ? `<p class="post-note"><strong>Wording:</strong> ${h(item.words)}</p>` : ""}
      ${kind === "social" && item.voices ? `<p class="post-note"><strong>Voices:</strong> ${h(item.voices)}</p>` : ""}
      <div class="citations">
        <a href="${notes}">Read source notes ${arrow}</a>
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
  const networks = [...new Set(posts.map(post => post.platform))].sort();
  const publishers = records.filter(record => record.posts.length).length;
  const highlights = items.filter(({ item }) => item.review === "social" && item.highlight);
  const options = select("event", "Case", [
    ["", "All cases"], ["liang", "Jacky Liang"], ["milwaukee", "Milwaukee"], ["floyd", "George Floyd / BLM"],
  ]) + select("medium", "Outlet medium", [["", "All outlet types"], ...media.map(name => [name, name])])
    + select("evidence", "Material", [
      ["", "All material"], ["social", "Publisher posts"], ["changes", "Updates & corrections"],
      ["article", "Articles & pages"], ["tv", "TV & video"], ["audio", "Radio & podcasts"],
      ["program", "Shows & clips"], ["sampled", "Video samples"], ["voices", "Speaker notes"], ["rated", "Rated reports"],
    ]) + `<div class="post-options" hidden>${select("platform", "Publisher platform", [
      ["", "All platforms"], ...networks.map(name => [name, name]),
    ])}<p>${count(publishers, "newsroom")} · Publisher posts are separate from <a href="../audience/">audience responses</a>. Neither affects ratings or reporting dates.</p>
    ${highlights.length ? `<nav aria-label="Selected publisher examples" class="citations">
      <strong>Examples:</strong>
      ${highlights.map(({ record, item }) => `<a href="../${pathFor(record)}#${item.id}">${h(item.highlight)}</a>`).join("")}
    </nav>` : ""}</div>`;
  return page({
    edition, title: "Source finder", section: "Sources", root: "../", interactive: true,
    description: "Search source notes by guest, presenter, show, article or outlet. Open the original or go directly to a segment’s context.",
    body: `<div class="page-heading">
      <p class="eyebrow">Source finder · ${reviewDates(edition)}</p>
      <h1>Guests, clips <em>&amp; reports.</em></h1>
      <p class="deck">Search by guest, show, headline or outlet. Notes distinguish descriptions from verified speech and images. External material may be disturbing.</p>
      <nav class="jump search-examples" aria-label="Example searches" hidden>
        <a class="post-link" href="?evidence=social">Publisher posts (${posts.length})</a>
        <a href="?q=Susan+Zhuang">Susan Zhuang</a>
        <a href="?q=Meet+the+Press&amp;evidence=program">Meet the Press</a>
        <a href="?q=The+Lead&amp;medium=Television&amp;evidence=program">The Lead</a>
        <a href="?evidence=sampled">Video frame samples</a>
      </nav>
    </div>
    <section class="directory source-list" aria-label="Source directory">
      ${searchForm("sources", options, "Search guests, shows and stories")}
      ${resultLine(items.length, "item", `Full sample: ${count(unique, "unique source link")} · A single episode can have several case entries`)}
      <div id="results">${items.map(({ record, item }) => sourceResult(record, item)).join("")}</div>
    </section>`,
  });
}

function itemRatings(item, record) {
  if (!item.signals) return "";
  const reportLink = `<a class="source-return text-link" href="#${item.id}">↑ ${h(record.name)} · ${date(item.date, true)} report</a>`;
  return `<div class="ratings">
    <div class="rating-key">Report concerns · 0–2 <a href="#grade">Liang’s Index ${arrow}</a></div>
    ${Object.entries(dimensions).map(([key, { name }]) => {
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
  return `<article class="source" id="${item.id}">
    <a class="source-return text-link" href="#top">↑ ${h(record.name)} overview</a>
    <div class="source-heading">${item.case !== "liang" ? `<span class="eyebrow">${h(caseLabel(item))}</span>` : ""}
      <span>${itemDate(item)}</span> · ${item.dateBasis && item.review !== "social" ? `${dateBases[item.dateBasis]} · ` : ""}${h(formatLabel(item))}${item.sampled ? " · Sampled frames" : ""}
      <a href="#${item.id}" aria-label="Link to notes on ${h(item.title)}">#</a>
    </div>
    <h3>${itemHeading(item)}</h3>
    ${unavailableNotice(item)}
    ${passage(item)}
    ${item.by ? `<p class="byline">${h(item.by)}</p>` : ""}
    <p>${h(item.observation)}</p>
    ${notes.filter(([key]) => item[key]).map(([key, name]) => `<p><strong>${name}:</strong> ${h(item[key])}</p>`).join("")}
    ${item.clip ? `<p>${out(item.clip.url, item.clip.label)}</p>` : ""}
    ${updates.map(([event, day]) => `<p class="note">${events[event].name} documented in an update dated ${date(day)}.</p>`).join("")}
    <p class="access"><strong>${item.review ? reviews[item.review] : "Comparison only"}</strong> · ${h(item.access)}</p>
    ${item.reviewed ? `<p class="note">Follow-up · ${reviewed(item.reviewed)}</p>` : ""}
    ${itemRatings(item, record)}
    ${citations(item.unavailable ? item.links.slice(1) : item.links)}
    ${claims.length || formats.length ? `<div class="citations">
      ${claims.map(claim => `<a href="../../claims/#claim-${claim.number}">Claim ${claim.number}: ${h(claim.topic)} ${arrow}</a>`).join("")}
      ${formats.map(pair => `<a href="#${pairId(record, pair)}">Compare formats and voices ${arrow}</a>`).join("")}
    </div>` : ""}
  </article>`;
}

function response(entry, record) {
  const { id, subject, platform, observation, context, access, matches, coverage, checks } = entry;
  const links = coverage ? [coverage, ...checks] : checks;
  const heading = record ? "h3" : "h2";
  const search = [subject.label, ...matches.map(m => m.name), observation, context].join(" ");
  const anchor = `response-${id}`;
  const restrictions = { X: "X may require sign-in.", Reddit: "Reddit may request browser verification.", YouTube: "Comments may require sign-in." };
  return `<article class="reaction" id="${anchor}" data-name="${h(search)}" data-platform="${platform}" data-kind="${subject.kind}">
    <div class="response-meta">
      <span>${platform} · ${date(entry.date)}${entry.inferred ? ` · <mark>Inferred date</mark>` : ""}</span>
      ${out(entry.url, `Original ${platform === "X" ? "post" : "discussion"}`)}
    </div>
    <${heading}>${h(subject.label)}</${heading}>
    <div class="response-content">
      <div><strong class="eyebrow">Audience response</strong><p>${h(observation)}</p></div>
      <div><strong class="eyebrow">What the sources show</strong><p>${h(context)}</p>
        ${citations(links)}
      </div>
    </div>
    <p class="access"><strong>Limits:</strong> ${h(access)} ${restrictions[platform] ?? ""}</p>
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
      <p class="eyebrow">Audience · ${reviewed(edition.through)}</p>
      <h1>What people <em>questioned.</em></h1>
      <p class="deck">These public posts, comments and follow-ups are examples, not a poll or a count of independent people. We compare each with the available record. None affect Liang’s Index.</p>
      <details class="reading-note">
        <summary>How we selected and dated responses</summary>
        <p>We looked for public discussion in English and Chinese about wording, visibility, guests, clips and comparisons. The sample includes replies that dispute earlier claims. Multiple entries can come from one thread or account. We can’t verify identities, affiliations or what someone read or watched.</p>
        <p>We paraphrase rather than display handles. A source linked for context is not necessarily one the reader cited. Dates for Reddit and X use New York time. YouTube dates are estimates from relative ages and upload dates. Wenxuecity dates follow the page without an identified time zone.</p>
        <p>Searches and replies were sometimes restricted. Links can require sign-in or browser verification and may show names or disturbing material. We do not embed posts or footage.</p>
      </details>
      <nav class="jump" aria-label="Selected discussions">${reactions.filter(entry => entry.highlight).map(entry =>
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

function measure(part, graded) {
  const { name, key, reports, penalty } = part;
  if (!part.count) return `<p class="missing">${name} · Not rated</p>`;
  const evidence = reports.toSorted((a, b) => b.signals[key][0] - a.signals[key][0]);
  return `<details class="measure">
    <summary>${name} ${graded ? `<span class="deduction">${penalty ? `−${deduction.format(penalty / part.count)}` : "0"}</span>` : ""}
      <small>${part.clear} clear · ${part.qualified} qualified · ${part.count} rated</small>
    </summary>
    ${graded ? `<p>${count(penalty, "point")} across ${count(part.count, "rating")}.</p>` : ""}
    <ul>${evidence.map(item => `<li>
      <small>${date(item.date, true)} · ${levels[item.signals[key][0]]}</small>
      <a href="#rating-${item.id}-${key}">${h(item.title)}</a>
    </li>`).join("")}</ul>
  </details>`;
}

function scorecard(record) {
  const { index } = record;
  const graded = index.value !== null;
  return `<aside class="scorecard" aria-label="Fairness grade and timing">
    <section id="grade">
      <a class="source-return text-link" href="#top">↑ ${h(record.name)} overview</a>
      <h2><mark>Liang’s Index</mark> · 1–10</h2>${score(record)}
      <p>${graded ? "Higher grades mean fairer coverage in this sample, not necessarily overall."
        : "A grade needs at least two rated reports for each measure. Missing evidence does not count as a zero."}</p>
      ${index.atMinimum ? `<p class="caution"><strong>Small sample.</strong> ${index.count === minimum ? "Only two reports were rated. Each accounts for half of every average." : "A measure has just two ratings. One report can change the grade sharply."}</p>` : ""}
      ${index.count ? `<h3>${graded ? "Average deductions from 10" : "Individual ratings only"}</h3>
        ${index.parts.map(part => measure(part, graded)).join("")}
        <p class="note">Open a measure for the evidence.${graded ? " We round only the final grade. It cannot fall below 1." : ""}</p>` : ""}
      <a class="text-link" href="../../method/#index">Grading rules ${arrow}</a>
    </section>
    <section>
      <h2>Earliest documented</h2>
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
  const updated = record.items.filter(item => item.reviewed).length;
  const stamp = updated && updated < record.items.length ? reviewDates(edition)
    : reviewed(updated ? edition.supplement : edition.through);
  return page({
    edition, title: name, section: "Coverage", root: "../../", record,
    description: `${name} on Liang’s Index: ${record.index.value === null ? "insufficient evidence for a grade" : `${record.index.value}/10 for fairness in the sample`}. See the report ratings, evidence and coverage dates.`,
    body: `<div class="page-heading">
      <a href="../../" class="text-link">← All outlets</a>
      <h1>${h(name)}</h1><p class="eyebrow">${locationLabel(record)} · ${meta(record)} · ${stamp}</p>
      <p class="audit">${record.desk ? `<strong>${h(record.desk)}.</strong> ` : ""}${h(record.audit)}</p>
      ${citations(record.links)}
      ${sharedSources(record.items, record.sourceCount)}
      <nav class="jump" aria-label="On this page">
        <a href="#grade">${record.index.value === null ? "Why no grade?" : "Grade breakdown"}</a>
        <a href="#liang">Coverage (${reporting.length})</a>
        ${posts.length ? `<a href="#posts">Publisher posts (${posts.length})</a>` : ""}
        ${comparisons.length ? `<a href="#comparisons">Comparisons (${pairCounts(comparisons)})</a>` : ""}
        ${other.length ? `<a href="#context">Other cases (${other.length})</a>` : ""}
        ${reactions.length ? `<a href="#audience">Audience (${reactions.length})</a>` : ""}
        ${record.claims.map(({ number }) => `<a href="../../claims/#claim-${number}">Claim ${number} review ${arrow}</a>`).join("")}
      </nav>
    </div>
    <div class="record">
      ${scorecard(record)}
      <div>
        <section id="liang" class="block">
          <h2>Liang coverage</h2>
          ${reporting.length ? reporting.map(item => source(item, record)).join("") :
            `<p>No dated Liang report was verified in this search. This does not establish that ${h(name)} published nothing.</p>`}
        </section>
        ${posts.length ? `<section id="posts" class="block">
          <h2>Publisher posts</h2>
          <p>These are newsroom posts, not audience responses. Posting times are not airtime. We review the presentation separately from the index and news timeline. <a href="../../sources/?evidence=social">All publisher posts</a></p>
          ${posts.map(item => source(item, record)).join("")}
        </section>` : ""}
        ${comparisons.length ? `<section id="comparisons" class="block">
          <h2>Side by side</h2>${comparisons.map(pair => comparison(record, pair)).join("")}
          <p class="note"><a href="../../method/#context">Different facts and reporting conditions</a> limit what comparisons can show. They do not affect the grade.</p>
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

function claimsPage(claims, edition, tweet) {
  return page({
    edition, title: "Eight claims checked", section: "Claims", root: "../",
    description: "What CBS’s courthouse caption left out, how the network responded and what the evidence shows about seven other claims on X.",
    body: `<div class="page-heading">
      <p class="eyebrow">Follow-up · ${reviewed(edition.supplement)}</p>
      <h1>Eight claims, <em>checked.</em></h1>
      <p class="deck">A ${out(tweet, "reader’s post on X")} raised eight concerns about Liang coverage. We checked them in order against the available articles, posts, clips and transcripts. The post and outside audits do not count toward Liang’s Index.</p>
      <p class="note">This is a targeted follow-up to the ${date(edition.through, true)} review. Some external pages require sign-in or contain distressing material.</p>
    </div>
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
        </article>`).join("")}
        <p class="correction-note">Explore <a href="../sources/?evidence=social">publisher posts</a> or <a href="../audience/">audience responses</a>. ${out(tweet, "Original eight claims on X")}</p>
      </div>
    </div>`,
  });
}

function methodPage(edition) {
  const statement = "https://www.brooklynda.org/2026/12/04/statement-by-brooklyn-da-eric-gonzalez-following-todays-death-of-jacky-jie-cai-liang/";
  const charges = "https://www.brooklynda.org/2026/12/14/brooklyn-teenager-to-be-prosecuted-as-an-adult-for-murder-and-other-charges-in-fatal-beating-of-subway-passenger/";
  return page({
    edition, title: "Methodology", section: "Method", root: "../",
    description: "How Liang’s Index grades fairness from 1 to 10, why clear and recurring concerns cost more, and what the reporting sample can show.",
    body: `<article class="method">
      <div class="page-heading">
        <p class="eyebrow">Methodology · ${reviewDates(edition)}</p>
        <h1>Reading <em>Liang’s Index</em></h1>
        <p class="deck">Liang’s Index is a fairness grade. <strong>1 means the most concerns; 10 is fairest</strong> in the reports reviewed. It does not measure political alignment, intent or an outlet’s overall reliability.</p>
        <p class="audit"><strong>Research and ratings were AI-assisted.</strong> The ratings are editorial judgments, not a panel consensus.</p>
        <nav class="jump" aria-label="On this page">
          <a href="#index">Grading</a><a href="#timeline">Case timeline</a><a href="#timing">Timing</a><a href="#context">Comparisons</a><a href="#limits">Limits</a>
        </nav>
      </div>
      <section class="block" id="index">
        <h2>From report concerns to a fairness grade</h2>
        <p><strong>Scale change.</strong> Higher numbers used to mean more concerns. Higher grades now mean fairer coverage, with steeper deductions for clear concerns. The report ratings have not changed. Old and new numbers are not directly comparable.</p>
        <p>Each report has up to three <strong>concern ratings, not grades</strong>: 0 means no issue observed, 1 a qualified concern and 2 a clear, documented concern. A 0 costs nothing. An unknown is left out, not treated as a 0.</p>
        <h3>Three questions per report</h3>
        <p><strong>Wording.</strong> Does the newsroom itself use loaded language or make an accusation in its own voice? A clearly attributed quote is not the reporter’s assertion.</p>
        <p>Emphatic wording can be factually defensible. We treat “brutal” in the newsroom’s own headline or opening as a qualified concern about emphasis, not a falsehood. The same word in an attributed statement is not scored as the reporter’s language. A direct insult by a reporter is stronger evidence.</p>
        <p><strong>Framing.</strong> Do the headline, emphasis or visuals materially mislead about the reporting underneath? Does the story present a disputed claim as settled?</p>
        <p><strong>Treatment of sources.</strong> When a guest or source makes a contested claim, does the reporter or host supply relevant context? A guest’s view alone is not the outlet’s view.</p>
        <h3>Fixed penalties per rating</h3>
        <dl class="weights">${Object.values(dimensions).map(({ name, qualifiedCost, clearCost }) =>
          `<div><dt>${name}</dt><dd>Qualified: ${qualifiedCost} points · Clear: ${clearCost} points</dd></div>`).join("")}</dl>
        <p>A clear concern costs three times as much as a qualified one. Misleading framing or unchallenged claims weigh more than word choice. These weights are editorial choices, not statistically calibrated. There is no curve: another outlet’s grades cannot change this one.</p>
        <p><strong>Start at 10.</strong> For each measure, total its penalties and divide by the number of reports rated on that measure. Subtract the three averages from 10. Keep the result at or above 1 and round only the final grade, with halves rounded up. The averages shown on outlet pages are shortened to two decimal places for display only.</p>
        <p>The colors are a reading aid: red for 1–3, amber for 4–7 and green for 8–10. They do not affect the calculation.</p>
        <p class="worked-example"><strong>Example: four reports.</strong> Two qualified wording concerns cost 4 points, averaging 1 per report. Three qualified framing concerns and one clear one cost 18, averaging 4.5. No source concerns were observed in any of the four. Subtracting 1, 4.5 and 0 from 10 leaves 4.5, which rounds to <strong>5/10</strong>.</p>
        <h3>What counts</h3>
        <p>Each measure needs at least ${minimum} distinct, fully reviewed original Liang news reports. Otherwise the outlet shows <strong>Insufficient data</strong>. One concern in ten reports costs less than one in two. A single report can move a small sample sharply, and a high grade does not prove neutrality.</p>
        <p>Only accessible full reporting, complete transcripts or reviewed broadcast segments qualify. A complete authorized copy can support an assessment of its originating newsroom, not a second rating for the host. Headlines alone, snippets, paywalled items, opinion, reposts, duplicates, social posts and other cases never affect the grade. Neither do the speed, volume or absence of coverage.</p>
        <p>The directory starts with the largest rated samples, not the highest grades. Item counts include dated previews, commentary and <a href="../sources/?evidence=social">publisher posts</a>. Source counts refer to distinct links, not independent investigations: multiple outlets may carry the same dispatch.</p>
        <p>We check a newsroom’s caption separately from the linked article or broadcast. A reply adding context does not change the original caption. An upload timestamp does not establish airtime, and a clip alone cannot establish why a newsroom chose a particular frame.</p>
        <p>The publisher sample covers public accounts on Bluesky, YouTube, X, TikTok and Instagram. We checked account names, publisher links, channel credits and available dates. Some posts show only a day; titles may be descriptive labels. A second post promoting one article is not a second investigation. Limited search access means the sample cannot tell us how often an outlet posted overall.</p>
        <p>Unverified automatic transcripts can help locate a discussion, but cannot support a rating on their own. We distinguish them from publisher transcripts and identify uncertainty in relay captions. The linked titles include translated headlines and descriptive labels for segments, not necessarily the original wording at first publication.</p>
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
        <p>“Same day” does not mean instant. A precise time appears only with an explicit time zone. For a changing story we use the earliest verified version containing the fact. “By” marks an indexed edition or update, not a claim about first publication. A dated news headline can document timing without qualifying for the index. Opinion and social posts do not start the clocks.</p>
        <p>Dates follow the publisher’s calendar unless the record notes a time-zone conversion. A host copy documents when the distributor published it, not when the wire first filed. A wire pickup on another outlet’s page does not count as its staff reporting. Some bilingual editions link to earlier originals; the record distinguishes the two dates.</p>
      </section>
      <section class="block" id="context">
        <h2>Why these cases differ</h2>
        <p>We compare coverage within a newsroom, looking for differences as well as counterexamples. Watch for differences in reporting stage, audience, genre, available video and what officials had confirmed. When a single episode covers both cases, we label its distinct passages and count one source. Only the Liang portion can receive a rating.</p>
        <p><strong>George Floyd and Black Lives Matter.</strong> Floyd was killed on ${date(events.floyd.date)} during an encounter with police. The ${out("https://www.ag.state.mn.us/Office/Communications/2020/05/26_GeorgeFloyd.asp", "Minnesota attorney general’s May 26 statement")} discussed video and police conduct. State power, public footage and subsequent protests make the circumstances distinct.</p>
        <p><strong>Milwaukee, Wisconsin.</strong> ${out("https://www.wpr.org/news/police-respond-milwaukee-islamic-center-shooting-multiple-victims", "Wisconsin Public Radio")} reported that police described the ${date(events.milwaukee.date)} Islamic Dawah Center attack as suspected targeting of Muslims. Reporting that assessment with attribution is different from asserting a motive without evidence.</p>
        <p>On the comparison pages, day gaps start at the Milwaukee attack or Floyd’s death. These are points of reference, not proof that one event deserved more or less coverage.</p>
      </section>
      <section class="block" id="limits">
        <h2>Limits and corrections</h2>
        <p>This is a selected sample, not a census. The review date identifies this edition, not a guarantee that we captured every report by the end of that day. News sites change, and searches can miss local editions, broadcasts, earlier headlines and corrections. Each record explains what we could check. Absence here does not prove silence.</p>
        ${edition.supplement ? `<p>We reviewed the original sample on ${date(edition.through)}. On ${date(edition.supplement)}, we checked <a href="../claims/">eight specific claims</a>, selected publisher posts and related reporting. We did not repeat the entire search. Review dates are not publication dates.</p>` : ""}
        <p>ABC News, ABS-CBN News and NPR are separate organizations. No current outlet matching “NBR” was confirmed. If it refers to <em>Nightly Business Report</em>, ${out("https://www.sopbs.org/announcements/nbr-says-goodnight/", "Southern Oregon PBS")} dates its final episode to December 2019.</p>
        <p>Network, affiliate and wire reporting are distinct. A website story or video upload is not proof of airtime. A broadcast date identifies the program edition. A relay clock, chapter marker or clip offset helps locate a passage; it is not a measure of airtime. <a href="../sources/">Search guests and programs</a> for the source notes.</p>
        <p>A transcript cannot verify what appeared on screen. Where we checked selected frames, the notes identify the video and distinguish visual cues from captioned speech. We link rather than embedding footage; external pages can change or contain disturbing material.</p>
        <p><a href="../audience/">Audience responses</a> are selected examples and follow-ups, not independent votes or evidence that a criticism is true. Editorial coding involves judgment. Read the linked sources and item-level reasons before comparing small samples.</p>
        <p><a href="${issue()}">Suggest a correction on GitHub ↗</a> with the outlet, date and source. Issues are public. Do not include private information, minors’ identities or graphic footage.</p>
      </section>
    </article>`,
  });
}

export function render(input) {
  const { records, reactions, claims } = compile(input);
  const edition = { through: input.through, supplement: input.supplement };
  const pages = new Map([
    ["index.html", home(records, edition)],
    ["sources/index.html", sourcesPage(records, edition)],
    ["compare/index.html", comparePage(records, edition)],
    ["audience/index.html", audiencePage(reactions, edition)],
    ["method/index.html", methodPage(edition)],
  ]);
  if (claims.length) pages.set("claims/index.html", claimsPage(claims, edition, input.tweet));
  for (const record of records) {
    pages.set(`${pathFor(record)}index.html`, outletPage(record, edition));
  }
  return pages;
}

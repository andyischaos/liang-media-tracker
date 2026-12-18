export const events = {
  attack: { name: "Subway attack", date: "2026-11-25" },
  death: { name: "Liang’s death", date: "2026-12-04" },
  milwaukee: { name: "Milwaukee mosque attack", date: "2026-12-11" },
  floyd: { name: "George Floyd & the 2020 protests", date: "2020-05-25" },
};

export const editorialNotes = {
  wording: "Wording", framing: "Framing", voices: "Treatment of sources",
};
export const levels = ["No issue observed", "Qualified concern", "Clear concern"];
export const minimum = 2;
export const criteria = {
  harm: "Harm and dignity",
  voice: "Community voice",
  scrutiny: "Even-handed scrutiny",
};
export const judgments = [
  "Severe or repeated adverse treatment", "Material or recurring concern", "Basic or mixed", "Sustained care",
];
export const findingKinds = { wording: "Softened wording", framing: "Misleading framing", coverage: "Coverage gap" };
const ceilings = [null, 5, 3, 1];
export const indexMethod = {
  focus: "Indications of anti-East Asian bias in the presentation of Liang’s case. A reporting problem, including an accountability error, is not proof of hostility, intent or criminal motive.",
  criteria,
  judgments,
  rubric: [
    "Severe explicit derogation, blame or dismissal, or repeated, documented adverse treatment that materially changes the portrayal.",
    "A material problem shapes the broader account, or lesser concerns recur across it.",
    "Basic fair or mixed handling. The reporting addresses the question, but support is limited or uneven.",
    "Sustained, specific care on this question across at least two independent reports. This does not mean every item was fair.",
  ],
  scope: "The three base judgments describe broader handling across the sample. A separate test looks for specific material exceptions, even in a strong sample. A high base is not a clean record.",
  minimum,
  calculation: "Base = 1 + harm + voice + scrutiny. Final = the lower of base and any applicable ceiling. No grade if any judgment is null or fewer than two independent original reports qualify. Higher means fairer treatment in this sample.",
  findingKinds,
  ceilings,
  counting: "Ceilings for 0, 1, 2, 3 or more independent findings, respectively. Null means no ceiling. Count a repeated issue once, not once per link, category or day. No additional subtraction.",
  findings: "Check the complete alert or headline, the surrounding reporting and comparable alternatives. Framing must materially change the portrayal of Liang, community concerns or accountability. A coverage finding needs an identified window or edition, a record of what ran and a fair baseline. Missing search results, criticism and audience volume do not qualify.",
  sample: "Only fully reviewed original Liang news reports in reviewedIds count. Passing references are excluded. Related versions count once. Verified publisher presentations can inform a judgment or a finding, not increase the sample size.",
  signals: "General editorial notes on individual items (0–2 concern levels), not index inputs.",
};

export const reviews = {
  full: "Reviewed news report or segment",
  partial: "Partial access",
  paywall: "Paywall",
  opinion: "Opinion or commentary",
  syndicated: "Republished reporting",
  joint: "Joint reporting",
  duplicate: "Same reporting",
  social: "Social post",
  automatic: "Unverified automatic transcript",
  unrated: "Outside the original report sample",
};

export const media = ["Newspaper", "Television", "Radio", "Wire", "Digital", "Magazine"];
export const scopes = ["US national", "US local", "International"];
const bases = [
  ["United States", "🇺🇸", "US", "USA"],
  ["United Kingdom", "🇬🇧", "UK", "GB"],
  ["Canada", "🇨🇦", "CA"],
  ["China", "🇨🇳", "CN"],
  ["Hong Kong", "🇭🇰", "Hong Kong, China", "HK"],
  ["Taiwan", "🇹🇼", "TW"],
  ["Singapore", "🇸🇬", "SG"],
  ["Qatar", "🇶🇦", "QA"],
  ["Philippines", "🇵🇭", "PH"],
];
const countries = new Map(bases.flatMap(([country, flag, ...aliases]) =>
  [country, ...aliases].map(alias => [alias, { country, flag }])));
export const discussions = { cross: "Across outlets", program: "Programs", outlet: "Individual outlets" };
export const platforms = ["Reddit", "X", "YouTube", "Wenxuecity"];
export const changes = {
  update: "Update", correction: "Correction", clarification: "Clarification", removal: "Removal reported",
};
export const dateBases = {
  host: "Host copy", pickup: "Wire pickup", indexed: "Indexed edition", update: "Update",
  preview: "Preview", original: "Original edition", aired: "Broadcast", upload: "Upload",
  listing: "Program listing", program: "Program page", social: "Social post",
};

export function daysAfter(date, event) {
  return (Date.parse(date) - Date.parse(events[event].date)) / 86_400_000;
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function text(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function fields(record, keys, label) {
  for (const key of keys) check(text(record[key]), `${label}: missing or invalid ${key}`);
}

function day(value, from, through, label) {
  check(text(value) && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
    && from <= value && value <= through, `${label}: invalid or out-of-range date ${value}`);
}

function link(value, label) {
  check(text(value) && /^https:\/\//.test(value) && !/\s/.test(value), `${label}: invalid HTTPS URL ${value}`);
  const url = new URL(value);
  check(!url.username && !url.password, `${label}: unexpected credentials`);
  const host = url.hostname.replace(/^www\./, "");
  const status = url.pathname.match(/\/status(?:es)?\/(\d+)(?:\/|$)/);
  if (status && /^(?:mobile\.)?(?:twitter|x)\.com$/.test(host)) return `x.com/status/${status[1]}`;
  if (["youtube.com", "m.youtube.com", "youtu.be"].includes(host)) {
    const id = host === "youtu.be" ? url.pathname.split("/")[1]
      : url.searchParams.get("v") ?? url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
    const comment = url.searchParams.get("lc");
    if (id) return `youtube.com/${id}${comment ? `?lc=${comment}` : ""}`;
  }
  if (host === "instagram.com") {
    const post = url.pathname.match(/^\/(?:p|reels?)\/([^/]+)/);
    if (post) return `instagram.com/p/${post[1]}`;
  }
  if (host === "tiktok.com") {
    const video = url.pathname.match(/^\/@[^/]+\/video\/(\d+)/);
    if (video) return `tiktok.com/video/${video[1]}`;
  }
  if (host === "bsky.app" && /^\/profile\/[^/]+\/post\/[^/]+\/?$/.test(url.pathname)) url.search = "";
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return host + url.pathname.replace(/\/$/, "") + url.search;
}

export function uniqueSourceCount(items) {
  return new Set(items.map(item => link(item.url, item.id))).size;
}

function distinctPassage(a, b) {
  return a.case !== b.case && a.date === b.date && a.time === b.time
    && a.passage && b.passage && a.passage.trim().toLowerCase() !== b.passage.trim().toLowerCase();
}

function validateLinks(links, label) {
  if (links === undefined) return;
  check(Array.isArray(links), `${label}: expected a list of supporting links`);
  for (const source of links) {
    fields(source, ["label", "url"], label);
    link(source.url, label);
  }
}

function validateItem(item, outlet, through, urls) {
  const { id, date, time, review, reports, signals } = item;
  fields(item, ["id", "date", "title", "url", "format", "access", "observation"], outlet.id);
  check(id.startsWith(`${outlet.id}-`) && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id), `Invalid item ID: ${id}`);
  check(["liang", "milwaukee", "floyd"].includes(item.case), `${id}: unknown case`);
  const start = events[item.case === "liang" ? "attack" : item.case].date;
  day(date, start, through, id);
  if (item.material !== undefined) {
    check(["article", "audio", "tv"].includes(item.material) && review !== "social", `${id}: invalid source material`);
  }
  if (item.dateBasis !== undefined) check(Object.hasOwn(dateBases, item.dateBasis), `${id}: unknown date basis`);
  if (time !== undefined) {
    check(text(time) && time.startsWith(`${date}T`)
      && /T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?(Z|[+-]\d\d:[0-5]\d)$/.test(time)
      && Number.isFinite(Date.parse(time)), `${id}: time must match date and include its offset`);
  }
  for (const name of ["by", "words", "voices", "visuals", "passage"]) {
    if (item[name] !== undefined) fields(item, [name], id);
  }
  if (item.sampled !== undefined) check(item.sampled === true && text(item.visuals), `${id}: video sample needs visual notes`);
  const key = link(item.url, id);
  const previous = urls.get(key) ?? [];
  check(previous.every(entry => entry.outlet === outlet.id && distinctPassage(entry.item, item)),
    `${id}: repeated source URL without distinct cross-case passages ${item.url}`);
  previous.push({ outlet: outlet.id, item });
  urls.set(key, previous);
  if (item.clip !== undefined) {
    fields(item.clip, ["label", "url"], id);
    link(item.clip.url, id);
  }
  validateLinks(item.links, id);
  if (item.change !== undefined) check(Object.hasOwn(changes, item.change), `${id}: unknown update type`);
  if (item.unavailable !== undefined) {
    check(text(item.unavailable) && item.links?.length && item.links[0].url !== item.url && !signals,
      `${id}: unavailable originals need an accessible source and cannot be scored`);
  }
  if (review === "social" || item.dateBasis === "social") {
    check(review === "social" && item.dateBasis === "social", `${id}: publisher posts need the social review and date basis`);
    fields(item, ["platform"], id);
  }
  if (item.case !== "liang") {
    check(!signals && !reports && !review, `${id}: comparator cannot enter Liang review or timing`);
    return;
  }
  check(Object.hasOwn(reviews, review), `${id}: missing or invalid review basis`);
  if (item.incidental !== undefined) check(item.incidental === true && review === "full",
    `${id}: mark passing references only on fully reviewed reports`);
  for (const [event, reported] of Object.entries(reports ?? {})) {
    check(["attack", "death"].includes(event) && !["social", "duplicate", "opinion"].includes(review),
      `${id}: invalid reporting milestone ${event}`);
    day(reported, date > events[event].date ? date : events[event].date, through, `${id}: ${event}`);
  }
  if (signals === undefined) return;
  check(review === "full", `${id}: only fully reviewed original news may have ratings`);
  check(Object.keys(signals).length, `${id}: empty ratings`);
  for (const [dimension, rating] of Object.entries(signals)) {
    check(Object.hasOwn(editorialNotes, dimension) && Array.isArray(rating) && rating.length === 2
      && [0, 1, 2].includes(rating[0]) && text(rating[1]), `${id}: invalid ${dimension} rating or reason`);
  }
}

function sourcesFor(ids, items, label) {
  check(Array.isArray(ids) && ids.length === new Set(ids).size && ids.every(id => items.has(id)),
    `${label}: unknown, repeated or other-outlet item`);
  return ids.map(id => items.get(id));
}

function checkedFindings(review, items, evaluated, originals, work) {
  const used = new Set();
  const names = new Set();
  check(Array.isArray(review.findings), `${review.id}: findings must be an explicit list`);
  return review.findings.map(finding => {
    const label = `${review.id} finding`;
    fields(finding, ["id", "kind", "title", "reason", "counter"], label);
    const { id, kind, links, ids, contextIds = [] } = finding;
    check(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) && !names.has(id), `${label}: invalid or repeated finding ID ${id}`);
    names.add(id);
    check(Object.hasOwn(findingKinds, kind), `${label}: unknown finding type`);
    const sources = sourcesFor(ids, items, label);
    const context = sourcesFor(contextIds, items, label);
    validateLinks(links, label);
    check(sources.length && sources.every(i => evaluated.includes(i)), `${label}: missing reviewed evidence`);
    check(context.every(i => !sources.includes(i) && (i.case !== "liang" || evaluated.includes(i))),
      `${label}: invalid supporting context`);
    if (kind === "coverage") {
      fields(finding, ["window", "baseline"], label);
      check(links && new Set(links.map(l => link(l.url, label))).size >= 2, `${label}: link the checked window and baseline`);
    } else {
      check(sources.every(i => originals.includes(i) || (i.review === "social" && work.has(i.id))),
        `${label}: use original reports or corroborated publisher presentations`);
    }
    const episodes = new Set(sources.map(i => work.get(i.id) ?? i.id));
    for (const episode of episodes) {
      check(!used.has(episode), `${label}: do not count the same work twice (${episode})`);
      used.add(episode);
    }
    return { ...finding, sources, context };
  });
}

function indexFor(review, items) {
  if (!review) return { value: null, base: null, ceiling: null, count: 0, reports: [], parts: [], versions: [], findings: [] };
  const { id, limit, summary, reviewedIds, versions = [] } = review;
  fields(review, ["limit"], id);
  if (summary !== undefined) fields(review, ["summary"], id);
  if (review.screen !== undefined) fields(review, ["screen"], id);
  check(!["grade", "value", "score", "ceiling", "base"].some(key => key in review),
    `${id}: calculate the grade, do not supply it`);
  const evaluated = sourcesFor(reviewedIds, items, id);
  check(evaluated.every(i => i.case === "liang"), `${id}: the review sample must be Liang items`);
  const originals = evaluated.filter(i => i.review === "full" && !i.unavailable && !i.incidental);

  // A story and its promotions, edits and corrections are one work.
  const work = new Map();
  check(Array.isArray(versions), `${id}: invalid version groups`);
  const groups = versions.map(group => {
    fields(group, ["note"], id);
    const sources = sourcesFor(group.ids, items, id);
    validateLinks(group.links, id);
    check(sources.length && sources.every(i => evaluated.includes(i)), `${id}: versions outside the review`);
    check(sources.length > 1 || group.links?.some(ref => link(ref.url, id) !== link(sources[0].url, id)),
      `${id}: presentation needs corroborating evidence`);
    for (const source of sources) {
      check(!work.has(source.id), `${source.id}: repeated presentation group`);
      work.set(source.id, group.ids[0]);
    }
    return { ...group, sources };
  });
  const workId = item => work.get(item.id) ?? item.id;
  const reports = originals.filter((item, n) => originals.findIndex(i => workId(i) === workId(item)) === n);
  const count = reports.length;
  const parts = Object.entries(criteria).map(([key, name]) => {
    const part = review[key];
    if (part === null) return { key, name, score: null, sources: [] };
    const label = `${id} ${key}`;
    check(part && Number.isInteger(part.score) && part.score >= 0 && part.score <= 3,
      `${label}: expected a judgment of 0–3 or null`);
    fields(part, ["reason"], label);
    if (part.counter !== undefined) fields(part, ["counter"], label);
    const sources = sourcesFor(part.ids, items, label);
    check(sources.every(i => evaluated.includes(i) || i.case !== "liang"),
      `${label}: evidence outside the review`);
    const supporting = sources.filter(i => originals.includes(i));
    const posts = sources.filter(i => i.review === "social");
    check(posts.every(i => work.has(i.id)), `${label}: uncorroborated publisher post`);
    check(supporting.length || posts.length, `${label}: missing a reviewed report or checked presentation`);
    check(part.score !== 3 || new Set(supporting.map(workId)).size >= minimum,
      `${label}: sustained evidence requires two independent reports`);
    return { key, name, score: part.score, reason: part.reason, counter: part.counter, sources };
  });
  const findings = checkedFindings(review, items, evaluated, originals, work);
  const complete = count >= minimum && parts.every(part => part.score !== null);
  const base = complete ? 1 + parts.reduce((sum, part) => sum + part.score, 0) : null;
  const ceiling = complete ? ceilings[Math.min(findings.length, ceilings.length - 1)] : null;
  const value = ceiling === null ? base : Math.min(base, ceiling);
  return { value, base, ceiling, count, atMinimum: complete && count === minimum, reports,
    parts, versions: groups, findings, screen: review.screen, limit, summary };
}

function earliest(items, event) {
  let first = null;
  for (const item of items) {
    const date = item.reports?.[event];
    if (date && (!first || date < first.date)) {
      first = { id: item.id, date, days: daysAfter(date, event) };
      if (date !== item.date) first.basis = "update";
      else if (item.dateBasis) first.basis = item.dateBasis;
    }
  }
  return first;
}

function audienceFor({ through, assessed, reactions = [], subjects = {}, references = {} }, records, news) {
  check(Array.isArray(reactions), "Invalid reactions list");
  const byOutlet = new Map(records.map(record => [record.id, record]));
  const byItem = new Map(records.flatMap(record => record.items.map(item => [item.id, { outlet: record.id, item }])));
  for (const [key, subject] of Object.entries(subjects)) {
    fields(subject, ["label", "kind"], key);
    check(Object.hasOwn(discussions, subject.kind), `${key}: unknown discussion type`);
    const ids = subject.outlets ?? [];
    check(Array.isArray(ids) && ids.length === new Set(ids).size && ids.every(id => byOutlet.has(id)),
      `${key}: unknown or repeated audience outlet`);
  }
  for (const [key, source] of Object.entries(references)) {
    fields(source, ["label", "url"], key);
    link(source.url, key);
  }

  const posts = new Set();
  const ids = new Set();
  const entries = reactions.map(reaction => {
    const { id, platform, coverage, checks = [] } = reaction;
    fields(reaction, ["id", "subject", "url", "date", "platform", "observation", "context", "access"], "Reaction");
    if (reaction.topic !== undefined) fields(reaction, ["topic"], id);
    check(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) && !ids.has(id), `Invalid or repeated reaction ID: ${id}`);
    ids.add(id);
    check(!reaction.signals && !reaction.reports, `${id}: audience material cannot be rated or timed as coverage`);
    check(platforms.includes(platform) && Object.hasOwn(subjects, reaction.subject), `${id}: unknown platform or subject`);
    if (reaction.reviewed !== undefined) day(reaction.reviewed, through, assessed ?? through, id);
    day(reaction.date, events.attack.date, reaction.reviewed ?? through, id);
    check(reaction.inferred === undefined || typeof reaction.inferred === "boolean", `${id}: invalid date precision`);
    const post = link(reaction.url, id);
    const address = new URL(reaction.url);
    if (platform === "YouTube") check(address.searchParams.get("lc"), `${id}: missing comment link`);
    const key = platform === "Wenxuecity" ? post + address.hash : post;
    check(!posts.has(key) && !news.has(post), `${id}: repeated reaction or news source`);
    posts.add(key);

    const subject = subjects[reaction.subject];
    check(Array.isArray(checks), `${id}: invalid supporting links`);
    const citations = coverage === undefined ? checks : [coverage, ...checks];
    check(citations.length === new Set(citations).size && citations.every(ref => Object.hasOwn(references, ref)),
      `${id}: unknown or repeated audience reference`);
    const related = references[coverage];
    const direct = related && news.get(link(related.url, id))?.find(entry => entry.item.case === "liang");
    const targets = subject.outlets ?? (direct ? [direct.outlet] : []);
    check(!direct || targets.includes(direct.outlet), `${id}: coverage belongs to a different outlet`);
    const matches = targets.map(outlet => ({
      id: outlet, name: byOutlet.get(outlet).name, itemId: direct?.outlet === outlet ? direct.item.id : null,
    }));
    const sources = sourcesFor(reaction.checkIds ?? [], byItem, `${id}: audience source checks`);
    return { ...reaction, subject, coverage: related, checks: checks.map(ref => references[ref]), matches, sources };
  }).sort((a, b) => b.date.localeCompare(a.date));

  for (const entry of entries) {
    for (const match of entry.matches) byOutlet.get(match.id).reactions.push(entry);
  }
  return entries;
}

const outcomes = {
  "pre-incident-slot": "Before attack",
  "no-match-in-available-text": "No match",
  "partial-no-match": "Caption gap",
  "edition-unverified": "Unverified",
  "first-located": "First found",
  "follow-up": "Follow-up",
};

function eveningReview(matrix, records) {
  const networks = ["abc", "cbs", "nbc"];
  const last = "2026-12-06";
  const days = daysAfter(last, "attack") + 1;
  check(Array.isArray(matrix) && matrix.length === days * networks.length, "Incomplete national evening review");
  const first = new Set();
  const checked = matrix.map((entry, index) => {
    const { outlet, date, result, links } = entry;
    const label = `Evening review ${index + 1}`;
    fields(entry, ["program", "note", "result"], label);
    day(date, events.attack.date, last, label);
    check(outlet === networks[index % networks.length] && daysAfter(date, "attack") === Math.floor(index / networks.length),
      `${label}: expected one ABC, CBS and NBC row per day in order`);
    check(Object.hasOwn(outcomes, result) && !entry.signals && !entry.reports, `${label}: invalid status or rating`);
    validateLinks(links, label);
    check(links?.length, `${label}: missing evidence`);
    if (result === "first-located") {
      const match = records.find(r => r.id === outlet)?.liang.find(item =>
        item.dateBasis === "aired" && item.date === date && links.some(ref => ref.url === item.url));
      check(match && !first.has(outlet), `${label}: unmatched or repeated first broadcast`);
      first.add(outlet);
    }
    if (result === "follow-up") check(first.has(outlet), `${label}: follow-up before the first located broadcast`);
    return { ...entry, label: outcomes[result] };
  });
  check(first.size === networks.length, "Missing first evening report");
  return checked;
}

function printLog(log, subject, other, assessed) {
  check(log?.outlet === subject.id && log.peer === other.id, "Missing or mismatched print review");
  fields(log, ["finding", "placement", "frontMethod", "insideMethod", "edition", "limits"], "Print review");
  day(log.through, events.attack.date, assessed, "Print review");
  check(log.from === events.attack.date && Array.isArray(log.issues) && log.issues.length > 1
    && log.issues.length === daysAfter(log.through, "attack") + 1, "Incomplete print review");
  const related = new Set(subject.liang.map(item => item.id));
  const roles = ["news", "correction", "passing mention", "signed opinion", "letters"];
  for (const [n, { date, front, inside }] of log.issues.entries()) {
    const label = `Print issue ${date}`;
    day(date, log.from, log.through, label);
    check(daysAfter(date, "attack") === n, `${label}: missing or repeated date`);
    if (n === 0) {
      check(!front, `${label}: exclude the pre-attack front page`);
    } else {
      check(typeof front?.a1Match === "boolean" && (front.coverTopic === null || text(front.coverTopic)),
        `${label}: record both front-page checks`);
      link(front.a1, label);
      link(front.cover, label);
    }
    if (inside?.status === "no-match") {
      link(inside.url, label);
    } else if (inside?.status === "unavailable") {
      for (const ref of inside.references ?? []) {
        fields(ref, ["note"], label);
        link(ref.url, label);
        if (ref.relatedId) check(related.has(ref.relatedId), `${label}: invalid related report`);
      }
    } else {
      check(inside?.status === "located" && Array.isArray(inside.pages) && inside.pages.length,
        `${label}: missing inside-page evidence`);
      const seen = new Set();
      for (const page of inside.pages) {
        fields(page, ["folio", "section"], label);
        link(page.url, label);
        check([page.pdfPage, page.firstSectionPages].every(i => Number.isInteger(i) && i > 0)
          && !seen.has(page.pdfPage) && page.url.endsWith(`/page/n${page.pdfPage - 1}/mode/1up`),
          `${label}: repeated page or incorrect viewer offset`);
        seen.add(page.pdfPage);
        check(Array.isArray(page.items) && page.items.length, `${label}: empty folio`);
        for (const item of page.items) {
          fields(item, ["headline", "position", "note"], label);
          check(roles.includes(item.role) && (!item.relatedId || related.has(item.relatedId)),
            `${label}: invalid print role or related report`);
        }
      }
    }
  }
  return log;
}

function printContrast(contrast, subject, records, printReview, assessed) {
  const other = records.find(record => record.id === contrast.outlet);
  check(other && other !== subject, "Invalid print comparison outlet");
  fields(contrast, ["limit"], "Print comparison");
  check(Array.isArray(contrast.points) && contrast.points.length, "Missing print comparison evidence");
  const outlets = [subject, other];
  const items = new Map(outlets.flatMap(o => o.items.map(item => [item.id, { outlet: o.id, item }])));
  const points = contrast.points.map(point => {
    fields(point, ["label", "observation"], "Print comparison");
    validateLinks(point.links, point.label);
    const sources = sourcesFor(point.ids ?? [], items, point.label);
    check(sources.length || point.links?.length, `${point.label}: missing source`);
    return { ...point, sources };
  });
  for (const record of outlets) record.printComparison = true;
  return { outlets, points, limit: contrast.limit, log: printLog(printReview, subject, other, assessed) };
}

function claimReview({ supplement, assessed, tweet, claims, eveningMatrix, printReview }, records, reactions) {
  if (!supplement && !tweet && !claims) return [];
  check(supplement && text(tweet) && Array.isArray(claims) && claims.length === 8,
    "The follow-up requires the original post, review date and all eight claims");
  link(tweet, "Reader post");
  const byId = new Map();
  for (const record of records) {
    for (const item of record.items) byId.set(item.id, record);
  }
  return claims.map((claim, index) => {
    const label = `Claim ${index + 1}`;
    check(claim.number === index + 1, `${label}: keep the original order`);
    check(!claim.signals && !claim.reports, `${label}: claims cannot be rated or timed as news`);
    fields(claim, ["topic", "claim", "finding", "context", "limit"], label);
    validateLinks(claim.links, label);
    check(claim.links?.length && claim.links.some(source => source.url !== tweet), `${label}: independent links required`);
    check(Array.isArray(claim.related) && claim.related.length, `${label}: missing related notes`);
    const related = claim.related.map(ref => {
      fields(ref, ["id", "label"], label);
      const record = byId.get(ref.id);
      check(record, `${label}: unknown source ID ${ref.id}`);
      if (ref.comparison !== undefined) {
        check(Number.isInteger(ref.comparison) && record.comparisons[ref.comparison - 1]?.ids.includes(ref.id),
          `${label}: invalid comparison for ${ref.id}`);
      }
      if (!record.claims.includes(claim)) record.claims.push(claim);
      return { ...ref, outlet: record.id };
    });
    if (claim.sequence) {
      check(Array.isArray(claim.sequence), `${label}: expected an ordered sequence`);
      for (const step of claim.sequence) {
        fields(step, ["label", "note", "url"], label);
        link(step.url, label);
      }
    }
    if (claim.response) {
      const response = reactions.find(entry => entry.id === claim.response);
      check(response, `${label}: unknown audience response`);
      response.claim = claim.number;
    }
    const subjects = claim.outlets ?? [related[0].outlet];
    check(Array.isArray(subjects) && subjects.length && new Set(subjects).size === subjects.length
      && subjects.every(id => related.some(ref => ref.outlet === id)), `${label}: invalid subject outlet`);
    const outlets = subjects.map(id => records.find(record => record.id === id));
    const contrast = claim.contrast && printContrast(claim.contrast, outlets[0], records, printReview, assessed);
    const evenings = claim.number === 3 && eveningMatrix !== undefined ? eveningReview(eveningMatrix, records) : null;
    return { ...claim, related, evenings, outlets, contrast };
  });
}

export function compile(input) {
  const { through, supplement, assessed, outlets } = input;
  day(through, events.attack.date, "9999-12-31", "Review cutoff");
  if (supplement !== undefined) day(supplement, through, "9999-12-31", "Follow-up review");
  check(Array.isArray(outlets) && outlets.length, "No outlets to publish");
  const assessments = new Map();
  if (assessed !== undefined || input.reviews !== undefined) {
    day(assessed, supplement ?? through, "9999-12-31", "Index review");
    check(Array.isArray(input.reviews), "Missing index reviews");
    for (const review of input.reviews) {
      check(!assessments.has(review.id) && outlets.some(o => o.id === review.id),
        `Unknown or repeated index review: ${review.id}`);
      assessments.set(review.id, review);
    }
    check(assessments.size === outlets.length, "Each outlet needs an explicit review, including coverage gaps");
  }
  const ids = new Set();
  const itemIds = new Set();
  const urls = new Map();
  const records = outlets.map(outlet => {
    const { id, items, comparisons } = outlet;
    fields(outlet, ["id", "name", "country", "medium", "scope", "audit"], "Outlet");
    check(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) && !ids.has(id), `Invalid or repeated outlet ID: ${id}`);
    ids.add(id);
    check(media.includes(outlet.medium) && scopes.includes(outlet.scope), `${id}: invalid medium or scope`);
    const base = countries.get(outlet.country);
    check(base, `${id}: unknown newsroom base ${outlet.country}`);
    if (outlet.desk !== undefined) fields(outlet, ["desk"], id);
    validateLinks(outlet.links, id);
    check(!outlet.aliases || (Array.isArray(outlet.aliases) && outlet.aliases.every(text)), `${id}: invalid aliases`);
    check(Array.isArray(items) && Array.isArray(comparisons), `${id}: missing items or comparisons list`);
    const byId = new Map();
    for (const item of items) {
      if (item.reviewed !== undefined) day(item.reviewed, through, assessed ?? supplement ?? through, item.id);
      validateItem(item, outlet, item.reviewed ?? through, urls);
      check(!itemIds.has(item.id), `Repeated item ID: ${item.id}`);
      itemIds.add(item.id);
      byId.set(item.id, item);
    }
    const pairs = comparisons.map(pair => {
      fields(pair, ["analysis", "limit"], `${id} comparison`);
      validateLinks(pair.links, id);
      check(Array.isArray(pair.ids) && pair.ids.length >= 2 && new Set(pair.ids).size === pair.ids.length
        && pair.ids.every(key => byId.has(key)), `${id}: invalid comparison references`);
      const sources = pair.ids.map(key => byId.get(key));
      const kind = pair.kind ?? "cross";
      if (kind === "within") {
        check(sources.every(item => item.case === "liang"), `${id}: within-case comparison must be Liang only`);
      } else {
        check(kind === "cross" && sources.some(item => item.case === "liang") && sources.some(item => item.case !== "liang"),
          `${id}: comparison needs Liang and a different case`);
      }
      return { ...pair, kind, sources, sourceCount: uniqueSourceCount(sources) };
    });
    const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
    const liang = sorted.filter(item => item.case === "liang");
    return {
      ...outlet, ...base, items: sorted, comparisons: pairs, liang, sourceCount: uniqueSourceCount(sorted),
      posts: liang.filter(item => item.review === "social"),
      other: sorted.filter(item => item.case !== "liang"),
      index: indexFor(assessments.get(id), byId),
      attack: earliest(liang, "attack"),
      death: earliest(liang, "death"),
      reactions: [],
      claims: [],
    };
  });
  records.sort((a, b) => b.index.count - a.index.count || a.name.localeCompare(b.name, "en"));
  const reactions = audienceFor(input, records, urls);
  return { records, reactions, claims: claimReview(input, records, reactions) };
}

export const events = {
  attack: { name: "Subway attack", date: "2026-11-25" },
  death: { name: "Liang’s death", date: "2026-12-04" },
  milwaukee: { name: "Milwaukee mosque attack", date: "2026-12-11" },
  floyd: { name: "George Floyd & the 2020 protests", date: "2020-05-25" },
};

export const dimensions = {
  wording: "Wording",
  framing: "Framing",
  voices: "Treatment of sources",
};

export const levels = ["No issue observed", "Qualified concern", "Clear concern"];
export const minimum = 2;

export const reviews = {
  full: "Original news · full review",
  partial: "Partial access",
  paywall: "Paywall",
  opinion: "Opinion or commentary",
  syndicated: "Republished reporting",
  duplicate: "Same reporting",
  social: "Social post",
  unrated: "Not rated",
};

export const media = ["Newspaper", "Television", "Radio", "Wire", "Digital", "Magazine"];
export const scopes = ["US national", "US local", "International"];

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
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.hostname.replace(/^www\./, "") + url.pathname.replace(/\/$/, "") + url.search;
}

export function uniqueSourceCount(items) {
  return new Set(items.map(item => link(item.url, item.id))).size;
}

function distinctPassage(a, b) {
  return a.case !== b.case && a.date === b.date && a.time === b.time && a.format === b.format
    && a.passage && b.passage && a.passage.trim().toLowerCase() !== b.passage.trim().toLowerCase();
}

function validateItem(item, outlet, through, urls) {
  const { id, date, time, review, reports, signals } = item;
  fields(item, ["id", "date", "title", "url", "format", "access", "observation"], outlet.id);
  check(id.startsWith(`${outlet.id}-`) && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id), `Invalid item ID: ${id}`);
  check(["liang", "milwaukee", "floyd"].includes(item.case), `${id}: unknown case`);
  const start = events[item.case === "liang" ? "attack" : item.case].date;
  day(date, start, through, id);
  if (time !== undefined) {
    check(text(time) && time.startsWith(`${date}T`)
      && /T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?(Z|[+-]\d\d:[0-5]\d)$/.test(time)
      && Number.isFinite(Date.parse(time)), `${id}: time must match date and include its offset`);
  }
  for (const name of ["by", "words", "voices", "visuals", "passage"]) {
    if (item[name] !== undefined) fields(item, [name], id);
  }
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
  if (item.case !== "liang") {
    check(!signals && !reports && !review, `${id}: comparator cannot enter Liang review or timing`);
    return;
  }
  check(Object.hasOwn(reviews, review), `${id}: missing or invalid review basis`);
  for (const [event, reported] of Object.entries(reports ?? {})) {
    check(["attack", "death"].includes(event) && !["social", "duplicate"].includes(review),
      `${id}: invalid reporting milestone ${event}`);
    day(reported, date > events[event].date ? date : events[event].date, through, `${id}: ${event}`);
  }
  if (signals === undefined) return;
  check(review === "full", `${id}: only fully reviewed original news may have ratings`);
  check(Object.keys(signals).length, `${id}: empty ratings`);
  for (const [dimension, rating] of Object.entries(signals)) {
    check(Object.hasOwn(dimensions, dimension) && Array.isArray(rating) && rating.length === 2
      && [0, 1, 2].includes(rating[0]) && text(rating[1]), `${id}: invalid ${dimension} rating or reason`);
  }
}

function indexFor(items) {
  const rated = items.filter(item => item.review === "full" && item.signals);
  const parts = Object.entries(dimensions).map(([key, name]) => {
    const scores = rated.flatMap(item => item.signals[key] ? [item.signals[key][0]] : []);
    return { key, name, count: scores.length, points: scores.reduce((a, b) => a + b, 0) };
  });
  const sufficient = parts.every(part => part.count >= minimum);
  const value = sufficient
    ? Math.round(50 * parts.reduce((sum, part) => sum + part.points / part.count, 0) / parts.length)
    : null;
  return { value, count: rated.length, parts };
}

function earliest(items, event) {
  let first = null;
  for (const item of items) {
    const date = item.reports?.[event];
    if (date && (!first || date < first.date)) {
      first = { id: item.id, date, days: daysAfter(date, event) };
    }
  }
  return first;
}

export function compile({ through, outlets, reactions = [] }) {
  day(through, events.attack.date, "9999-12-31", "Review cutoff");
  check(Array.isArray(outlets) && outlets.length, "No outlets to publish");
  check(Array.isArray(reactions), "Invalid reactions list");
  const ids = new Set();
  const urls = new Map();
  const records = outlets.map(outlet => {
    const { id, items, comparisons } = outlet;
    fields(outlet, ["id", "name", "country", "medium", "scope", "audit"], "Outlet");
    check(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) && !ids.has(id), `Invalid or repeated outlet ID: ${id}`);
    ids.add(id);
    check(media.includes(outlet.medium) && scopes.includes(outlet.scope), `${id}: invalid medium or scope`);
    check(!outlet.aliases || (Array.isArray(outlet.aliases) && outlet.aliases.every(text)), `${id}: invalid aliases`);
    check(Array.isArray(items) && Array.isArray(comparisons), `${id}: missing items or comparisons list`);
    const byId = new Map();
    for (const item of items) {
      validateItem(item, outlet, through, urls);
      check(!byId.has(item.id), `Repeated item ID: ${item.id}`);
      byId.set(item.id, item);
    }
    const pairs = comparisons.map(pair => {
      fields(pair, ["analysis", "limit"], `${id} comparison`);
      check(Array.isArray(pair.ids) && new Set(pair.ids).size === pair.ids.length
        && pair.ids.every(key => byId.has(key)), `${id}: invalid comparison references`);
      const sources = pair.ids.map(key => byId.get(key));
      check(sources.some(item => item.case === "liang") && sources.some(item => item.case !== "liang"),
        `${id}: comparison needs Liang and a different case`);
      return { ...pair, sources, sourceCount: uniqueSourceCount(sources) };
    });
    const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
    const liang = sorted.filter(item => item.case === "liang");
    return {
      ...outlet, items: sorted, comparisons: pairs, liang, sourceCount: uniqueSourceCount(sorted),
      other: sorted.filter(item => item.case !== "liang"),
      index: indexFor(liang),
      attack: earliest(liang, "attack"),
      death: earliest(liang, "death"),
      reactions: [],
    };
  });
  const posts = new Set();
  for (const reaction of reactions) {
    fields(reaction, ["outlet", "url", "date", "platform", "observation", "context", "access"], "Reaction");
    const record = records.find(outlet => outlet.id === reaction.outlet);
    check(record, `Unknown reaction outlet: ${reaction.outlet}`);
    day(reaction.date, events.attack.date, through, reaction.outlet);
    const post = link(reaction.url, reaction.outlet);
    check(!posts.has(post) && !urls.has(post), `${reaction.outlet}: repeated reaction or news source`);
    posts.add(post);
    let coverage;
    if (reaction.coverageUrl) {
      const key = link(reaction.coverageUrl, reaction.outlet);
      coverage = record.liang.find(item => link(item.url, item.id) === key);
      check(coverage, `${reaction.outlet}: reaction does not link to a recorded Liang item`);
    }
    record.reactions.push({ ...reaction, coverage });
  }
  return records.sort((a, b) => b.liang.length - a.liang.length || a.name.localeCompare(b.name, "en"));
}

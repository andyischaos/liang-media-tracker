import test from "node:test";
import assert from "node:assert/strict";
import { compile } from "../scripts/model.mjs";

function item(number, extra = {}) {
  return {
    id: `paper-${number}`, case: "liang", date: "2026-12-04",
    title: "Test report", url: `https://example.org/news/${number}`,
    format: "Article", access: "Open", observation: "Test observation.",
    review: "full", ...extra,
  };
}

function data(items, extra = {}) {
  return {
    through: "2026-12-15",
    outlets: [{
      id: "paper", name: "Test paper", medium: "Newspaper", country: "US",
      scope: "US local", audit: "Test scope.", items, comparisons: [], ...extra,
    }],
  };
}

const neutral = {
  wording: [0, "Descriptive."], framing: [0, "Allegations attributed."], voices: [0, "Claims qualified."],
};

test("country aliases share a newsroom label and flag, without folding territories together", () => {
  const base = country => {
    const [outlet] = compile(data([], { country })).records;
    return [outlet.country, outlet.flag];
  };
  assert.deepEqual(base("US"), base("United States"));
  assert.deepEqual(base("UK"), base("United Kingdom"));
  assert.deepEqual(base("Hong Kong, China"), base("Hong Kong"));
  assert.notDeepEqual(base("Hong Kong"), base("China"));
  assert.notDeepEqual(base("Taiwan"), base("China"));
  assert.throws(() => base("Unmapped"), /newsroom base/);
});

test("an unnamed early report and a confirmed later update use separate calendar clocks", () => {
  const [outlet] = compile(data([
    item(1, { date: "2026-12-06", reports: { attack: "2026-12-06", death: "2026-12-06" } }),
    item(2, { date: "2026-11-26", time: "2026-11-26T00:10:00-05:00", reports: { attack: "2026-11-26", death: "2026-12-05" } }),
    item(3, { date: "2026-12-04", reports: { attack: "2026-12-04" } }),
  ])).records;
  assert.deepEqual(outlet.attack, { id: "paper-2", date: "2026-11-26", days: 1 });
  assert.deepEqual(outlet.death, { id: "paper-2", date: "2026-12-05", days: 1, basis: "update" });
  assert.equal(compile(data([item(3)])).records[0].death, null);
});

function grade(...reports) {
  return compile(data(reports.map((signals, n) => item(n, { signals })))).records[0].index.value;
}

test("fairness grades range from ten to one, with no grade below the per-measure minimum", () => {
  const clear = { wording: [2, "Loaded."], framing: [2, "Misleading."], voices: [2, "Unchallenged."] };
  assert.equal(grade(), null);
  assert.equal(grade(neutral), null);
  assert.equal(grade(neutral, { wording: neutral.wording, framing: neutral.framing }), null);
  assert.equal(grade(neutral, neutral), 10);
  assert.equal(grade(clear, clear), 1);
});

test("clear concerns cost three times as much and framing and sources weigh more than wording", () => {
  for (const key of ["wording", "framing", "voices"]) {
    const qualified = { ...neutral, [key]: [1, "Qualified."] };
    const clear = { ...neutral, [key]: [2, "Clear."] };
    assert.equal(grade(qualified, qualified), key === "wording" ? 8 : 7);
    assert.equal(grade(clear, clear), key === "wording" ? 4 : 1);
  }
});

test("recurrence matters, not volume or the grade distribution of other outlets", () => {
  const issue = { ...neutral, framing: [2, "Unsupported certainty."] };
  assert.equal(grade(issue, neutral, neutral, neutral), 8);
  assert.equal(grade(issue, issue, neutral, neutral), 6);
  assert.equal(grade(issue, neutral), 6);
  const input = data([item(1, { signals: issue }), item(2, { signals: neutral })]);
  input.outlets.push({
    ...input.outlets[0], id: "other", name: "Other outlet",
    items: [3, 4, 5].map(n => item(n, { id: `other-${n}`, signals: neutral })),
  });
  assert.equal(compile(input).records.find(o => o.id === "paper").index.value, 6);
});

test("exact halves round up only after all average deductions", () => {
  const q = [1, "Qualified."];
  const all = { wording: q, framing: q, voices: q };
  const voice = { ...neutral, voices: q };
  // 0.25, 0.375 and 1.875 sum to 2.5, but the displayed deductions sum to 2.51.
  assert.equal(grade(all, voice, voice, voice, voice, neutral, neutral, neutral), 8);
  const two = { ...all, voices: neutral.voices };
  // Different counts give 1.6, 2.7 and 1.2; naive floating-point addition loses the tie.
  assert.equal(grade(all, all, two, two, { ...neutral, framing: q },
    ...Array(4).fill({ framing: q }), { framing: neutral.framing }), 5);
});

test("missing measures do not dilute deductions or enter the linked evidence", () => {
  const [outlet] = compile(data([
    item(1, { signals: neutral }),
    item(2, { signals: { ...neutral, framing: [2, "Misleading."] } }),
    item(3, { signals: { wording: [1, "Emphatic."] } }),
    item(4, { review: "paywall" }),
  ])).records;
  assert.equal(outlet.index.value, 5);
  assert.equal(outlet.index.count, 3);
  assert.deepEqual(outlet.index.parts.map(p => [p.count, p.clear, p.qualified, p.penalty]),
    [[3, 0, 1, 2], [2, 1, 0, 9], [2, 0, 0, 0]]);
  assert.deepEqual(outlet.index.parts[1].reports.map(i => i.id), ["paper-1", "paper-2"]);
});

test("restricted material, other events and unreasoned codings cannot enter the index", () => {
  for (const review of ["paywall", "opinion", "partial", "syndicated", "joint", "duplicate", "social", "automatic", "unrated"]) {
    const extra = review === "social" ? { dateBasis: "social", platform: "X" } : {};
    assert.throws(() => compile(data([item(1, { review, signals: neutral, ...extra })])), /fully reviewed/);
  }
  assert.throws(() => compile(data([item(1, { case: "floyd", signals: neutral })])), /comparator/);
  for (const signals of [{ wording: [1, " "] }, { voices: [3, "No."] }, { delay: [1, "Late."] }]) {
    assert.throws(() => compile(data([item(1, { signals })])), /rating/);
  }
});

test("invalid dates, repeated sources, bad links and broken comparisons fail the build", () => {
  for (const extra of [
    { date: "2026-11-31" }, { date: "2026-12-16" }, { time: "2026-12-04T01:00" },
    { reports: { death: "2026-12-03" } }, { url: "not a link" },
  ]) assert.throws(() => compile(data([item(1, extra)])), /invalid|offset/);
  assert.throws(() => compile(data([item(1), item(2, { url: "https://www.example.org/news/1/?utm_source=x#section" })])), /repeated source/);
  const pair = { ids: ["paper-1", "paper-2"], analysis: "Contrast.", limit: "Caveat." };
  assert.throws(() => compile(data([item(1)], { comparisons: [pair] })), /references/);
  assert.throws(() => compile(data([item(1), item(2)], { comparisons: [pair] })), /different case/);
});

test("an explicitly within-Liang comparison includes social context without adding a rating or starting a clock", () => {
  const post = item(1, { review: "social", dateBasis: "social", platform: "X" });
  const report = item(2, { date: "2026-12-05", reports: { death: "2026-12-05" }, signals: neutral });
  const pair = { kind: "within", ids: [post.id, report.id], analysis: "Two formats.", limit: "Different times." };
  const [outlet] = compile(data([post, report], { comparisons: [pair] })).records;
  assert.equal(outlet.comparisons[0].kind, "within");
  assert.equal(outlet.index.value, null);
  assert.equal(outlet.death.id, report.id);
  assert.throws(() => compile(data([post, item(2, { case: "floyd", review: undefined })], { comparisons: [pair] })), /Liang only/);
  assert.throws(() => compile(data([post], { comparisons: [{ ...pair, ids: [post.id] }] })), /references/);
  assert.throws(() => compile(data([{ ...post, reports: { death: post.date } }])), /milestone/);
});

test("a dated claim review stays in original order and links only to documented items", () => {
  const post = item(1, {
    date: "2026-12-16", review: "social", dateBasis: "social", platform: "X", reviewed: "2026-12-17",
  });
  const claims = Array.from({ length: 8 }, (_, n) => ({
    number: n + 1, topic: "Coverage", claim: "Claim.", finding: "Finding.", context: "Evidence.", limit: "Limit.",
    links: [{ label: "Publisher", url: post.url }], related: [{ id: post.id, label: "Source notes" }],
  }));
  const input = { ...data([post]), supplement: "2026-12-17", tweet: "https://example.org/reader", claims };
  const result = compile(input);
  assert.equal(result.claims[0].related[0].outlet, "paper");
  assert.equal(result.records[0].index.value, null);
  assert.equal(result.records[0].attack, null);
  assert.throws(() => compile({ ...input, claims: claims.slice(1) }), /all eight/);
  assert.throws(() => compile({ ...input, claims: [...claims].reverse() }), /original order/);
  assert.throws(() => compile({ ...input, ...data([{ ...post, reviewed: undefined }]) }), /out-of-range/);
  assert.throws(() => compile({ ...input, ...data([{ ...post, unavailable: "Removed" }]) }), /accessible source/);
  claims[0].related[0].id = "missing";
  assert.throws(() => compile(input), /unknown source ID/);
});

test("evening checks distinguish an unverified edition after a report from a duplicate or a false first", () => {
  const networks = ["abc", "cbs", "nbc"];
  const evidence = networks.map((id, n) => item(n, {
    id: `${id}-report`, date: `2026-12-0${4 + n}`, dateBasis: "aired",
  }));
  const input = {
    through: "2026-12-15", supplement: "2026-12-17", tweet: "https://example.org/reader",
    outlets: networks.map((id, n) => data([evidence[n]], { id }).outlets[0]),
    claims: Array.from({ length: 8 }, (_, n) => ({
      number: n + 1, topic: "Shows", claim: "Timing.", finding: "Limited.", context: "Relay.", limit: "Gaps.",
      links: [{ label: "Show", url: evidence[0].url }], related: [{ id: evidence[0].id, label: "Coverage" }],
    })),
    eveningMatrix: Array.from({ length: 12 }, (_, d) => networks.map((outlet, n) => {
      const date = new Date(Date.UTC(2026, 10, 25 + d)).toISOString().slice(0, 10);
      return {
        date, outlet, program: "News", note: "Caption check.",
        result: date === evidence[n].date ? "first-located" : "edition-unverified",
        links: [{ label: "Program", url: evidence[n].url }],
      };
    })).flat(),
  };
  assert.equal(compile(input).claims[2].evenings.filter(row => row.result === "first-located").length, 3);
  const [first] = input.eveningMatrix;
  assert.throws(() => compile({ ...input, eveningMatrix: [first, first, ...input.eveningMatrix.slice(2)] }), /per day/);
  first.result = "first-located";
  assert.throws(() => compile(input), /unmatched/);
});

test("a publisher post cannot reappear with a different share URL", () => {
  for (const [platform, first, second] of [
    ["X", "https://x.com/paper/status/123", "https://twitter.com/paper/status/123/video/1?s=20"],
    ["YouTube", "https://www.youtube.com/shorts/unique", "https://youtu.be/unique?si=shared"],
    ["Instagram", "https://www.instagram.com/reel/abc/", "https://instagram.com/p/abc/?igsh=test"],
    ["TikTok", "https://www.tiktok.com/@paper/video/123", "https://www.tiktok.com/@paper/video/123?_t=share"],
    ["Bluesky", "https://bsky.app/profile/paper.org/post/abc", "https://bsky.app/profile/paper.org/post/abc?ref=share"],
  ]) {
    const post = item(1, { url: first, review: "social", dateBasis: "social", platform });
    assert.throws(() => compile(data([post, item(2, { url: second, signals: neutral })])), /repeated source/);
    assert.throws(() => compile(data([{ ...post, review: "full", signals: neutral }])), /social review/);
  }
});

test("separate case passages in one transcript give one source and at most one Liang rating", () => {
  const shared = { format: "Transcript", date: "2026-12-13", url: "https://example.org/episode" };
  const liang = item(1, { ...shared, passage: "Subway questions", signals: neutral });
  const other = item(2, {
    ...shared, url: `${shared.url}?utm_source=test#opening`, case: "milwaukee",
    passage: "Opening interview", format: "News brief", review: undefined,
  });
  const pair = { ids: [liang.id, other.id], analysis: "Same guest.", limit: "Different cases." };
  const [outlet] = compile(data([other, liang], { comparisons: [pair] })).records;
  assert.equal(outlet.sourceCount, 1);
  assert.equal(outlet.comparisons[0].sourceCount, 1);
  assert.deepEqual(outlet.comparisons[0].sources, [liang, other]);
  assert.equal(outlet.index.count, 1);
  assert.equal(outlet.index.value, null);
  assert.throws(() => compile(data([liang, { ...other, signals: neutral }])), /comparator/);
  assert.throws(() => compile(data([liang, other, { ...liang, id: "paper-3", passage: "Follow-up" }])), /repeated source/);
  for (const extra of [{ passage: undefined }, { passage: " subway questions " }, { date: "2026-12-14" }]) {
    assert.throws(() => compile(data([liang, { ...other, ...extra }])), /repeated source/);
  }
});

test("audience context survives without an outlet; only direct matches link to news items", () => {
  const source = item(1, { signals: neutral });
  const input = data([source]);
  input.subjects = {
    news: { label: "Paper", kind: "outlet", outlets: ["paper"] },
    across: { label: "National discussion", kind: "cross" },
  };
  input.references = {
    article: { label: "Story", url: source.url },
    caption: { label: "Caption", url: "https://example.org/caption" },
  };
  const post = {
    id: "reply", subject: "news", coverage: "article", url: "https://example.org/post",
    date: "2026-12-10", platform: "Reddit", observation: "Reader reaction.",
    context: "Individual response.", access: "Open",
  };
  input.reactions = [
    post,
    { ...post, id: "later", url: `${post.url}/2`, coverage: "caption" },
    { ...post, id: "cross", url: `${post.url}/3`, subject: "across", coverage: undefined, checks: ["article"] },
  ];
  const { records: [outlet], reactions } = compile(input);
  assert.equal(reactions.length, 3);
  assert.deepEqual(reactions[2].matches, []);
  assert.equal(outlet.reactions.length, 2);
  assert.equal(outlet.reactions[0].matches[0].itemId, source.id);
  assert.equal(outlet.reactions[1].matches[0].itemId, null);
  assert.equal(outlet.reactions[1].coverage.url, input.references.caption.url);
  assert.equal(outlet.index.value, null);
  assert.equal(outlet.attack, null);
  for (const extra of [{ signals: neutral }, { checks: ["unknown"] }, { url: source.url }]) {
    assert.throws(() => compile({ ...input, reactions: [{ ...post, ...extra }] }), /audience|repeated/);
  }
});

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

test("zero is a result, not an alias for sparse reporting", () => {
  const a = item(1, { signals: neutral });
  const b = item(2, { signals: neutral });
  assert.equal(compile(data([])).records[0].index.value, null);
  assert.equal(compile(data([a])).records[0].index.value, null);
  assert.equal(compile(data([a, item(2, { signals: { wording: neutral.wording } })])).records[0].index.value, null);
  assert.equal(compile(data([a, b])).records[0].index.value, 0);
});

test("dimension means have equal weight; missing observations are not zeroes", () => {
  const [outlet] = compile(data([
    item(1, { signals: neutral }),
    item(2, { signals: { ...neutral, framing: [2, "Definite."], voices: [1, "Mixed."] } }),
    item(3, { signals: { wording: [2, "Loaded."] } }),
    item(4, { review: "paywall" }),
  ])).records;
  assert.equal(outlet.index.value, 36);
  assert.equal(outlet.index.count, 3);
  assert.deepEqual(outlet.index.parts.map(part => part.count), [3, 2, 2]);
});

test("restricted material, other events and unreasoned codings cannot enter the index", () => {
  for (const review of ["paywall", "opinion", "partial", "syndicated", "joint", "duplicate", "social", "automatic", "unrated"]) {
    assert.throws(() => compile(data([item(1, { review, signals: neutral })])), /fully reviewed/);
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
  const post = item(1, { review: "social", dateBasis: "social" });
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

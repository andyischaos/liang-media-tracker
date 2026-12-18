import test from "node:test";
import assert from "node:assert/strict";
import { compile } from "../scripts/model.mjs";
import { render } from "../scripts/pages.mjs";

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

function judgment(score, ...ids) {
  return { score, reason: "Reviewed the family’s account.", ids: ids.map(n => `paper-${n}`) };
}

function assessment(items, extra = {}) {
  return {
    ...data(items), assessed: "2026-12-18",
    reviews: [{
      id: "paper", reviewedIds: items.map(i => i.id), limit: "Limited sample.", findings: [],
      harm: judgment(2, 1), voice: judgment(1, 1), scrutiny: judgment(2, 1), ...extra,
    }],
  };
}

test("the base uses three case-specific judgments, not general notes or report volume", () => {
  const originals = [item(1, { signals: neutral }), item(2, { signals: neutral })];
  assert.equal(compile(data(originals)).records[0].index.value, null);
  const grade = (a, b, c) => compile(assessment(originals, {
    harm: judgment(a, 1, 2), voice: judgment(b, 1, 2), scrutiny: judgment(c, 1, 2),
  })).records[0].index.value;
  assert.equal(grade(0, 0, 0), 1);
  assert.equal(grade(3, 3, 3), 10);
  assert.equal(grade(3, 0, 2), 6);
  originals.push(item(3, { signals: { wording: [2, "Charged language."] } }));
  assert.equal(grade(3, 0, 2), 6);
  assert.equal(compile(assessment(originals, { voice: null })).records[0].index.value, null);
});

function finding(n, extra = {}) {
  return {
    id: `example-${n}`, kind: "framing", title: "Omitted context",
    reason: "The report omitted what happened before the response.", counter: "Later reporting supplied the sequence.",
    ids: [`paper-${n}`], ...extra,
  };
}

test("an independent finding limits the grade once; additional reporting cannot average it away", () => {
  const input = assessment([item(1), item(2), item(3), item(4)]);
  const { findings } = input.reviews[0];
  for (const expected of [6, 5, 3, 1, 1]) {
    const { index } = compile(input).records[0];
    assert.equal(index.base, 6);
    assert.equal(index.value, expected);
    findings.push(finding(findings.length + 1));
  }
  input.reviews[0].findings = [finding(1)];
  input.reviews[0].harm = judgment(0, 1);
  assert.equal(compile(input).records[0].index.value, 4);
  input.reviews[0].harm = null;
  assert.equal(compile(input).records[0].index.value, null);
});

test("a corroborated publisher post can limit a grade, not qualify it or incur a second penalty", () => {
  const post = item(2, { review: "social", dateBasis: "social", platform: "X" });
  const input = assessment([item(1), post], { findings: [finding(2, { kind: "wording" })] });
  assert.throws(() => compile(input), /corroborated/);
  input.reviews[0].versions = [{ ids: ["paper-1", "paper-2"], note: "Checked against the article." }];
  assert.equal(compile(input).records[0].index.value, null);
  input.outlets[0].items.push(item(3));
  input.reviews[0].reviewedIds.push("paper-3");
  assert.equal(compile(input).records[0].index.value, 5);
  input.reviews[0].findings.push(finding(1));
  assert.throws(() => compile(input), /same work twice/);
});

test("the directory and source notes link to the finding and show its effect and counterevidence", () => {
  const input = assessment([item(1), item(2)], { findings: [finding(1, { contextIds: ["paper-2"] })] });
  const pages = render(input);
  const home = pages.get("index.html");
  assert.match(home, /data-score="5"/);
  assert.match(home, /Base 6 · limit 5/);
  assert.match(home, /href="outlets\/paper\/#findings">Misleading framing/);
  const record = pages.get("outlets/paper/index.html");
  assert.match(record, /The grade falls from 6 to 5/);
  assert.match(record, /id="finding-example-1"[\s\S]*Later reporting supplied the sequence\.[\s\S]*href="#paper-2"/);
  assert.match(record, /id="paper-1"[\s\S]*href="#finding-example-1"/);
});

test("a coverage finding needs a bounded observation, a comparison and separate linked evidence", () => {
  const entry = finding(1, { kind: "coverage" });
  const input = assessment([item(1), item(2)], { findings: [entry] });
  assert.throws(() => compile(input), /window/);
  entry.window = "Friday evening edition";
  entry.baseline = "Same program, following Friday";
  entry.links = [{ label: "Lineup", url: "https://example.org/friday" }];
  assert.throws(() => compile(input), /baseline/);
  entry.links.push({ label: "Following week", url: "https://example.org/next" });
  assert.equal(compile(input).records[0].index.value, 5);
  entry.counter = "";
  assert.throws(() => compile(input), /counter/);
});

test("only distinct reviewed originals qualify; context and other editions cannot pad the sample", () => {
  const context = ["opinion", "partial", "joint", "duplicate", "paywall", "syndicated", "automatic", "unrated"]
    .map((review, n) => item(n + 3, { review }));
  const input = assessment([item(1), item(2), ...context]);
  const index = () => compile(input).records[0].index;
  assert.equal(index().value, 6);
  assert.equal(index().count, 2);
  input.reviews[0].versions = [{ ids: ["paper-1", "paper-2"], note: "Two editions of the same work." }];
  assert.equal(index().count, 1);
  assert.equal(index().value, null);
  input.reviews[0].harm = judgment(3, 1, 2);
  assert.throws(index, /two independent/);
  input.reviews[0].versions = [];
  input.reviews[0].harm = judgment(2, 1);
  input.reviews[0].reviewedIds = ["paper-1"];
  assert.equal(index().value, null);
});

test("a checked publisher caption can inform a judgment but never counts as a report", () => {
  const post = { review: "social", dateBasis: "social", platform: "X" };
  const input = assessment([item(1), item(2, post), item(3, { ...post, change: "clarification" })], {
    voice: judgment(1, 2, 3),
  });
  const index = () => compile(input).records[0].index;
  assert.throws(index, /uncorroborated/);
  input.reviews[0].versions = [{ ids: ["paper-1", "paper-2", "paper-3"], note: "Caption and clarification checked against report." }];
  assert.equal(index().value, null);
  assert.equal(index().count, 1);
  input.outlets[0].items.push(item(4));
  input.reviews[0].reviewedIds.push("paper-4");
  assert.equal(index().value, 6);
  input.reviews[0].voice = judgment(3, 1, 2, 3);
  assert.throws(index, /two independent/);
});

test("a passing mention and a same-outlet comparison give context, not additional original reports", () => {
  const input = assessment([item(1), item(2, { incidental: true, signals: neutral })], {
    voice: judgment(1, 1, 3),
  });
  input.outlets[0].items.push(item(3, { case: "floyd", review: undefined }));
  const { index } = compile(input).records[0];
  assert.equal(index.parts[1].sources[1].case, "floyd");
  assert.equal(index.count, 1);
  assert.equal(index.value, null);
  input.reviews[0].voice = judgment(3, 1, 2, 3);
  assert.throws(() => compile(input), /two independent/);
  input.reviews[0].voice = judgment(1, 3);
  assert.throws(() => compile(input), /reviewed report/);
});

test("grade links lead to evidence, with separate editorial anchors and ungraded limits", () => {
  const input = assessment([item(1, { signals: neutral }), item(2)], {
    voice: { ...judgment(1, 1, 2), counter: "A later piece includes a family statement." },
  });
  const page = () => render(input).get("outlets/paper/index.html");
  const graded = page();
  assert.match(graded, /<meter [^>]*value="6"/);
  assert.match(graded, /href="#grade-voice"/);
  assert.match(graded, /id="grade-voice"[\s\S]*?A later piece includes a family statement\.[\s\S]*?href="#paper-2"/);
  assert.match(graded, /General editorial notes[^<]*not index points/);
  assert.match(graded, /id="rating-paper-1-wording"/);
  input.reviews[0].voice = null;
  const ungraded = page();
  assert.doesNotMatch(ungraded, /<meter/);
  assert.match(ungraded, /Insufficient data/);
  assert.match(ungraded, /id="grade-voice"[\s\S]*?Not assessed/);
});

test("reject unsupported judgments, missing reviews, repeated IDs and other outlets’ sources", () => {
  const items = [item(1), item(2)];
  for (const voice of [undefined, judgment(4, 1), judgment(1.5, 2), judgment(1), judgment(1, 1, 1),
    judgment(3, 1), { ...judgment(0, 1), reason: " " }]) {
    assert.throws(() => compile(assessment(items, { voice })));
  }
  assert.throws(() => compile(assessment(items, { grade: 4 })), /calculate/);
  const input = assessment(items);
  input.outlets.push({ ...input.outlets[0], id: "other", items: [item(3, { id: "other-3" })] });
  assert.throws(() => compile(input), /explicit review/);
  input.reviews.push({ id: "other", reviewedIds: [], findings: [], limit: "No reviewable reports.", harm: null, voice: null, scrutiny: null });
  input.reviews[0].harm.ids.push("other-3");
  assert.throws(() => compile(input), /other-outlet/);
});

test("restricted material, other events and unreasoned editorial notes are rejected", () => {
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

test("front-page checks survive missing issues and print placements never add reports", () => {
  const input = assessment([item(1), item(2)]);
  input.supplement = "2026-12-17";
  input.tweet = "https://example.org/comment";
  input.outlets.push(data([], { id: "other", name: "Other paper" }).outlets[0]);
  input.reviews.push({ id: "other", reviewedIds: [], findings: [], limit: "No originals.", harm: null, voice: null, scrutiny: null });
  input.claims = Array.from({ length: 8 }, (_, n) => ({
    number: n + 1, topic: "Coverage", claim: "Claim.", finding: "Finding.", context: "Evidence.", limit: "Limit.",
    links: [{ label: "Source", url: item(1).url }], related: [{ id: "paper-1", label: "Report" }],
  }));
  input.claims[3].contrast = {
    outlet: "other", limit: "Selected issues.", points: [{ label: "Priority", observation: "Inside.", ids: ["paper-1"] }],
  };
  const front = n => ({ a1: `https://example.org/a1/${n}`, a1Match: false,
    cover: `https://example.org/cover/${n}`, coverTopic: n === 27 ? "The attack" : null });
  const page = {
    folio: "A20", section: "National", firstSectionPages: 20, pdfPage: 20, url: "https://example.org/page/n19/mode/1up",
    items: [
      { role: "news", headline: "Report", note: "Separate byline.", position: "bottom", relatedId: "paper-1" },
      { role: "correction", headline: "Correction", note: "Not a news start.", position: "top" },
    ],
  };
  input.printReview = {
    outlet: "paper", peer: "other", from: "2026-11-25", through: "2026-11-27", finding: "Inside.", placement: "Last page.",
    frontMethod: "Visual review.", insideMethod: "Text and image.", edition: "Reader upload.", limits: "Gaps.",
    issues: [
      { date: "2026-11-25", inside: { status: "no-match", url: "https://example.org/25" } },
      { date: "2026-11-26", front: front(26), inside: { status: "located", pages: [page] } },
      { date: "2026-11-27", front: front(27), inside: { status: "unavailable" } },
    ],
  };
  const result = compile(input);
  assert.equal(result.records[0].index.count, 2);
  const html = render(input, result).get("claims/index.html");
  assert.match(html, /1 of 2<\/strong> Post front-cover links/);
  assert.match(html, /0 of 1<\/strong> started at the top/);
  assert.match(html, /href="https:\/\/example.org\/a1\/27"/);
  page.pdfPage = 19;
  assert.throws(() => compile(input), /viewer offset/);
  page.pdfPage = 20;
  input.printReview.issues[2].date = "2026-11-26";
  assert.throws(() => compile(input), /repeated date/);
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
  const input = assessment([liang]);
  input.outlets[0].items.unshift(other);
  input.outlets[0].comparisons.push(pair);
  const [outlet] = compile(input).records;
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
    { ...post, id: "cross", url: `${post.url}/3`, subject: "across", coverage: undefined, checks: ["article"], checkIds: [source.id] },
  ];
  const { records: [outlet], reactions } = compile(input);
  assert.equal(reactions.length, 3);
  assert.deepEqual(reactions[2].matches, []);
  assert.equal(reactions[2].sources[0].item.id, source.id);
  assert.equal(outlet.reactions.length, 2);
  assert.equal(outlet.reactions[0].matches[0].itemId, source.id);
  assert.equal(outlet.reactions[1].matches[0].itemId, null);
  assert.equal(outlet.reactions[1].coverage.url, input.references.caption.url);
  assert.equal(outlet.index.value, null);
  assert.equal(outlet.attack, null);
  for (const extra of [{ signals: neutral }, { checks: ["unknown"] }, { checkIds: ["missing"] }, { url: source.url }]) {
    assert.throws(() => compile({ ...input, reactions: [{ ...post, ...extra }] }), /audience|repeated/);
  }
});

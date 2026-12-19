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

test("the five-point grade uses three case-specific judgments, not general notes or report volume", () => {
  const originals = [item(1, { signals: neutral }), item(2, { signals: neutral })];
  assert.equal(compile(data(originals)).records[0].index.value, null);
  const index = (a, b, c) => compile(assessment(originals, {
    harm: judgment(a, 1, 2), voice: judgment(b, 1, 2), scrutiny: judgment(c, 1, 2),
  })).records[0].index;
  assert.equal(index(0, 0, 0).value, 1);
  assert.equal(index(3, 3, 3).rawSum, 9);
  assert.equal(index(3, 3, 3).value, 4.1);
  assert.equal(index(3, 3, 2).countedSum, 7);
  assert.equal(index(3, 0, 2).value, 3.2);
  originals.push(item(3, { signals: { wording: [2, "Charged language."] } }));
  assert.equal(index(3, 0, 2).value, 3.2);
  const unknown = compile(assessment(originals, { voice: null })).records[0].index;
  assert.equal(unknown.value, null);
  assert.equal(unknown.rawSum, null);
  assert.equal(unknown.countedSum, null);
  assert.equal(unknown.maximum, null);
});

function finding(n, extra = {}) {
  return {
    id: `example-${n}`, kind: "framing", title: "Omitted context",
    reason: "The report omitted what happened before the response.", counter: "Later reporting supplied the sequence.",
    ids: [`paper-${n}`], ...extra,
  };
}

function broadSample() {
  const input = assessment([item(1), item(2, { date: "2026-12-05" }), item(3), item(4, { material: "tv" })], {
    harm: judgment(3, 1, 2), voice: judgment(3, 1, 3), scrutiny: judgment(3, 2, 4),
    breadth: {
      developments: [{ id: "paper-1", label: "Death", date: "2026-12-04" }, { id: "paper-2", label: "March", date: "2026-12-05" }],
      challenge: { objection: "Did the opening omit the family?", ids: ["paper-1"],
        answer: "Their testimony was in the next passage and the field dispatch.", counterIds: ["paper-2"], status: "resolved" },
      comparison: { number: 1, note: "Both field dispatches interviewed organizers." },
      presentation: { ids: ["paper-1", "paper-4"], note: "Checked the article and the national segment." },
    },
  });
  const paper = input.outlets[0];
  paper.items.push(item(5, { case: "floyd", review: undefined }));
  paper.comparisons.push({ ids: ["paper-2", "paper-5"], analysis: "March coverage.", limit: "Different organizers." });
  return input;
}

test("only a perfect sum with both evidence checks and no findings earns 5.0", () => {
  const input = broadSample();
  const review = input.reviews[0];
  const index = () => compile(input).records[0].index;
  assert.equal(index().value, 5);
  assert.match(render(input).get("index.html"), /data-score="5\.0"/);
  review.voice = judgment(2, 1);
  assert.equal(index().value, 4.6);
  assert.equal(index().evidenceCeiling, null);
  review.voice = judgment(3, 1, 3);
  for (const [key, points, expected] of [["challenge", 7, 4.1], ["developments", 7, 4.1],
    ["comparison", 8, 4.6], ["presentation", 8, 4.6]]) {
    const saved = review.breadth[key];
    delete review.breadth[key];
    assert.equal(index().value, expected);
    assert.equal(index().evidenceCeiling, expected);
    assert.equal(index().countedSum, points);
    assert.equal(index().maximum, 5);
    review.breadth[key] = saved;
  }
  review.breadth.challenge.status = "open";
  assert.equal(index().value, 4.6);
  review.findings.push(finding(2));
  assert.equal(index().countedSum, 9);
  assert.equal(index().value, 3);
  assert.equal(index().evidenceCeiling, null);
  review.voice = null;
  assert.equal(index().value, null);
});

test("verified versions can show presentation, not add independent works or developments", () => {
  const input = broadSample();
  const review = input.reviews[0];
  const index = () => compile(input).records[0].index;
  input.outlets[0].items[3].material = "article";
  assert.throws(index, /second format/);
  review.versions = [{ ids: ["paper-1", "paper-4"], note: "Two editions." }];
  assert.equal(index().count, 3);
  assert.equal(index().value, 4.6);
  review.versions[0].ids.push("paper-2");
  review.harm = judgment(3, 1, 3);
  review.scrutiny = judgment(3, 1, 3);
  assert.throws(index, /separate original reports/);
  review.versions[0].ids.pop();
  review.versions.push({ ids: ["paper-2", "paper-3"], note: "Two formats." });
  assert.equal(index().value, 4.1);
  review.breadth.challenge.counterIds = ["paper-5"];
  assert.throws(index, /counterevidence/);
  review.breadth.challenge.counterIds = ["paper-2"];
  review.breadth.comparison.number = 2;
  assert.throws(index, /cross-case comparison/);
});

test("high-grade explanations link both sides of a challenge and distinguish evidence limits from findings", () => {
  const input = broadSample();
  input.reviews[0].breadth.challenge.status = "open";
  const pages = render(input);
  const directory = pages.get("index.html");
  assert.match(directory, /Raw 9\/9 · max 5\.0/);
  assert.match(directory, /Evidence: 8\/9 used/);
  assert.match(directory, /4\.6 out of 5; higher is fairer/);
  assert.match(directory, /href="outlets\/paper\/#challenge"/);
  assert.doesNotMatch(directory, /href="outlets\/paper\/#findings"/);
  const outlet = pages.get("outlets/paper/index.html");
  assert.match(outlet, /Only 8 of 9 raw points count, giving 4\.6\/5/);
  assert.match(outlet, /id="challenge"[\s\S]*Did the opening omit the family\?[\s\S]*href="#paper-1"/);
  assert.match(outlet, /Counterevidence and context[\s\S]*href="#paper-2"/);
  assert.match(outlet, /Open<\/strong> Substantive objections/);
  assert.match(outlet, /href="#comparison-1">Compare coverage/);
  assert.match(outlet, /id="paper-5"[\s\S]*href="#challenge"/);
});

test("a targeted refresh checks offsets against the cutoff and does not redate older coverage", () => {
  const report = item(1, { date: "2026-12-18", time: "2026-12-18T21:53:00-08:00", reviewed: "2026-12-19" });
  const input = { ...assessment([report, item(2)]), asOf: "2026-12-19T00:53:00-05:00" };
  assert.equal(compile(input).records[0].liang[1].date, "2026-12-18");
  report.time = "2026-12-18T21:53:01-08:00";
  assert.throws(() => compile(input), /after the refresh cutoff/);
  input.asOf = "2026-12-19T00:53:00-04:00";
  assert.throws(() => compile(input), /New York time/);
});

test("a later revision gets its own cutoff without extending the publication window", () => {
  const report = item(1, {
    date: "2026-12-19", reviewed: "2026-12-19", time: "2026-12-19T00:00:21.342-05:00",
    followUp: { revised: "2026-12-19T00:53:56.993-05:00", asOf: "2026-12-19T01:59:00-05:00" },
  });
  const input = { ...assessment([report, item(2)]), asOf: "2026-12-19T00:53:00-05:00" };
  const pages = render(input);
  assert.match(pages.get("method/index.html"), /Later revisions checked separately:[\s\S]+outlets\/paper\/#paper-1/);
  assert.match(pages.get("outlets/paper/index.html"), /After the main cutoff:[\s\S]+00:53:56 ET/);
  report.followUp.revised = "2026-12-19T01:59:00.001-05:00";
  assert.throws(() => compile(input), /outside the separate follow-up/);
  report.time = "2026-12-19T00:53:01-05:00";
  assert.throws(() => compile(input), /after the refresh cutoff/);
});

test("podcast cues distinguish an episode from its radio source, social share and partial evidence", () => {
  const radio = item(1, { material: "audio" });
  const episode = item(2, {
    material: "audio", review: "duplicate", voices: "The host questions the guest.",
    podcast: { show: "The briefing", passage: "At 02:30", check: "The guest challenges the premise.",
      basis: "transcript", url: "https://example.org/transcript" },
  });
  const post = item(3, { review: "social", dateBasis: "social", platform: "X" });
  const input = assessment([radio, episode, post], { versions: [{ ids: [radio.id, episode.id, post.id], note: "One exchange." }] });
  const pages = render(input);
  assert.equal(compile(input).records[0].index.count, 1);
  assert.match(pages.get("index.html"), /event=liang&amp;evidence=podcast/);
  const sources = pages.get("sources/index.html");
  assert.equal(sources.match(/data-evidence="[^"]*\bpodcast\b/g).length, 1);
  assert.match(sources, /data-evidence="audio radio\b/);
  assert.match(sources, /href="https:\/\/example.org\/transcript">At 02:30/);
  assert.match(sources, /1 episode note from 1 newsroom/);
  assert.match(sources, /The briefing<span class="episode-title">Episode: Test report/);
  const outlet = pages.get("outlets/paper/index.html");
  assert.match(outlet, /id="podcasts"[\s\S]*href="#paper-2">At 02:30/);
  assert.match(outlet, /The guest challenges the premise\./);
  episode.review = "full";
  episode.podcast.basis = "sample";
  assert.throws(() => compile(input), /incomplete podcast/);
  episode.review = "partial";
  post.podcast = episode.podcast;
  assert.throws(() => compile(input), /podcast episode/);
});

test("a corroborated podcast description can support one finding but cannot qualify the recording", () => {
  const episode = item(2, {
    material: "audio", review: "partial", voices: "No verified speaker transcript.",
    podcast: { show: "News", basis: "listing", passage: "Opening description", check: "Compare the charge count." },
  });
  const input = assessment([item(1), episode], { findings: [finding(2)] });
  assert.throws(() => compile(input), /corroborated/);
  episode.podcast.description = { wording: "The description grouped separate allegations.", label: "RSS", url: episode.url };
  assert.throws(() => compile(input), /separate source/);
  episode.podcast.description.url = "https://example.org/feed";
  input.reviews[0].versions = [{ ids: [episode.id], note: "Checked page and feed." }];
  assert.equal(compile(input).records[0].index.value, null);
  input.outlets[0].items.push(item(3));
  input.reviews[0].reviewedIds.push("paper-3");
  const { index } = compile(input).records[0];
  assert.equal(index.count, 2);
  assert.equal(index.value, 2.1);
  assert.match(render(input).get("sources/index.html"), /Publisher description, not a transcript/);
});

test("a document title must be verified and tied to the report, not promoted to another original", () => {
  const clip = item(2, { review: "partial", material: "tv", documentTitle: "Different publisher title" });
  const input = assessment([item(1), clip, item(3)], { findings: [finding(2)] });
  assert.throws(() => compile(input), /accessible publisher evidence/);
  clip.links = [{ label: "Article with embedded record", url: item(1).url }];
  assert.throws(() => compile(input), /group the document title/);
  input.reviews[0].versions = [{ ids: ["paper-1", clip.id], note: "Same embedded video ID." }];
  const { index } = compile(input).records[0];
  assert.equal(index.count, 2);
  assert.equal(index.value, 2.1);
  assert.match(render(input).get("outlets/paper/index.html"), /Browser title, not the displayed headline:[^<]*<\/strong> Different publisher title/);
  input.reviews[0].findings.push(finding(1));
  assert.throws(() => compile(input), /same work twice/);
});

test("matched broadcasts and feed screenings stay separate from stories and listening claims", () => {
  const input = assessment([item(1), item(2)]);
  const [outlet] = input.outlets;
  const first = { label: "Day one", record: "No match in the captions.", url: "https://example.org/one" };
  const second = { label: "Day two", record: "Court story in the opening.", url: "https://example.org/two" };
  outlet.editionChecks = [{ program: "Evening News", slot: "6 p.m.", first, second, limit: "Named editions only." }];
  outlet.programChecks = [{ show: "Morning", passage: "December listings", check: "Searched titles.",
    limit: "Not playback.", ids: [], links: [{ label: "RSS", url: "https://example.org/feed" }] }];
  const pages = render(input);
  const detail = pages.get("outlets/paper/index.html");
  assert.match(detail, /id="lineups"[\s\S]*Day one[\s\S]*Court story in the opening/);
  assert.match(detail, /id="program-1"[\s\S]*Not playback./);
  assert.doesNotMatch(detail, /id="podcasts"/);
  assert.equal(compile(input).records[0].index.count, 2);
  second.url = first.url + "?utm_source=alias";
  assert.throws(() => compile(input), /two distinct broadcast sources/);
  second.url = "https://example.org/two";
  outlet.programChecks[0].ids.push("another-report");
  assert.throws(() => compile(input), /other-outlet item/);
});

test("each finding count sets the available range, not a fixed result or a second deduction", () => {
  const input = assessment([item(1), item(2), item(3), item(4), item(5)]);
  const { findings } = input.reviews[0];
  for (const [maximum, expected] of [[5, 3.2], [3, 2.1], [2, 1.6], [1.5, 1.3], [1, 1], [1, 1]]) {
    const { index } = compile(input).records[0];
    assert.equal(index.rawSum, 5);
    assert.equal(index.maximum, maximum);
    assert.equal(index.value, expected);
    if (findings.length < 5) findings.push(finding(findings.length + 1));
  }
  input.reviews[0].findings = [finding(1)];
  input.reviews[0].harm = judgment(0, 1);
  assert.equal(compile(input).records[0].index.value, 1.7);
  input.reviews[0].harm = null;
  assert.equal(compile(input).records[0].index.value, null);
});

test("findings use the unrounded raw points even when upper-grade evidence is missing", () => {
  const input = assessment([item(1), item(2), item(3)], {
    harm: judgment(3, 1, 2), voice: judgment(2, 1), scrutiny: judgment(2, 2), findings: [finding(1)],
  });
  const review = input.reviews[0];
  const index = () => compile(input).records[0].index;
  assert.equal(index().value, 2.6);
  review.voice = judgment(3, 1, 3);
  assert.equal(index().value, 2.8);
  review.findings.push(finding(2), finding(3));
  assert.equal(index().countedSum, 8);
  assert.equal(index().value, 1.4);
  review.scrutiny = judgment(3, 2, 3);
  assert.equal(index().value, 1.5);
  review.findings = [];
  assert.equal(index().value, 4.1);
});

test("a corroborated publisher post can limit a grade, not qualify it or incur a second penalty", () => {
  const post = item(2, { review: "social", dateBasis: "social", platform: "X" });
  const input = assessment([item(1), post], { findings: [finding(2, { kind: "wording" })] });
  assert.throws(() => compile(input), /corroborated/);
  input.reviews[0].versions = [{ ids: ["paper-1", "paper-2"], note: "Checked against the article." }];
  assert.equal(compile(input).records[0].index.value, null);
  input.outlets[0].items.push(item(3));
  input.reviews[0].reviewedIds.push("paper-3");
  assert.equal(compile(input).records[0].index.value, 2.1);
  input.reviews[0].findings.push(finding(1));
  assert.throws(() => compile(input), /same work twice/);
});

test("the directory and source notes link to the finding and show its effect and counterevidence", () => {
  const input = assessment([item(1), item(2)], { findings: [finding(1, { contextIds: ["paper-2"] })] });
  const pages = render(input);
  const home = pages.get("index.html");
  assert.match(home, /data-score="2\.1"/);
  assert.match(home, /Raw 5\/9 · max 3\.0/);
  assert.match(home, /href="outlets\/paper\/#findings">Misleading framing/);
  const record = pages.get("outlets/paper/index.html");
  assert.match(record, /1 finding · maximum 3\.0 · 5\/9 points → 2\.1\/5/);
  assert.match(record, /1 \+ \(3\.0 − 1\) × 5 ÷ 9 → <strong>2\.1\/5/);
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
  assert.equal(compile(input).records[0].index.value, 2.1);
  entry.counter = "";
  assert.throws(() => compile(input), /counter/);
});

test("only distinct reviewed originals qualify; context and other editions cannot pad the sample", () => {
  const context = ["opinion", "partial", "joint", "duplicate", "paywall", "syndicated", "automatic", "unrated"]
    .map((review, n) => item(n + 3, { review }));
  const input = assessment([item(1), item(2), ...context]);
  const index = () => compile(input).records[0].index;
  assert.equal(index().value, 3.2);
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
  assert.equal(index().value, 3.2);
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
  assert.match(graded, /<meter min="1" max="5" optimum="5" value="3\.2"/);
  assert.match(graded, /href="#grade-voice"/);
  assert.match(graded, /id="grade-voice"[\s\S]*?A later piece includes a family statement\.[\s\S]*?href="#paper-2"/);
  assert.match(graded, /General editorial notes[^<]*not index points/);
  assert.match(graded, /id="rating-paper-1-wording"/);
  input.reviews[0].voice = null;
  const ungraded = page();
  assert.doesNotMatch(ungraded, /<meter/);
  assert.doesNotMatch(ungraded, /class="calculation"/);
  assert.match(ungraded, /Insufficient data/);
  assert.match(ungraded, /id="grade-voice"[\s\S]*?Not assessed/);
});

test("reject unsupported judgments, missing reviews, repeated IDs and other outlets’ sources", () => {
  const items = [item(1), item(2)];
  for (const voice of [undefined, judgment(4, 1), judgment(1.5, 2), judgment(1), judgment(1, 1, 1),
    judgment(3, 1), { ...judgment(0, 1), reason: " " }]) {
    assert.throws(() => compile(assessment(items, { voice })));
  }
  for (const key of ["grade", "rawSum", "countedSum", "maximum"]) {
    assert.throws(() => compile(assessment(items, { [key]: 4 })), /calculate/);
  }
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
  assert.match(html, /1 of 2<\/strong> Post front pages/);
  assert.match(html, /0 of 1<\/strong> started at the top/);
  assert.match(html, /href="https:\/\/example.org\/a1\/27"/);
  Object.assign(input.printReview.issues[1].front, {
    a1Match: true, a1Note: "Front-page photo", coverReferral: "Inside referral", coverImage: "https://example.org/image/26",
  });
  const update = render(input).get("claims/index.html");
  assert.match(update, /1 of 2<\/strong> Times/);
  assert.match(update, /2 of 2<\/strong> Post front pages[^<]*1 lead and 1 referral/);
  input.printReview.issues[1].front.coverTopic = "Same cover";
  assert.throws(() => compile(input), /same cover/);
  input.printReview.issues[1].front.coverTopic = null;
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

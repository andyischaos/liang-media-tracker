import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compile, indexMethod, uniqueSourceCount } from "./model.mjs";
import { render } from "./pages.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const data = join(root, "data");
const output = join(root, "dist", "liang-media-tracker");
const read = file => JSON.parse(readFileSync(join(data, file), "utf8"));
const { subjects, references, reactions } = read("audience.json");
const edition = read("edition.json");
const review = edition.supplement ? {
  ...read("claims.json"), eveningMatrix: read("evenings.json"), printReview: read("print.json"),
} : {};
const { reviews } = read("reviews.json");
const input = { ...edition, indexMethod, reviews, ...review, outlets: [], subjects, references, reactions };
for (const name of readdirSync(data).sort()) {
  if (!name.endsWith(".json") || ["edition.json", "audience.json", "claims.json", "evenings.json", "print.json", "reviews.json"].includes(name)) continue;
  const packet = read(name);
  if (!Array.isArray(packet.outlets)) throw new Error(`${name}: expected an outlets array`);
  input.outlets.push(...packet.outlets);
}

const compiled = compile(input);
const pages = render(input, compiled);
const indexResults = compiled.records.map(({ id, index }) => ({
  id, assessment: index.assessment, fullReports: index.count, reportIds: index.reports.map(item => item.id),
  presentationIds: index.presentation?.examples.map(p => p.id) ?? [],
  distinctNewsDevelopments: index.presentation?.broad ?? null,
  judgmentPoints: index.judgmentPoints, actionPoints: index.actionPoints, totalPoints: index.totalPoints,
  actions: {
    attack: index.actions.attack, death: index.actions.death,
    accountability: { kind: index.actions.accountability.kind, confirmed: index.actions.accountability.confirmed,
      ids: index.actions.accountability.ids },
  },
  startingGrade: index.startingGrade, sampleCeiling: index.sampleCeiling, findingCount: index.findings.length,
  directCount: index.directCount, afterDirect: index.afterDirect, directCeiling: index.directCeiling,
  accuracyCount: index.accuracyCount, accuracyCeiling: index.accuracyCeiling,
  checks: index.breadth?.checks ?? null, evidenceCeiling: index.evidenceCeiling, grade: index.value,
}));
const items = input.outlets.flatMap(record => record.items);
const liang = items.filter(item => item.case === "liang");
if (!liang.length) throw new Error("No Liang reporting to publish");

rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
for (const [file, content] of pages) {
  const path = join(output, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}
for (const file of ["style.css", "filters.js", "mark.svg", "press.svg"]) {
  copyFileSync(join(root, "public", file), join(output, file));
}
writeFileSync(join(output, "data.json"), JSON.stringify({ ...input, indexResults }, null, 2) + "\n");
console.log(`${pages.size} pages, ${input.outlets.length} outlets, ${uniqueSourceCount(items)} unique news sources, ${liang.length} Liang items, ${items.length - liang.length} comparator items, ${input.reactions.length} reactions`);

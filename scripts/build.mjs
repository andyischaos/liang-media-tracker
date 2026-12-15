import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { uniqueSourceCount } from "./model.mjs";
import { render } from "./pages.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const data = join(root, "data");
const output = join(root, "dist", "liang-media-tracker");
const read = file => JSON.parse(readFileSync(join(data, file), "utf8"));
const input = { through: read("edition.json").through, outlets: [], reactions: [] };
for (const name of readdirSync(data).sort()) {
  if (!name.endsWith(".json") || name === "edition.json") continue;
  const packet = read(name);
  if (!Array.isArray(packet.outlets) && !Array.isArray(packet.reactions)) {
    throw new Error(`${name}: expected an outlets or reactions array`);
  }
  input.outlets.push(...(packet.outlets ?? []));
  input.reactions.push(...(packet.reactions ?? []));
}

const pages = render(input);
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
writeFileSync(join(output, "data.json"), JSON.stringify(input, null, 2) + "\n");
console.log(`${pages.size} pages, ${input.outlets.length} outlets, ${uniqueSourceCount(items)} unique news sources, ${liang.length} Liang items, ${items.length - liang.length} comparator items, ${input.reactions.length} reactions`);

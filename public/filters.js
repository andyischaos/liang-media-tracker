const form = document.getElementById("filters");
const results = document.getElementById("results");
const total = document.getElementById("total");
const clear = document.querySelector("button[form=filters]");
const refine = form.querySelector(".refine");
const empty = document.getElementById("no-results");
const rows = Array.from(results.children);
const finder = document.getElementById("find-sources");
const examples = document.querySelector(".search-examples");
const url = new URL(location.href);
const normalize = value => value.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");
const names = new Map(rows.map(row => [row, normalize(row.dataset.name ?? row.textContent)]));

for (const control of form.querySelectorAll("[name]")) {
  const value = url.searchParams.get(control.name);
  if (value && (control.type === "search" || [...control.options].some(option => option.value === value))) {
    control.value = value;
  }
}

function compare(a, b, sort) {
  if (sort === "name") return a.dataset.name.localeCompare(b.dataset.name, "en");
  if (sort === "items") return b.dataset.items - a.dataset.items;
  const key = sort === "high" || sort === "low" ? "score" : sort;
  const left = a.dataset[key];
  const right = b.dataset[key];
  if (!left || !right) return Number(!left) - Number(!right);
  if (key === "score") return sort === "high" ? right - left : left - right;
  return left.localeCompare(right);
}

let previousSort = "";
function update() {
  const values = Object.fromEntries(new FormData(form));
  const search = normalize(values.q);
  const sort = values.sort ?? "";
  let matches = 0;
  for (const row of rows) {
    const data = row.dataset;
    row.hidden = !names.get(row).includes(search)
      || (values.medium && values.medium !== data.medium)
      || (values.scope && values.scope !== data.scope)
      || (values.kind && values.kind !== data.kind)
      || (values.platform && values.platform !== data.platform)
      || (values.evidence && !data.evidence.split(" ").includes(values.evidence))
      || (values.event && !data.event.split(" ").includes(values.event));
    if (!row.hidden) matches++;
  }
  if (previousSort !== sort) {
    results.append(...(sort ? [...rows].sort((a, b) => compare(a, b, sort)) : rows));
    previousSort = sort;
  }
  total.textContent = `${matches === rows.length ? matches : `${matches} of ${rows.length}`} ${total.dataset.unit}${rows.length === 1 ? "" : "s"}`;
  if (finder) finder.href = values.q ? `sources/?${new URLSearchParams({ q: values.q })}` : "sources/";
  clear.hidden = !Object.values(values).some(Boolean);
  if (refine) {
    const active = [values.medium, values.scope, values.evidence, sort].filter(Boolean).length;
    refine.querySelector("span").textContent = active ? `(${active})` : "";
  }
  empty.hidden = matches > 0;
  (results.closest("table") ?? results).hidden = matches === 0;

  for (const [name, value] of Object.entries(values)) {
    if (value) url.searchParams.set(name, value);
    else url.searchParams.delete(name);
  }
  history.replaceState(null, "", url.pathname + url.search + location.hash);
}

form.addEventListener("input", update);
refine?.addEventListener("click", () => {
  refine.setAttribute("aria-expanded", refine.getAttribute("aria-expanded") !== "true");
});
form.addEventListener("reset", () => {
  requestAnimationFrame(() => {
    update();
    form.elements.q.focus();
  });
});
update();
form.hidden = false;
if (examples) examples.hidden = false;

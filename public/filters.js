const form = document.getElementById("filters");
const results = document.getElementById("results");
const total = document.getElementById("total");
const rated = document.getElementById("rated");
const scoped = document.getElementById("scoped");
const clear = document.querySelector("button[form=filters]");
const refine = form.querySelector(".refine");
const empty = document.getElementById("no-results");
const rows = Array.from(results.children);
const finder = document.getElementById("find-sources");
const examples = document.querySelector(".search-examples");
const postOptions = form.querySelector(".post-options");
const sourceIntro = document.querySelector(".source-intro");
const podcastInfo = document.querySelector(".podcast-info");
const sortControl = form.elements.namedItem("sort");
const headers = [...document.querySelectorAll("thead th[data-key]")];
const url = new URL(location.href);
const normalize = value => value.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");
const names = new Map(rows.map(row => [row, normalize(row.dataset.name ?? row.textContent)]));

for (const control of form.querySelectorAll("[name]")) {
  const value = url.searchParams.get(control.name);
  if (value && (control.type === "search" || [...control.options].some(option => option.value === value))) {
    control.value = value;
  }
}

function compare(a, b, key, direction) {
  const left = a.dataset[key];
  const right = b.dataset[key];
  if (!left || !right) return Number(!left) - Number(!right);
  const order = key === "score" || key === "items" ? left - right : left.localeCompare(right, "en");
  return order * direction || a.dataset.outlet.localeCompare(b.dataset.outlet, "en");
}

function sortRows(sort) {
  let sorted = rows;
  for (const header of headers) {
    const { key, asc, desc } = header.dataset;
    const button = header.querySelector("button");
    const active = sort === asc || sort === desc;
    const ascending = sort === asc;
    if (active) {
      header.setAttribute("aria-sort", ascending ? "ascending" : "descending");
      sorted = [...rows].sort((a, b) => compare(a, b, key, ascending ? 1 : -1));
    } else {
      header.removeAttribute("aria-sort");
    }
    const nextAsc = active ? !ascending : key !== "items" && key !== "score";
    button.dataset.next = nextAsc ? asc : desc;
    button.setAttribute("aria-label", `${button.dataset.label}: sort ${nextAsc ? "ascending" : "descending"}`);
    button.querySelector(".direction").textContent = active ? (ascending ? "↑" : "↓") : "↕";
  }
  results.append(...sorted);
}

for (const header of headers) {
  const button = header.querySelector("button");
  button.hidden = false;
  header.classList.add("sortable");
  button.addEventListener("click", () => {
    sortControl.value = button.dataset.next;
    update();
  });
}

let previousSort;
function update() {
  if (podcastInfo) {
    sourceIntro.hidden = form.elements.evidence.value === "podcast";
    podcastInfo.hidden = !sourceIntro.hidden;
  }
  if (postOptions) {
    postOptions.hidden = form.elements.evidence.value !== "social";
    if (postOptions.hidden) form.elements.platform.value = "";
  }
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
  if (sortControl && previousSort !== sort) {
    sortRows(sort);
    previousSort = sort;
  }
  const size = rows.length.toLocaleString("en-US");
  total.textContent = `${matches === rows.length ? size : `${matches.toLocaleString("en-US")} of ${size}`} ${total.dataset.unit}${rows.length === 1 ? "" : "s"}`;
  if (rated) rated.textContent = rows.filter(row => !row.hidden && row.dataset.score !== "").length;
  if (scoped) scoped.textContent = rows.filter(row => !row.hidden && ["presentation", "visibility"].includes(row.dataset.assessment)).length;
  if (finder) finder.href = values.q ? `sources/?${new URLSearchParams({ q: values.q })}` : "sources/";
  clear.hidden = !Object.values(values).some(Boolean);
  if (refine) {
    const active = [values.medium, values.scope, values.evidence].filter(Boolean).length;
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
form.addEventListener("submit", event => {
  event.preventDefault();
  update();
});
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

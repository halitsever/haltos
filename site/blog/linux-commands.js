/* Puts the names you type into every command on the page, filters the list and copies. Nothing leaves the page. */
/** Quotes a value only when the shell would read it as something else. */
function quote(value, path) {
  if (path && (value === "~" || value === "~/")) return value;
  if (path && /^~\.[\w.]+$/.test(value)) return `"$HOME${value.slice(1)}"`;
  if (path && value.startsWith("~/")) return `~/${value.length > 2 ? quote(value.slice(2), false) : ""}`;
  /* A file name that starts with a dash would be read as an option. */
  const safe = path && value.startsWith("-") ? `./${value}` : value;
  return /^[\w.,:@%+/-]+$/.test(safe) ? safe : `'${safe.replace(/'/g, `'\\''`)}'`;
}

/** {file} takes the value as typed, {file.gz} adds an ending inside the quotes. */
function fill(template, input) {
  /* "photos/" would turn "photos.bak" into "photos/.bak", a copy inside itself. */
  const values = { ...input, folder: input.folder.replace(/(.)\/+$/, "$1") };
  return template.replace(/\{(\w+)((?:\.\w+)+|\/)?\}/g, (all, name, end = "") => (name in values ? quote(values[name] + end, name === "file" || name === "folder") : all));
}

if (typeof module !== "undefined") module.exports = { fill, quote };

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("commands");
  if (!box) return;
  const fields = [...box.querySelectorAll("[data-name]")];
  const search = box.querySelector("[data-search]");
  const none = document.querySelector("[data-none]");
  const rows = [...document.querySelectorAll(".lc-list li")];

  function write() {
    const values = Object.fromEntries(fields.map((f) => [f.dataset.name, f.value.trim() || f.defaultValue]));
    for (const row of rows) {
      const code = row.querySelector("code");
      code.textContent = fill(code.dataset.t, values);
    }
  }
  function filter() {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    for (const row of rows) {
      const text = `${row.querySelector("code").dataset.t} ${row.querySelector("span").textContent} ${row.dataset.more ?? ""}`.toLowerCase();
      row.hidden = !words.every((w) => text.includes(w));
    }
    for (const part of document.querySelectorAll(".lc-part")) part.hidden = !part.querySelector("li:not([hidden])");
    none.hidden = rows.some((r) => !r.hidden);
  }
  for (const f of fields) f.addEventListener("input", write);
  search.addEventListener("input", filter);
  box.querySelector("[data-print]").addEventListener("click", () => window.print());
  for (const row of rows) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Copy";
    button.setAttribute("aria-label", `Copy: ${row.querySelector("span").textContent}`);
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(row.querySelector("code").textContent);
        button.textContent = "Copied";
        setTimeout(() => { button.textContent = "Copy"; }, 1500);
      } catch { button.textContent = "Select it"; }
    });
    row.append(button);
  }
  box.hidden = false;
})();

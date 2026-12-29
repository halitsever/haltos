// Builds a find command from a few answers. Used by find-file-linux.html.
"use strict";

const q = (s) => (/^[\w./:@%+,=-]+$/.test(s) ? s : `'${s.replace(/'/g, "'\\''")}'`);
/** A folder: ~ has to stay outside the quotes, and a name may not look like an option. */
function folder(raw) {
  const s = raw.trim() || ".";
  if (s === "~") return "~";
  if (s.startsWith("~/")) return s === "~/" ? "~/" : "~/" + q(s.slice(2));
  return q(/^[-(!,)]/.test(s) ? "./" + s : s);
}

function buildFind(o) {
  const name = (o.name || "").trim(), skip = (o.skip || "").trim().replace(/^\.?\/+|\/+$/g, ""), where = folder(o.where || "");
  const notes = [], tests = [];
  const action = o.action || "list", files = action !== "list" || o.size === "big" || o.size === "small";
  if (skip.includes("/")) return { error: "Enter only the name of the folder to skip, such as node_modules." };
  if (name.includes("/")) return { error: "A file name has no slash. Put the folder in the field for the folder." };
  if (files || o.kind === "f") tests.push("-type f");
  else if (o.kind === "d") tests.push("-type d");
  if (name) {
    const pattern = o.match === "part" ? `*${name}*` : o.match === "ext" ? `*.${name.replace(/^\*?\./, "")}` : name;
    tests.push(`-iname ${/[*?[\]]/.test(pattern) ? `'${pattern.replace(/'/g, "'\\''")}'` : q(pattern)}`);
    notes.push("-iname finds small and capital letters. With -name, they have to match.");
  }
  const mb = Number(o.mb), days = Number(o.days);
  if (o.size === "big" || o.size === "small") {
    if (!(mb > 0) || !Number.isInteger(mb)) return { error: "Enter the size as a whole number of megabytes." };
    tests.push(o.size === "big" ? `-size +${mb}M` : `-size -${mb * 1048576}c`);
    if (o.size === "small") notes.push(`-size -${mb}M would be shorter, but find rounds up to whole megabytes and then misses files.`);
  }
  if (o.age === "new" || o.age === "old") {
    if (!(days > 0) || !Number.isInteger(days)) return { error: "Enter the days as a whole number." };
    tests.push(o.age === "new" ? `-mtime -${days}` : `-mtime +${days - 1}`);
    if (o.age === "old") notes.push(`+${days - 1} is right for ${days} ${days === 1 ? "day" : "days"}: find drops the started day before it compares.`);
  }
  const del = action === "delete";
  if (skip && del) tests.push(`-not -path ${q(`*/${skip}/*`)}`);
  let end = "";
  if (action === "text") {
    if (!o.text) return { error: "Enter the text you are looking for." };
    end = `-exec grep -lF -e ${q(o.text)} {} +`;
    notes.push("grep looks into each file that find gives it, and -l prints only the names.");
  } else if (action === "size") {
    end = "-exec du -h {} + | sort -hr | head -n 20";
    notes.push("Shows the 20 biggest, by the space they take on the disk.");
  } else if (skip && !del) end = "-print";
  const quiet = /^\/(?!home\/|Users\/|tmp|srv\/|mnt\/)/.test(where) ? " 2>/dev/null" : "";
  const start = `find ${where}`;
  if (quiet) notes.push("2>/dev/null hides \"Permission denied\". Put sudo in front to search those folders too.");
  const body = (skip && !del ? [`-name ${q(skip)} -prune -o`] : []).concat(tests, end ? [end] : []).join(" ");
  const line = (tail) => `${start}${body ? " " + body : ""}${tail}`;
  const code = quiet && end.includes(" | ") ? line("").replace(" | sort", `${quiet} | sort`) : line(quiet);
  if (del) {
    if (tests.length < 2) return { error: "Enter a name, a size or an age first. Otherwise this would delete every file." };
    return { code, danger: `${start} ${body} -delete${quiet}`, notes };
  }
  return { code, notes };
}

if (typeof module !== "undefined") module.exports = { buildFind };

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("find");
  if (!box) return;
  const get = (k) => box.querySelector(`[data-${k}]`), out = get("out");
  const keys = ["name", "match", "where", "action", "text", "kind", "size", "mb", "age", "days", "skip"];
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls ?? "" });
  function block(code) {
    const pre = el("pre", "", "post-code"), row = el("div", "", "ct-examples"), button = el("button", "Copy");
    pre.append(el("code", code)); button.type = "button"; row.append(button);
    button.addEventListener("click", () => navigator.clipboard.writeText(code).then(() => { button.textContent = "Copied"; }, () => {}));
    return [pre, row];
  }
  function draw() {
    const o = Object.fromEntries(keys.map((k) => [k, get(k).value]));
    get("if-text").hidden = o.action !== "text";
    get("if-kind").hidden = o.action !== "list";
    get("if-mb").hidden = o.size === "any";
    get("if-days").hidden = o.age === "any";
    const r = buildFind(o);
    if (r.error) return out.replaceChildren(el("p", r.error, "ct-error"));
    const items = [];
    if (r.danger) items.push(el("p", "First look at the list", "ct-label"), ...block(r.code), el("p", "Only if it is right, delete. There is no trash", "ct-label"), ...block(r.danger));
    else items.push(...block(r.code));
    if (r.notes.length) { const ul = el("ul"); ul.append(...r.notes.map((t) => el("li", t))); items.push(ul); }
    out.replaceChildren(...items);
  }
  box.addEventListener("input", draw);
  box.hidden = false;
  draw();
})();

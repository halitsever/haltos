/* Explains an rsync command part by part. Nothing leaves the page. */
const SHORT = {
  a: "Archive: with all folders inside, and keep links, permissions, times, group and owner (same as -rlptgoD)",
  v: "Show the name of every file", h: "Show sizes as K, M and G", P: "Show progress per file, and keep half-copied files (--partial --progress)",
  z: "Compress while sending. Helps on a slow network, not between two disks", n: "Dry run: only show what would happen",
  r: "Go into folders. Without -t or -a, the next run copies more than it needs to", l: "Copy links as links", L: "Copy the file a link points to", p: "Keep permissions", t: "Keep the time of the last change",
  g: "Keep the group", o: "Keep the owner, only works as root", D: "Keep device and special files", u: "Skip files that are newer at the target",
  c: "Compare the content, not only size and time. Slow, because every file is read", i: "Show for each file what changed", H: "Keep hard links", A: "Keep ACLs, the extended permissions",
  X: "Keep extended attributes", S: "Save space for files with large empty parts", W: "Send whole files, without looking for the parts that changed", x: "Stay on one file system",
  m: "Leave out folders that would be empty", b: "Keep the old version of a file that gets replaced", q: "Show errors only", R: "Keep the full path from the command", I: "Copy again, even if size and time match",
  O: "Don't set the time of folders", E: "Keep the executable bit", C: "Skip the files that version control programs ignore", k: "Treat a link to a folder as a folder", K: "Use a link to a folder at the target as a folder", e: "Program for the connection", y: "Look for a similar file to save data", f: "A filter rule", T: "Folder for temporary files", V: "Show the version", "0": "Names in lists end with a zero byte", "4": "Use IPv4", "6": "Use IPv6", s: "Send names safely to the server", N: "Keep the creation time", U: "Keep the time of the last access", d: "Take folders without what is in them", F: "Read rules from .rsync-filter files", J: "Don't set the time of links", M: "An option for the other side only", B: "Block size", "8": "Show special characters as they are" };
const LONG = { archive: "a", verbose: "v", "human-readable": "h", compress: "z", "dry-run": "n", recursive: "r", links: "l", "copy-links": "L", perms: "p", times: "t", group: "g", owner: "o", update: "u", checksum: "c", "itemize-changes": "i", "hard-links": "H", acls: "A", xattrs: "X", sparse: "S", "whole-file": "W", "one-file-system": "x", "prune-empty-dirs": "m", backup: "b", quiet: "q", relative: "R", "ignore-times": "I", executability: "E", "cvs-exclude": "C", rsh: "e", version: "V", crtimes: "N", atimes: "U", "omit-dir-times": "O", dirs: "d", fuzzy: "y", filter: "f", "temp-dir": "T" };
const OTHER = {
  delete: "Delete files at the target that are not in the source", "delete-after": "Delete at the target after copying", "delete-before": "Delete at the target before copying", "delete-during": "Delete at the target while copying", "delete-delay": "Look for files to delete while copying, delete at the end", del: "Same as --delete-during",
  "delete-excluded": "Also delete the excluded files at the target", "max-delete": "Stop deleting after this many files", exclude: "Skip what fits this pattern", include: "Don't skip what fits this pattern", "exclude-from": "Read the patterns to skip from this file", "include-from": "Read the patterns to keep from this file", "files-from": "Copy only the files in this list",
  progress: "Show progress per file", partial: "Keep half-copied files, so that the next run can go on", "partial-dir": "Put half-copied files here", inplace: "Write into the existing file instead of a new copy", append: "Only add the missing end of a file", "append-verify": "Add the missing end, then check the whole file", bwlimit: "Limit the speed, in KB per second if there is no letter",
  "ignore-existing": "Skip files that exist at the target", existing: "Only files that exist at the target", "remove-source-files": "Delete each file at the source after it was copied. Empty folders stay", "size-only": "Compare only the size", stats: "Show a summary at the end", "link-dest": "Make hard links to unchanged files in this folder, for backups with versions", "backup-dir": "Put replaced and deleted files here", mkpath: "Create all missing folders of the target path", info: "Choose what is shown", chmod: "Change the permissions of the copies", chown: "Change the owner of the copies", "numeric-ids": "Keep user and group numbers, don't look up names", timeout: "Give up after so many seconds without data", "log-file": "Write a log to this file", "rsync-path": "The rsync program on the other side", "max-size": "Skip files larger than this", "min-size": "Skip files smaller than this", "compress-level": "How hard to compress", "list-only": "List the files, copy nothing", port: "Port of an rsync server, not of SSH", "password-file": "Read the password for an rsync server from here", "safe-links": "Skip links that point outside", force: "Delete folders even if they are not empty", "modify-window": "Times may differ by this many seconds", "copy-unsafe-links": "Copy the file if a link points outside" };
const TAKES = new Set(["rsh", "exclude", "include", "exclude-from", "include-from", "files-from", "max-delete", "partial-dir", "bwlimit", "link-dest", "backup-dir", "info", "chmod", "chown", "timeout", "log-file", "rsync-path", "max-size", "min-size", "compress-level", "port", "password-file", "modify-window", "filter", "temp-dir"]);
const SHORT_TAKES = "efTMB";
const NOT_ON_MAC = ["-A", "-X", "-E", "-N", "-U", "-J", "--append-verify", "--info", "--mkpath", "--chmod", "--chown", "--acls", "--xattrs", "--crtimes", "--atimes", "--executability"];

/** Splits like a shell does, as far as quotes and backslashes go. */
function words(line) {
  const out = [];
  let word = null, quote = "";
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) { if (c === quote) quote = ""; else word += c; }
    else if (c === "'" || c === '"') { quote = c; word ??= ""; }
    else if (c === "\\" && i + 1 < line.length) word = (word ?? "") + line[++i];
    else if (/\s/.test(c)) { if (word !== null) out.push(word); word = null; }
    else word = (word ?? "") + c;
  }
  if (word !== null) out.push(word);
  return quote ? null : out;
}

function explainRsync(text) {
  const line = text.trim().replace(/\\\n\s*/g, " ").replace(/^[$#]\s+/, "");
  const list = words(line);
  if (!list) return { error: "A quote is not closed." };
  const start = list.indexOf("rsync");
  if (start < 0) return { error: "Paste a command that starts with rsync." };
  const parts = [], paths = [], notes = [], used = new Set(), values = {};
  const args = list.slice(start + 1);
  for (let i = 0; i < args.length; i++) {
    const w = args[i];
    if (/^--[a-z]/.test(w)) {
      const [, name, value] = w.match(/^--([^=]+)=?(.*)$/s);
      const val = w.includes("=") ? value : TAKES.has(name) ? args[++i] ?? "" : "";
      const off = !LONG[name] && !OTHER[name] && name.startsWith("no-") ? name.slice(3) : "";
      const what = LONG[name] ? SHORT[LONG[name]] : OTHER[name] ?? (off ? `Turns ${LONG[off] ? `-${LONG[off]}` : `--${off}`} off` : "");
      used.add(LONG[name] ?? name);
      (values[name] ??= []).push(val);
      parts.push([val ? `--${name}=${val}` : `--${name}`, what || "Not in our list. Look it up with: man rsync"]);
    } else if (/^-[^-]/.test(w)) {
      for (let k = 1; k < w.length; k++) {
        const c = w[k];
        if (SHORT_TAKES.includes(c)) {
          const val = w.slice(k + 1) || (args[++i] ?? "");
          used.add(c); (values[c] ??= []).push(val);
          parts.push([`-${c} ${val}`, SHORT[c]]);
          break;
        }
        used.add(c);
        if (!parts.some(([p]) => p === `-${c}`)) parts.push([`-${c}`, SHORT[c] ?? "Not in our list. Look it up with: man rsync"]);
      }
    } else if (w !== "--") paths.push(w);
  }
  const deletes = [...used].some((u) => u === "del" || u.startsWith("delete"));
  const lands = [];
  if (paths.length > 1) {
    const target = paths[paths.length - 1], base = target.endsWith("/") || target.endsWith(":") ? target : target + "/";
    for (const s of paths.slice(0, -1)) {
      if (/\*/.test(s)) lands.push(`Everything that fits ${s} lands in ${base}`);
      else if (/(^|[/:])\.{0,2}$/.test(s) || /\/\.$/.test(s)) lands.push(`What is in ${s} lands directly in ${base}`);
      else lands.push(`${s} itself is copied, you get ${base}${used.has("R") ? s.replace(/^\/|^[^/:]*:\/?/, "") : s.split(/[/:]/).pop()}`);
    }
  }
  if (deletes) {
    if (paths.length > 1 && paths.slice(0, -1).every((s) => /\/$/.test(s))) notes.push(`Everything in ${paths[paths.length - 1]} that isn't in the source gets deleted. Check the path twice.`);
    if (/\*(\s|$)/.test(paths.slice(0, -1).join(" "))) notes.push("With a * in the source, --delete leaves old files at the top level alone. Write the folder with a slash instead.");
  }
  for (const p of paths.includes("/") ? [] : values.exclude ?? []) {
    if (/^(~|\/(home|Users|var|etc|mnt|srv|opt|root)\/)/.test(p)) notes.push(`The pattern ${p} looks like a full path. It is counted from the folder you copy, not from the root of the disk, so it probably skips nothing.`);
  }
  if ((values.include ?? []).length && (values.exclude ?? []).includes("*") && !(values.include ?? []).includes("*/")) notes.push("Files in subfolders are missed. Put --include='*/' first.");
  if (used.has("a") && ["r", "l", "p", "t", "g", "o", "D"].some((c) => used.has(c) && new RegExp(`(^|\\s)-[A-Za-z]*${c}`).test(line))) notes.push("-a already contains -r, -l, -p, -t, -g, -o and -D, you can leave those out.");
  const mac = NOT_ON_MAC.filter((o) => (o.length === 2 ? used.has(o[1]) : used.has(o.slice(2))) );
  if (mac.length) notes.push(`The rsync that comes with macOS refuses ${mac.join(", ")}.`);
  const dry = used.has("n") ? "" : line.replace(/\n/g, " ").replace(/(^|\s)rsync(?=\s)/, "$1rsync -n" + (used.has("v") || used.has("i") ? "" : "v"));
  return { parts, lands, notes, dry: paths.length > 1 ? dry : "", deletes };
}

if (typeof module !== "undefined") module.exports = { explainRsync, words };

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("rsync");
  if (!box) return;
  const input = box.querySelector("[data-command]"), out = box.querySelector("[data-out]");
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls ?? "" });
  function draw() {
    const r = explainRsync(input.value);
    if (r.error) return out.replaceChildren(el("p", r.error, "ct-error"));
    const items = [];
    if (r.lands.length) items.push(el("p", "Where the files land", "ct-label"), ...r.lands.map((t) => el("p", t)));
    if (r.notes.length) { const ul = el("ul"); ul.append(...r.notes.map((t) => el("li", t))); items.push(el("p", "Look out", "ct-label"), ul); }
    if (r.parts.length) {
      const wrap = el("div", "", "post-table"), table = el("table"), body = el("tbody");
      for (const [option, what] of r.parts) { const tr = el("tr"), td = el("td"); td.append(el("code", option)); tr.append(td, el("td", what)); body.append(tr); }
      table.append(body); wrap.append(table); items.push(wrap);
    }
    if (r.dry) {
      const pre = el("pre", "", "post-code"), button = el("button", "Copy"), row = el("div", "", "ct-examples");
      pre.append(el("code", r.dry)); button.type = "button"; row.append(button);
      button.addEventListener("click", () => navigator.clipboard.writeText(r.dry).then(() => { button.textContent = "Copied"; }, () => {}));
      items.push(el("p", "Try it first, nothing is changed", "ct-label"), pre, row);
    }
    out.replaceChildren(...items);
  }
  input.addEventListener("input", draw);
  box.querySelectorAll("[data-example]").forEach((b) => b.addEventListener("click", () => { input.value = b.dataset.example; draw(); }));
  box.hidden = false;
  draw();
})();

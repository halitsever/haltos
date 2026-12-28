"use strict";

/* Shows what the first line of a bash for loop expands to. Follows bash: braces first, then variables
   and commands, then splitting at spaces, then file names. Compared with bash 5.2 in the pull request. */

const LOOP_SAMPLE = {
  files: ["a.txt", "b.txt", "my notes.txt", "photo.jpg"],
  vars: { n: "3", dir: "my files" },
  arrays: { names: ["Ann Lee", "Bob"], "@": ["one", "two words"] },
};

class LoopError extends Error {}
const stop = (text) => { throw new LoopError(text); };

/** Words of the list as nodes: a character, a variable or a command, each with its quoting. */
function loopWords(text) {
  const words = [];
  let word = null;
  let i = 0;
  const push = (node) => (word ??= []).push(node);
  const end = () => { if (word) words.push(word); word = null; };
  const closing = (from, open, close) => {
    for (let k = from, depth = 1; k < text.length; k++) {
      if (text[k] === open && open !== close) depth++;
      else if (text[k] === close && !--depth) return k;
    }
    return stop(`A ${close} is missing.`);
  };
  const dollar = (q) => {
    if (text.startsWith("$((", i)) stop("This page doesn't read $(( )) in a list.");
    if (text[i + 1] === "(") { const e = closing(i + 2, "(", ")"); push({ cmd: text.slice(i + 2, e), q }); i = e + 1; return; }
    if (text[i + 1] === "{") { const e = closing(i + 2, "{", "}"); push({ v: text.slice(i + 2, e), q }); i = e + 1; return; }
    const name = /^\$([A-Za-z_]\w*|[@*#])/.exec(text.slice(i));
    if (name) { push({ v: name[1], q, bare: /\w/.test(name[1]) }); i += name[0].length; return; }
    if (/^\$[\d?$!'"-]/.test(text.slice(i))) stop(`This page doesn't read ${text.slice(i, i + 2)}.`);
    push({ c: "$", q }); i++;
  };
  while (i < text.length) {
    const c = text[i];
    if (c === "'") {
      const e = text.indexOf("'", i + 1);
      if (e < 0) stop("A ' is missing.");
      word ??= []; push({ c: "", q: 1 });
      for (const x of text.slice(i + 1, e)) push({ c: x, q: 1 });
      i = e + 1;
    } else if (c === '"') {
      word ??= []; const at = word.length; i++;
      while (text[i] !== '"') {
        if (i >= text.length) stop('A " is missing.');
        if (text[i] === "\\" && /[$`"\\]/.test(text[i + 1] ?? "")) { push({ c: text[i + 1], q: 1 }); i += 2; }
        else if (text[i] === "$") dollar(1);
        else if (text[i] === "`") { const e = closing(i + 1, "`", "`"); push({ cmd: text.slice(i + 1, e), q: 1 }); i = e + 1; }
        else push({ c: text[i++], q: 1 });
      }
      i++;
      /* "${names[@]}" with nothing in it leaves no word, any other pair of quotes does. */
      if (!word.slice(at).some((x) => x.v && /(^|\[)@\]?$/.test(x.v))) word.splice(at, 0, { c: "", q: 1 });
    } else if (c === "\\") { if (i + 1 >= text.length) stop("The line ends with a backslash."); push({ c: text[i + 1], q: 1 }); i += 2; }
    else if (c === "$") dollar(0);
    else if (c === "`") { const e = closing(i + 1, "`", "`"); push({ cmd: text.slice(i + 1, e), q: 0 }); i = e + 1; }
    else if (/\s/.test(c)) { end(); i++; }
    else if (c === ";") { end(); return { words, rest: text.slice(i + 1).trim() }; }
    else if (c === "(") stop("bash stops here: syntax error near unexpected token `('. A list has no brackets around it. Write: for i in 1 2 3");
    else if (/[)&|<>]/.test(c)) stop(`bash stops here: syntax error near unexpected token \`${c}'.`);
    else if (c === "#" && !word) stop("Everything after # is a comment.");
    else { push({ c, q: 0 }); i++; }
  }
  end();
  return { words, rest: "" };
}

/** Everything between two braces that makes a sequence, such as 1..10 or a..e..2. */
function sequence(body) {
  if (!body.every((x) => x.c !== undefined && !x.q)) return null;
  const text = body.map((x) => x.c).join("");
  const nums = /^([+-]?\d+)\.\.([+-]?\d+)(?:\.\.([+-]?\d+))?$/.exec(text);
  const letters = /^([a-z])\.\.([a-z])(?:\.\.([+-]?\d+))?$/i.exec(text);
  if (!nums && !letters) return null;
  const m = nums ?? letters;
  const from = nums ? Number(m[1]) : m[1].charCodeAt(0);
  const to = nums ? Number(m[2]) : m[2].charCodeAt(0);
  if (letters && (m[1] < "a") !== (m[2] < "a")) stop("This page doesn't read a range from upper to lower case.");
  const step = Math.abs(Number(m[3] ?? 1)) || 1;
  if (Math.abs(to - from) / step > 100000) stop("That is more than 100,000 items. bash writes them all into memory before the loop starts.");
  const padded = nums && [m[1], m[2]].some((x) => /^[+-]?0\d/.test(x));
  const width = padded ? Math.max(m[1].length, m[2].length) : 0;
  const show = (v) => {
    if (letters) return String.fromCharCode(v);
    return v < 0 ? "-" + String(-v).padStart(width - 1, "0") : String(v).padStart(width, "0");
  };
  const out = [];
  for (let v = from; from <= to ? v <= to : v >= to; v += from <= to ? step : -step) out.push([...show(v)].map((c) => ({ c, q: 0 })));
  return out;
}

function braces(nodes) {
  const is = (x, c) => x.c === c && !x.q;
  for (let i = 0; i < nodes.length; i++) {
    if (!is(nodes[i], "{")) continue;
    let depth = 0, close = -1;
    const commas = [];
    for (let k = i; k < nodes.length; k++) {
      if (is(nodes[k], "{")) depth++;
      else if (is(nodes[k], "}") && !--depth) { close = k; break; }
      else if (is(nodes[k], ",") && depth === 1) commas.push(k);
    }
    if (close < 0) continue;
    const body = nodes.slice(i + 1, close);
    let options = null;
    if (commas.length) {
      const cuts = [i, ...commas, close];
      options = cuts.slice(1).flatMap((cut, k) => braces(nodes.slice(cuts[k] + 1, cut)));
    } else options = sequence(body);
    if (!options) continue;
    const before = nodes.slice(0, i);
    const after = braces(nodes.slice(close + 1));
    return options.flatMap((o) => after.map((a) => [...before, ...o, ...a]));
  }
  return [nodes];
}

function matcher(nodes) {
  let source = "";
  for (let i = 0; i < nodes.length; i++) {
    const { c, q } = nodes[i];
    if (!q && c === "*") source += ".*";
    else if (!q && c === "?") source += ".";
    else if (!q && c === "[") {
      const e = nodes.findIndex((x, k) => k > i + 1 && x.c === "]" && !x.q);
      if (e < 0) { source += "\\["; continue; }
      const set = nodes.slice(i + 1, e).map((x) => x.c).join("");
      if (!/^[!^]?[\w. -]+$/.test(set)) stop("This page doesn't read that pattern in [ ].");
      source += `[${set.replace(/^[!^]/, "^")}]`;
      i = e;
    } else source += c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${source}$`, "s");
}
const hasPattern = (nodes) => nodes.some((x) => !x.q && /^[*?[]$/.test(x.c));

function fileNames(nodes, env, notes) {
  const text = nodes.map((x) => x.c).join("");
  if (!hasPattern(nodes)) return [text];
  const local = text.startsWith("./");
  const part = local ? nodes.slice(nodes.findIndex((x) => x.c === "/") + 1) : nodes;
  if (part.some((x) => x.c === "/")) stop("This page only knows the files in its sample folder.");
  const test = matcher(part);
  const dots = part.find((x) => x.c)?.c === ".";
  const found = env.files.filter((f) => test.test(f) && (dots || f[0] !== ".")).map((f) => (local ? "./" : "") + f);
  if (found.length) return found;
  if (dots && /^\.[*?]/.test(part.map((x) => x.c).join(""))) stop("This page doesn't read patterns for hidden files.");
  notes.add("nomatch");
  return [text];
}

function runCommand(text, env, notes) {
  const { words } = loopWords(text);
  const args = words.flatMap((w) => braces(w)).flatMap((w) => fields(w, env, notes)).flatMap((f) => fileNames(f, env, new Set()));
  const name = args.shift();
  if (name === "seq") {
    if (!args.length || args.length > 3 || !args.every((a) => /^-?\d+$/.test(a))) stop("This page reads seq with one to three whole numbers.");
    const [first, step, last] = args.length === 1 ? [1, 1, +args[0]] : args.length === 2 ? [+args[0], 1, +args[1]] : args.map(Number);
    if (!step) stop("seq stops with an error when the step is 0.");
    if (Math.abs(last - first) / Math.abs(step) > 100000) stop("That is more than 100,000 items.");
    const out = [];
    for (let v = first; step > 0 ? v <= last : v >= last; v += step) out.push(v);
    return out.join("\n");
  }
  if (name === "ls") {
    if (args.some((a) => a[0] === "-")) stop("This page reads ls without options.");
    notes.add("ls");
    return (args.length ? env.files.filter((f) => args.includes(f)) : env.files).join("\n");
  }
  return stop("This page only runs seq and ls inside $( ).");
}

function valueOf(name, env) {
  const own = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);
  const m = /^([#!]?)([A-Za-z_]\w*|@|\*)(?:\[([@*]|\d+)\])?$/.exec(name);
  if (name === "#") return String(env.arrays["@"].length);
  if (!m) return stop(`This page doesn't read \${${name}}.`);
  const [, mark, id, index] = m;
  const list = id === "@" || id === "*" ? env.arrays["@"] : own(env.arrays, id) ?? (own(env.vars, id) === undefined ? [] : [env.vars[id]]);
  const star = index ?? (id === "@" || id === "*" ? id : undefined);
  if (mark === "!" && star === undefined) return stop("This page doesn't read ${!name}.");
  if (star === "@" || star === "*") {
    if (mark === "#") return String(list.length);
    return { list: mark === "!" ? list.map((_, k) => String(k)) : list, joined: star === "*" };
  }
  const value = list[star === undefined ? 0 : +star] ?? "";
  return mark === "#" ? String([...value].length) : value;
}

/** Variables and commands, then the split at spaces that quotes prevent. */
function fields(nodes, env, notes) {
  const out = [];
  let field = null;
  const end = () => { if (field) out.push(field); field = null; };
  const add = (text, q) => { field ??= []; for (const c of text) field.push({ c, q }); };
  const split = (text) => { for (const c of text) if (/[ \t\n]/.test(c)) end(); else add(c, 0); };
  for (let k = 0; k < nodes.length; k++) {
    let x = nodes[k];
    if (x.c !== undefined) { field ??= []; field.push(x); continue; }
    /* $n{1..3} becomes $n1 $n2 $n3, and those are other variables. */
    while (x.bare && nodes[k + 1]?.q === x.q && /^\w$/.test(nodes[k + 1].c ?? "")) x = { ...x, v: x.v + nodes[++k].c };
    const value = x.cmd !== undefined ? runCommand(x.cmd, env, notes) : valueOf(x.v, env);
    if (typeof value === "string") { if (x.q) { field ??= []; add(value, 1); } else split(value); continue; }
    if (!x.q) { value.list.forEach((item, at) => { if (at) end(); split(item); }); if (value.list.some((v) => /\s/.test(v))) notes.add("split"); continue; }
    if (value.joined) { field ??= []; add(value.list.join(" "), 1); if (value.list.length > 1) notes.add("star"); continue; }
    value.list.forEach((item, at) => { if (at) end(); field ??= []; add(item, 1); });
  }
  end();
  return out;
}

/** Whole number arithmetic, enough for the three parts of for (( ; ; )). */
function arithmetic(text, vars) {
  const tokens = text.match(/\s+|\d+|[A-Za-z_]\w*|&&|\|\||[=!<>]=|[-+*/%<>()]|[^]/g)?.filter((t) => t.trim()) ?? [];
  let i = 0;
  const LEVELS = [["||"], ["&&"], ["==", "!="], ["<", "<=", ">", ">="], ["+", "-"], ["*", "/", "%"]];
  const atom = () => {
    const t = tokens[i++];
    if (t === "(") { const v = level(0); if (tokens[i++] !== ")") stop("A ) is missing."); return v; }
    if (t === "-") return -atom();
    if (t === "+") return atom();
    if (/^\d/.test(t ?? "")) {
      if (/^0\d/.test(t)) { if (/[89]/.test(t)) stop(`bash stops here: ${t} starts with 0, so it is read as an octal number.`); return parseInt(t, 8); }
      return Number(t);
    }
    if (/^[A-Za-z_]/.test(t ?? "")) return Number(Object.hasOwn(vars, t) ? vars[t] : 0) || 0;
    return stop(`This page can't read "${text.trim()}".`);
  };
  const level = (l) => {
    if (l === LEVELS.length) return atom();
    let a = level(l + 1);
    while (LEVELS[l].includes(tokens[i])) {
      const op = tokens[i++], b = level(l + 1);
      if ((op === "/" || op === "%") && !b) stop("bash stops here: division by 0.");
      a = { "||": () => +!!(a || b), "&&": () => +!!(a && b), "==": () => +(a === b), "!=": () => +(a !== b), "<": () => +(a < b), "<=": () => +(a <= b), ">": () => +(a > b), ">=": () => +(a >= b), "+": () => a + b, "-": () => a - b, "*": () => a * b, "/": () => Math.trunc(a / b), "%": () => a % b }[op]();
    }
    return a;
  };
  const v = level(0);
  if (i < tokens.length) stop(`This page can't read "${text.trim()}".`);
  if (!Number.isSafeInteger(v)) stop("The numbers get too large for this page.");
  return v + 0;
}

function assign(text, vars) {
  const t = text.trim();
  if (!t) return;
  const step = /^(?:(\+\+|--)\s*([A-Za-z_]\w*)|([A-Za-z_]\w*)\s*(\+\+|--))$/.exec(t);
  if (step) { const id = step[2] ?? step[3]; vars[id] = arithmetic(id, vars) + ((step[1] ?? step[4]) === "++" ? 1 : -1); return; }
  const m = /^([A-Za-z_]\w*)\s*([-+*/%]?)=(?!=)([^]+)$/.exec(t);
  if (!m) { arithmetic(t, vars); return; }
  vars[m[1]] = arithmetic(m[2] ? `${m[1]}${m[2]}(${m[3]})` : m[3], vars);
}

function cStyle(text, env) {
  const m = /^for\s*\(\(([^]*?)\)\)\s*(?:;|\n|do\b|\{|$)/.exec(text);
  if (!m) stop("The two brackets at the end are missing. Write: for ((i = 0; i < 5; i++))");
  const parts = m[1].replace(/\$(\w+)/g, "$1").split(";");
  if (parts.length !== 3) stop("Three parts are needed between the brackets, with ; between them: start; condition; step.");
  const vars = { ...env.vars };
  assign(parts[0], vars);
  const name = /([A-Za-z_]\w*)/.exec(parts[0] + parts[2] + parts[1])?.[1] ?? "i";
  const items = [];
  while (!parts[1].trim() || arithmetic(parts[1], vars)) {
    if (items.length >= 10000) return { name, items, endless: true };
    items.push(String(vars[name] ?? ""));
    assign(parts[2], vars);
  }
  return { name, items };
}

function bashLoop(source, env = LOOP_SAMPLE) {
  const notes = new Set();
  try {
    const text = source.trim();
    if (!/^for\b/.test(text)) stop("Start with for, as in: for i in {1..5}");
    if (/^for\s*\(/.test(text)) {
      if (!/^for\s*\(\(/.test(text)) stop("Use two brackets: for ((i = 0; i < 5; i++))");
      return { ok: true, notes, ...cStyle(text, env) };
    }
    const m = /^for\s+(\S+?)(?:\s+in(?=\s|;|$)|\s*(?=;|$)|\s+(?=do\b))/.exec(text);
    if (!m) stop("After the name comes the word in, as in: for i in {1..5}");
    if (m[1][0] === "$") stop(`bash stops here: \`${m[1]}': not a valid identifier. Write the name without the $ here: for ${m[1].slice(1) || "i"} in`);
    if (!/^[A-Za-z_]\w*$/.test(m[1])) stop(`bash stops here: \`${m[1]}': not a valid identifier.`);
    if (!/\sin$/.test(m[0])) { notes.add("noin"); return { ok: true, name: m[1], items: [...env.arrays["@"]], notes }; }
    const { words } = loopWords(text.slice(m[0].length));
    if (words.some((w) => w[0].c === "~" && !w[0].q)) stop("This page doesn't read ~.");
    const list = words.flatMap(braces);
    const items = list.flatMap((w) => fields(w, env, notes)).flatMap((f) => fileNames(f, env, notes));
    const raw = text.slice(m[0].length);
    if (/\{[^{}\s]*\$[^\s]*\.\.|\{[^{}\s]*\.\.\$/.test(raw)) notes.add("bracevar");
    if (/["']\{[^{}]*\.\.[^{}]*\}["']/.test(raw)) notes.add("bracequote");
    if (/\{[^{}\s]*\.\.\.[^{}\s]*\}/.test(raw)) notes.add("dots");
    if (items.length > 1 && items.slice(0, -1).every((v) => /,$/.test(v))) notes.add("comma");
    if (items.length === 1 && /\n/.test(items[0])) notes.add("oneitem");
    return { ok: true, name: m[1], items, notes };
  } catch (e) {
    if (e instanceof LoopError) return { ok: false, error: e.message };
    throw e;
  }
}

if (typeof module !== "undefined") module.exports = bashLoop;

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("bash-loop");
  if (!box) return;
  const $ = (name) => box.querySelector(`[data-${name}]`);
  const NOTES = {
    bracevar: (r) => ["bash expands braces before variables, so a range can't end in one. Write: ", `for ((${r.name} = 1; ${r.name} <= n; ${r.name}++))`],
    bracequote: () => ["Quotes turn the range into plain text. Take them off."],
    dots: () => ["A range has two dots: ", "{1..5}"],
    comma: () => ["The commas became part of the values. Put only spaces between them."],
    split: () => ["A name with a space was cut in two. Put the array in quotes: ", '"${names[@]}"'],
    star: () => ["[*] in quotes joins everything into one item. Use [@] to keep them apart."],
    ls: () => ["The output of ls is cut at every space, so my notes.txt becomes two items. Let bash list the files: ", "for f in *"],
    nomatch: () => ["No file matches, so the loop runs once with the pattern itself. Put this line before the loop: ", "shopt -s nullglob"],
    oneitem: () => ["Quotes around $( ) make one item out of all lines. Take them off for numbers."],
    noin: () => ["Without in, the loop goes over the arguments of the script. Here they are one and two words."],
  };
  function draw() {
    const r = bashLoop($("line").value);
    const says = $("says"), notes = $("notes"), out = $("out");
    says.classList.toggle("uv-old", !r.ok || !!r.endless || r.notes?.size > 0);
    notes.textContent = "";
    out.parentElement.hidden = !r.ok || !r.items.some((v) => v !== "");
    if (!r.ok) { says.textContent = r.error; return; }
    const times = r.items.length === 1 ? "once" : `${r.items.length.toLocaleString("en")} times`;
    says.textContent = r.endless ? "This loop doesn't end. We stopped after 10,000 rounds." : r.items.length ? `The loop runs ${times}.` : "The loop doesn't run at all.";
    const lines = r.items.slice(0, 8).map((v) => `${r.name}=${/^[\w./:-]+$/.test(v) ? v : JSON.stringify(v).replace(/\\\\/g, "\\")}`);
    if (r.items.length > 8) lines.push(r.endless ? "..." : `... and ${(r.items.length - 8).toLocaleString("en")} more`);
    out.textContent = lines.join("\n");
    for (const key of r.notes) {
      const [text, code] = NOTES[key](r);
      const li = document.createElement("li");
      li.append(text);
      if (code) { const c = document.createElement("code"); c.textContent = code; li.append(c); }
      notes.append(li);
    }
  }
  $("line").addEventListener("input", draw);
  for (const b of box.querySelectorAll("[data-example]")) b.addEventListener("click", () => { $("line").value = b.textContent; draw(); });
  draw();
  box.hidden = false;
})();

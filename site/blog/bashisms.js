// Finds bash-only syntax in a script and shows the POSIX way. Used by bash-vs-sh.html.
// Every rule was compared with dash 0.5.12 on Ubuntu 24.04.
"use strict";

/** Replaces text by blanks, so that columns and quote marks stay where they were. */
const blank = (s) => s.replace(/[^\n]/g, " ");

/**
 * Two views of the script with the same length.
 * code: comments, heredocs and everything inside quotes blanked.
 * vars: like code, but text in double quotes and open heredocs stays, since $ works there.
 */
function views(source) {
  let code = "", vars = "";
  const pending = [], n = source.length;
  const put = (s, c, v) => { code += c ? s : blank(s); vars += v ? s : blank(s); };
  let i = 0;
  while (i < n) {
    const ch = source[i], prev = source[i - 1];
    if (ch === "\\") { put(source.slice(i, i + 2), false, false); i += 2; continue; }
    if (ch === "#" && (i === 0 || /[\s;&|(]/.test(prev))) {
      const end = source.indexOf("\n", i), stop = end < 0 ? n : end;
      put(source.slice(i, stop), false, false); i = stop; continue;
    }
    if (ch === "'") {
      const end = source.indexOf("'", i + 1), ansi = prev === "$";
      let stop = end < 0 ? n - 1 : end;
      if (ansi) { stop = i + 1; while (stop < n && source[stop] !== "'") stop += source[stop] === "\\" ? 2 : 1; }
      put("'", true, true); put(source.slice(i + 1, stop), false, false);
      if (stop < n && stop > i) put("'", true, true);
      i = stop + 1; continue;
    }
    if (ch === '"') {
      let j = i + 1, depth = 0;
      for (; j < n; j++) {
        if (source[j] === "\\") { j++; continue; }
        if (source[j] === "$" && source[j + 1] === "(") { depth++; j++; continue; }
        if (depth && source[j] === ")") { depth--; continue; }
        if (!depth && source[j] === '"') break;
      }
      const inside = source.slice(i + 1, j);
      put('"', true, true); put(inside.replace(/\\[^\n]/g, "  "), false, true);
      if (j < n) put('"', true, true);
      i = j + 1; continue;
    }
    if (source.startsWith("<<<", i)) { put("<<<", true, true); i += 3; continue; }
    const here = /^<<(-?)[ \t]*(?:'([^'\n]+)'|"([^"\n]+)"|\\?([A-Za-z_][\w]*))/.exec(source.slice(i, i + 120));
    if (here && !/\$\(\([^)]*$/.test(code.slice(-40))) {
      pending.push({ word: here[2] || here[3] || here[4], tabs: here[1], open: !!here[4] && !here[0].includes("\\") });
      put(here[0], true, true); i += here[0].length; continue;
    }
    if (ch === "\n" && pending.length) {
      put("\n", true, true); i++;
      for (const doc of pending.splice(0)) {
        while (i < n) {
          const end = source.indexOf("\n", i), stop = end < 0 ? n : end, line = source.slice(i, stop);
          const last = (doc.tabs ? line.replace(/^\t+/, "") : line) === doc.word;
          put(line, false, !last && doc.open);
          if (stop < n) put("\n", true, true);
          i = stop + 1;
          if (last) break;
        }
      }
      continue;
    }
    put(ch, true, true); i++;
  }
  return { code, vars };
}

/** Where a command can start. */
const S = String.raw`(?:^|[;&|({!]|\$\(|\b(?:then|do|else|elif|if|while|until)\s)\s*`;
const cmd = (body) => new RegExp(S + body, "g");

/** [id, view, pattern, what it is, what dash does, POSIX way] */
const RULES = [
  ["double-bracket", "code", cmd(String.raw`(\[\[)(?=\s)`), "[[ ]] test", "prints “[[: not found” and takes the false branch", '[ "$a" = "$b" ], or case $a in b*) ... ;; esac for patterns'],
  ["equals", "code", /(?:^|[\s;&|(!])\[\s[^\]\n]*?\s(==)\s|\btest\s[^;\n]*?\s(==)\s/g, "== inside [ ]", "prints “unexpected operator” and takes the false branch", '[ "$a" = "$b" ]'],
  ["array", "code", /(?:^|[\s;&|(])([A-Za-z_]\w*\+?=\()/g, "array", "stops with a syntax error", 'set -- one two, then "$@" and "$1"'],
  ["brace", "code", /(\{(?:-?\d+|[A-Za-z])\.\.(?:-?\d+|[A-Za-z])(?:\.\.-?\d+)?\})/g, "brace range", "keeps the text as it is, no error", "$(seq 1 3)"],
  ["brace-list", "code", /(?:^|[^$\\])(\{[^\s{}$;]*,[^\s{};]*\})/g, "brace list", "keeps the text as it is, no error", "write the words out: file.txt file.bak"],
  ["power", "code", /\$\(\([^)]*?(\*\*)/g, "** power", "stops with an arithmetic error", "$((2 * 2 * 2))"],
  ["increment", "code", /\$\(\([^)]*?(\+\+|--(?=\s*\w*\s*\)))/g, "++ in arithmetic", "stops with an arithmetic error", "i=$((i + 1))"],
  ["for-arith", "code", /\bfor\s*(\(\()/g, "for (( ))", "stops with a syntax error", 'i=0; while [ "$i" -lt 3 ]; do ...; i=$((i + 1)); done'],
  ["arith-command", "code", cmd(String.raw`(\(\()(?=[^\n]*\)\))`), "(( )) command", "looks for a command with that name", "i=$((i + 1)), or [ \"$i\" -gt 3 ] for a test"],
  ["function", "code", cmd(String.raw`(function)\s+[\w:.-]+`), "function keyword", "stops with a syntax error", "name() { ...; }"],
  ["source", "code", cmd(String.raw`(source)\s+\S`), "source", "prints “source: not found” and carries on", ". ./file"],
  ["ansi-quote", "code", /(\$')/g, "$'...' quotes", "leaves the $ in the text, no error", "$(printf 'a\\tb')"],
  ["here-string", "code", /(<<<)/g, "here-string <<<", "stops with a syntax error", "printf '%s\\n' \"$text\" | command"],
  ["process-sub", "code", /(?:^|\s)([<>]\()/g, "process substitution", "stops with a syntax error", "a pipe or a temporary file"],
  ["both-redirect", "code", /(&>>?)/g, "&> redirect", "runs the command in the background and leaves its output on the screen, no error", "command > file 2>&1"],
  ["pipe-both", "code", /(\|&)/g, "|& pipe", "stops with a syntax error", "command 2>&1 | other"],
  ["fallthrough", "code", /(;;?&)/g, ";& in case", "stops with a syntax error", "repeat the commands, or call a function"],
  ["case-change", "vars", /(\$\{\w+(?:\^\^?|,,?)[^}]*\})/g, "upper or lower case", "stops with “Bad substitution”", "printf '%s' \"$a\" | tr '[:lower:]' '[:upper:]'"],
  ["replace", "vars", /(\$\{\w+\/[^}]*\})/g, "replace in a variable", "stops with “Bad substitution”", "printf '%s\\n' \"$a\" | sed 's/old/new/'"],
  ["substring", "vars", /(\$\{\w+:\s*(?:\d|\$|\(|\s-)[^}]*\})/g, "part of a variable", "stops with “Bad substitution”", "printf '%s\\n' \"$a\" | cut -c1-3"],
  ["indirect", "vars", /(\$\{!\w+[^}]*\})/g, "indirect variable", "stops with “Bad substitution”", "eval, or a case that picks the variable"],
  ["array-read", "vars", /(\$\{#?\w+\[[^\]]*\][^}]*\})/g, "array element", "stops with “Bad substitution”", '"$1", "$2" or "$@" after set --'],
  ["bash-variable", "vars", /(\$\{?(?:RANDOM|SECONDS|BASH_SOURCE|BASH_VERSION|BASHPID|EPOCHSECONDS|FUNCNAME|PIPESTATUS|HOSTNAME|UID|EUID|OSTYPE)\b\}?)/g, "bash variable", "finds it empty, unless you set it yourself", ""],
  ["append", "code", /(?:^|[\s;&|({])([A-Za-z_]\w*\+=)(?!\()/g, "+= append", "prints “not found” and leaves the variable as it was", 'a="$a more"'],
  ["bash-command", "code", cmd(String.raw`(declare|typeset|shopt|mapfile|readarray|pushd|popd|dirs|let|compgen|complete|disown|enable|caller)(?=\s|$)`), "bash command", "prints “not found” and carries on", ""],
  ["pipefail", "code", cmd(String.raw`set\s+(?:-\w+\s+)*-\w*o\s+(pipefail|errtrace|functrace|posix)\b`), "set -o option", "stops with “Illegal option”", "check each command on its own"],
  ["errtrace", "code", cmd(String.raw`set\s+-\w*(E|T)\w*`), "set -E or -T", "stops with “Illegal option”", "set -eu"],
  ["read-option", "code", cmd(String.raw`(?:IFS=\S*\s+)?read\s+(?:-[rp]+\s+)*(-\w*[adeinNstu]\w*)`), "read option", "prints “Illegal option”", "read -r name"],
  ["echo-option", "code", cmd(String.raw`echo\s+(-\w*[eE]\w*)(?=\s)`), "echo -e", "prints the -e as text, no error", "printf 'a\\tb\\n'"],
  ["trap-err", "code", /\btrap\s[^\n;]*?\s(ERR|DEBUG|RETURN)\b/g, "trap ERR", "prints “bad trap”", "trap ... EXIT, and check $? there"],
  ["printf-v", "code", cmd(String.raw`printf\s+(-v)\s`), "printf -v", "prints “Illegal option -v”", "x=$(printf ...)"],
];

const EXTRA = {
  RANDOM: "$(od -An -N2 -tu2 /dev/urandom)", HOSTNAME: "$(hostname)", BASH_SOURCE: "$0", UID: "$(id -u)", EUID: "$(id -u)", EPOCHSECONDS: "$(date +%s)",
  declare: "name=value", typeset: "name=value", let: "i=$((i + 1))", pushd: "(cd dir && command)", popd: "(cd dir && command)", mapfile: "while IFS= read -r line; do ...; done < file", readarray: "while IFS= read -r line; do ...; done < file",
};

function checkScript(source) {
  const text = source.replace(/\r\n?/g, "\n");
  const first = text.split("\n")[0], bang = /^#!\s*(\S+)(?:\s+(?:-S\s+)?(\S+))?/.exec(first);
  const name = bang ? (/\/env$/.test(bang[1]) ? bang[2] || "" : bang[1]).split("/").pop() : "";
  const view = views(text), found = [];
  for (const [id, key, pattern, what, dash, posix] of RULES)
    for (const m of view[key].matchAll(pattern)) {
      const hit = m[1] || m[2], at = m.index + m[0].lastIndexOf(hit), word = /\w+/.exec(hit)?.[0];
      found.push({ id, at, line: text.slice(0, at).split("\n").length, hit, what, dash, posix: posix || EXTRA[word] || "no short replacement, keep this script in bash" });
    }
  found.sort((a, b) => a.at - b.at);
  return { shell: name, found: found.filter((f, i) => !found.some((g, j) => j < i && g.at === f.at)), lines: text.split("\n") };
}

if (typeof module !== "undefined") module.exports = { checkScript, RULES };

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("bashisms");
  if (!box) return;
  const area = box.querySelector("textarea"), out = box.querySelector("[data-out]");
  const el = (tag, text = "", name = "") => { const e = document.createElement(tag); e.textContent = text; if (name) e.className = name; return e; };
  const places = (n) => (n === 1 ? "1 place" : `${n} places`);
  const verdict = (shell, n) => {
    if (shell === "bash") return n ? `The first line asks for bash, so ./script.sh works. Started with sh script.sh, it differs in ${places(n)}:` : "The first line asks for bash, and nothing bash-only was found. It should run in sh too.";
    if (shell && shell !== "sh" && shell !== "dash") return `The first line asks for ${shell}. In sh, it would differ in ${places(n)}${n ? ":" : "."}`;
    const start = shell ? `The first line asks for ${shell}, which is dash on Ubuntu.` : "There is no #! line, so the shell that starts the script decides. In dash:";
    return n ? `${start} ${n === 1 ? "1 place needs" : `${n} places need`} a change, or make the first line #!/usr/bin/env bash.` : `${start} Nothing bash-only was found.`;
  };
  const draw = () => {
    if (!area.value.trim()) return out.replaceChildren(el("p", "Paste a script to check it."));
    const r = checkScript(area.value), list = el("ol", "", "sh-list");
    for (const f of r.found.slice(0, 60)) {
      const li = el("li"), does = el("p", `${f.what}: dash ${f.dash}.`), fix = el("p", "Use instead: ");
      fix.append(f.posix.startsWith("no short") ? f.posix : el("code", f.posix));
      li.append(el("span", `Line ${f.line}`), el("code", r.lines[f.line - 1].trim().slice(0, 160)), does, fix);
      list.append(li);
    }
    out.replaceChildren(el("p", verdict(r.shell, r.found.length), "ct-label"), ...(r.found.length ? [list] : []));
    if (r.found.length > 60) out.append(el("p", "Only the first 60 are shown."));
  };
  area.addEventListener("input", draw); box.hidden = false; draw();
})();

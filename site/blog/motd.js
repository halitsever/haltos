// Builds a login banner for Linux and a motd line for Minecraft. Used by what-is-motd.html.
"use strict";

const LINUX_COLORS = { none: "", white: "1;37", green: "1;32", cyan: "1;36", yellow: "1;33", red: "1;31" };
/** label, shell command that prints the value, sample for the preview */
const FACTS = {
  system: ["system", `. /etc/os-release; echo "$PRETTY_NAME"`, "Ubuntu 26.04 LTS"],
  uptime: ["uptime", "uptime -p | sed 's/^up //'", "3 days, 4 hours"],
  load: ["load", "cut -d' ' -f1-3 /proc/loadavg", "0.08 0.03 0.01"],
  memory: ["memory", `free -h | awk '/^Mem:/ {print $3 " / " $2}'`, "1.2Gi / 7.8Gi"],
  disk: ["disk", `df -h / | awk 'NR==2 {print $3 " / " $2}'`, "12G / 75G"],
  address: ["address", "hostname -I | cut -d' ' -f1", "203.0.113.10"],
};
const PATH = "/etc/update-motd.d/01-custom";

function buildLinux({ text, color = "none", facts = [], quiet = false }) {
  const message = text.replace(/\r/g, "").replace(/\s+$/, "");
  if (!message.trim() && !facts.length) return { error: "Write a message or pick a line to show." };
  if (/^(?:MOTD_TEXT|MOTD_FILE)$/m.test(message)) return { error: "MOTD_TEXT and MOTD_FILE are used by the script itself. Change that line." };
  const c = LINUX_COLORS[color], script = ["#!/bin/sh", "echo"];
  if (message.trim()) {
    if (c) script.push(`printf '\\033[${c}m'`);
    script.push("cat <<'MOTD_TEXT'", message, "MOTD_TEXT");
    if (c) script.push("printf '\\033[0m'");
    script.push("echo");
  }
  for (const f of facts) script.push(`printf '%-9s%s\\n' ${FACTS[f][0]} "$(${FACTS[f][1]})"`);
  if (facts.length) script.push("echo");
  const code = script.join("\n");
  const install = [`sudo tee ${PATH} > /dev/null <<'MOTD_FILE'`, code, "MOTD_FILE", `sudo chmod +x ${PATH}`];
  if (quiet) install.push("sudo chmod -x /etc/update-motd.d/00-header /etc/update-motd.d/10-help-text /etc/update-motd.d/50-motd-news");
  return { install: install.join("\n"), message, facts: facts.map((f) => `${FACTS[f][0].padEnd(9)}${FACTS[f][2]}`) };
}

/** Java Edition colors, from the Formatting codes page of the Minecraft Wiki. */
const MC = { 0: "#000000", 1: "#0000AA", 2: "#00AA00", 3: "#00AAAA", 4: "#AA0000", 5: "#AA00AA", 6: "#FFAA00", 7: "#AAAAAA", 8: "#555555", 9: "#5555FF", a: "#55FF55", b: "#55FFFF", c: "#FF5555", d: "#FF55FF", e: "#FFFF55", f: "#FFFFFF" };
const STYLES = { k: "random", l: "bold", m: "strike", n: "underline", o: "italic" };

/** Splits one line into runs of text. A color switches the styles off, as in the game. */
function parseMinecraft(line) {
  const runs = [];
  let now = { color: "7", styles: [] };
  const add = (t) => { const last = runs[runs.length - 1]; if (last && last.now === now) last.text += t; else runs.push({ text: t, now }); };
  for (let i = 0; i < line.length; i++) {
    const k = (line[i + 1] || "").toLowerCase();
    if (!"&§".includes(line[i]) || !/^[0-9a-fk-or]$/.test(k)) { add(line[i]); continue; }
    now = k === "r" ? { color: "7", styles: [] } : MC[k] ? { color: k, styles: [] } : { color: now.color, styles: [...new Set([...now.styles, STYLES[k]])] };
    i++;
  }
  return runs.map((r) => ({ text: r.text, color: MC[r.now.color], styles: r.now.styles }));
}

function buildMinecraft(text) {
  const lines = text.replace(/\r/g, "").replace(/\n+$/, "").split("\n");
  if (!lines.join("").trim()) return { error: "Write the text for your server." };
  if (lines.length > 2) return { error: "The server list has room for two lines. Remove one." };
  const value = lines.map((l) => l.replace(/&(?=[0-9a-fk-or])/gi, "§")).join("\n");
  const line = "motd=" + value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/^ /, "\\ ").replace(/[^\x20-\x7e]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0"));
  const runs = lines.map(parseMinecraft);
  return { line, runs, length: Math.max(...runs.map((r) => r.reduce((n, x) => n + [...x.text].length, 0))) };
}

if (typeof module !== "undefined") module.exports = { buildLinux, buildMinecraft, parseMinecraft };

if (typeof document !== "undefined") (() => {
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? "", className: cls ?? "" });
  function block(code) {
    const pre = el("pre", "", "post-code"), row = el("div", "", "ct-examples"), button = el("button", "Copy");
    pre.append(el("code", code)); button.type = "button"; row.append(button);
    button.addEventListener("click", () => navigator.clipboard.writeText(code).then(() => { button.textContent = "Copied"; }, () => {}));
    return [pre, row];
  }
  const linux = document.getElementById("motd-linux"), mc = document.getElementById("motd-minecraft");
  if (linux) {
    const get = (k) => linux.querySelector(`[data-${k}]`), css = { none: "", white: "#fafafa", green: "#4ade80", cyan: "#22d3ee", yellow: "#facc15", red: "#f87171" };
    const draw = () => {
      const color = get("color").value;
      const r = buildLinux({ text: get("text").value, color, quiet: get("quiet").checked, facts: [...linux.querySelectorAll("[data-fact]:checked")].map((x) => x.value) });
      if (r.error) return get("out").replaceChildren(el("p", r.error, "ct-error"));
      const screen = el("pre", "", "motd-screen"), message = el("span", r.message);
      message.style.color = css[color];
      if (r.message) screen.append(message, r.facts.length ? "\n\n" : "");
      screen.append(r.facts.join("\n"));
      get("out").replaceChildren(el("p", "What you see after login (sample figures)", "ct-label"), screen, el("p", "Paste this on the server", "ct-label"), ...block(r.install));
    };
    linux.addEventListener("input", draw); linux.hidden = false; draw();
  }
  if (mc) {
    const get = (k) => mc.querySelector(`[data-${k}]`), area = get("text");
    const draw = () => {
      const r = buildMinecraft(area.value);
      if (r.error) return get("out").replaceChildren(el("p", r.error, "ct-error"));
      const screen = el("pre", "", "motd-screen");
      r.runs.forEach((runs, i) => {
        if (i) screen.append("\n");
        for (const x of runs) {
          const span = el("span", x.text); span.style.color = x.color;
          if (x.styles.includes("bold")) span.style.fontWeight = "700";
          if (x.styles.includes("italic")) span.style.fontStyle = "italic";
          span.style.textDecoration = [x.styles.includes("underline") && "underline", x.styles.includes("strike") && "line-through"].filter(Boolean).join(" ");
          screen.append(span);
        }
      });
      const long = r.length > 45 ? [el("p", `The longest line has ${r.length} characters. Long lines can be cut off, so look at it in the game.`)] : [];
      get("out").replaceChildren(el("p", "Preview", "ct-label"), screen, ...long, el("p", "The line for server.properties", "ct-label"), ...block(r.line));
    };
    for (const [k, color] of Object.entries(MC)) {
      const b = el("button"); b.type = "button"; b.dataset.code = k; b.style.background = color; b.setAttribute("aria-label", `Color &${k}`); b.title = `&${k}`;
      get("colors").append(b);
    }
    mc.addEventListener("click", (e) => {
      const k = e.target.dataset?.code;
      if (!k) return;
      area.setRangeText(`&${k}`, area.selectionStart, area.selectionStart, "end"); area.focus(); draw();
    });
    mc.addEventListener("input", draw); mc.hidden = false; draw();
  }
})();

/* Reads the output of netstat, ss and lsof and says it in plain words. Nothing leaves the page. */
const STATES = {
  LISTEN: "Waits for connections",
  ESTABLISHED: "Connected",
  TIME_WAIT: "Closed, the system waits for late packets",
  CLOSE_WAIT: "The other side hung up, this program hasn't closed yet",
  SYN_SENT: "Tries to connect, no answer yet",
  SYN_RECEIVED: "Someone is connecting right now",
  FIN_WAIT_1: "Closing", FIN_WAIT_2: "Closing", CLOSING: "Closing", LAST_ACK: "Closing", CLOSED: "Closed", BOUND: "Holds a port, no connection",
};
const ALIAS = { LISTENING: "LISTEN", ESTAB: "ESTABLISHED", SYN_RECV: "SYN_RECEIVED", SYN_RCVD: "SYN_RECEIVED", SYN_SEND: "SYN_SENT", FIN_WAIT1: "FIN_WAIT_1", FIN_WAIT2: "FIN_WAIT_2", TIMED_WAIT: "TIME_WAIT", CLOSE: "CLOSED", UNCONN: "", NONE: "" };
const USUAL = { 21: "FTP", 22: "SSH", 25: "mail", 53: "DNS", 80: "a web server", 135: "Windows RPC", 139: "Windows file sharing", 443: "a web server with HTTPS", 445: "Windows file sharing", 631: "printing", 1433: "SQL Server", 3306: "MySQL or MariaDB", 3389: "Remote Desktop", 5353: "device discovery (mDNS)", 5432: "PostgreSQL", 5900: "screen sharing (VNC)", 6379: "Redis", 27017: "MongoDB" };

const stateOf = (word) => {
  const key = word.toUpperCase().replace(/-/g, "_");
  return key in ALIAS ? ALIAS[key] : key in STATES ? key : null;
};

/* Linux and Windows write host:port, a Mac writes host.port. */
function address(text) {
  const colon = text.lastIndexOf(":");
  const at = colon >= 0 && /^(\d+|\*|[a-z][\w-]*)$/i.test(text.slice(colon + 1)) ? colon : text.lastIndexOf(".");
  if (at < 0) return null;
  return { host: text.slice(0, at).replace(/^\[|\]$/g, "") || "*", port: text.slice(at + 1) };
}

const isLocal = (host) => /^(127\.|::1(%|$)|::ffff:127\.|localhost)/i.test(host);
const isAny = (host) => /^(\*|0\.0\.0\.0|::|::ffff:0\.0\.0\.0)(%.*)?$/.test(host);

function readLine(line) {
  const t = line.trim().split(/\s+/);
  const lsof = line.match(/^(\S+)\s+(\d+)\s+\S+\s+\d+\S*\s+IPv[46]\s.*\s(TCP|UDP)\s+(\S+?)(?:->(\S+))?(?:\s+\((\w+)\))?\s*$/);
  if (lsof) return { from: "lsof", proto: lsof[3].toLowerCase(), local: address(lsof[4]), peer: lsof[5] ? address(lsof[5]) : null, state: lsof[6] ? stateOf(lsof[6]) : "", pid: lsof[2], program: lsof[1].replace(/\\x20/g, " ") };
  let proto = "";
  if (/^(tcp|udp)(4|6|46)?$/i.test(t[0])) proto = t.shift().toLowerCase().slice(0, 3);
  if (t.length < 4 && !(proto && t.length >= 2)) return null;

  /* ss: the state stands before the queues. */
  if (stateOf(t[0]) !== null && /^\d+$/.test(t[1]) && /^\d+$/.test(t[2]) && t[4]) {
    const who = line.match(/users:\(\("([^"]*)",pid=(\d+)/);
    return { from: "ss", proto: proto || "tcp", local: address(t[3]), peer: address(t[4]), state: stateOf(t[0]), pid: who?.[2] ?? "", program: who?.[1] ?? "" };
  }
  if (!proto) return null;
  const queues = /^\d+$/.test(t[0]) && /^\d+$/.test(t[1]);
  if (queues) t.splice(0, 2);
  const [local, peer, ...rest] = t;
  if (!local || !peer) return null;
  const state = rest[0] ? stateOf(rest[0]) : null;
  if (state !== null) rest.shift();
  const row = { from: queues ? "unix" : "windows", proto, local: address(local), peer: address(peer), state: state ?? "", pid: "", program: "" };
  const tail = rest.join(" ");
  /* PID 0 on Windows stands for a closed connection that belongs to no program any more. */
  if (!queues) row.pid = /^[1-9]\d*$/.test(rest.at(-1) ?? "") ? rest.at(-1) : "";
  else {
    const linux = tail.match(/(?:^|\s)(\d+)\/(.*?)(?:\s+(?:off|on|keepalive|timewait)\s+\(.*)?$/);
    const mac = tail.match(/^(?:\d+\s+){4}(.+?):(\d+)\s+[0-9a-f]{5}\s/);
    if (linux) [, row.pid, row.program] = linux;
    else if (mac) [, row.program, row.pid] = mac;
  }
  return row;
}

function readPorts(text) {
  const rows = [];
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim()) continue;
    /* netstat -b on Windows writes the program on the line below. */
    const exe = line.match(/^\s*\[([^\]]+\.exe)\]\s*$/i);
    if (exe && rows.length) { rows.at(-1).program = exe[1]; continue; }
    const row = readLine(line);
    if (row?.local) rows.push(row);
  }
  /* UDP has no states: a socket without a partner waits for packets. */
  for (const r of rows) r.open = r.state === "LISTEN" || (r.proto === "udp" && (!r.peer || r.peer.port === "*" || r.peer.port === "0"));
  return rows;
}

const reach = (host) => (isLocal(host) ? "Only this computer" : isAny(host) ? "Every network it is on" : `Through ${host}`);

function commands(system, port) {
  const p = /^\d{1,5}$/.test(port) && +port > 0 && +port < 65536 ? port : "8080";
  return {
    windows: [["All open ports", "netstat -ano"], [`Who uses port ${p}`, `netstat -ano | findstr :${p}`], ["Name of a program by its PID", 'tasklist /fi "PID eq 1234"']],
    linux: [["All open ports", "sudo ss -tulnp"], [`Who uses port ${p}`, `sudo ss -tlnp 'sport = :${p}'`], ["Name of a program by its PID", "ps -fp 1234"]],
    mac: [["All open ports", "sudo lsof -nP -iTCP -sTCP:LISTEN"], [`Who uses port ${p}`, `sudo lsof -nP -iTCP:${p}`], ["Name of a program by its PID", "ps -p 1234"]],
  }[system];
}

if (typeof module !== "undefined") module.exports = { readPorts, reach, commands, STATES };

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("ports");
  if (!box) return;
  const $ = (name) => box.querySelector(`[data-${name}]`);
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls ?? "" });
  const MAX = 60;

  const table = (head, rows) => {
    const wrap = el("div", "", "post-table"), t = el("table", ""), h = el("tr", "");
    h.append(...head.map((x) => el("th", x)));
    const thead = el("thead", ""), body = el("tbody", "");
    thead.append(h);
    body.append(...rows.slice(0, MAX).map((r) => { const tr = el("tr", ""); tr.append(...r.map((x) => el("td", x))); return tr; }));
    t.append(thead, body);
    wrap.append(t);
    return wrap;
  };
  const who = (r) => (r.program ? r.program + (r.pid ? ` (${r.pid})` : "") : r.pid ? `PID ${r.pid}` : "Not shown");
  const merged = (rows, key) => { const seen = new Set(); return rows.filter((r) => { const k = key(r); return seen.has(k) ? false : seen.add(k); }); };

  function draw() {
    const system = box.querySelector("[data-system]:checked").value;
    $("commands").replaceChildren(...commands(system, $("port").value.trim()).flatMap(([name, line]) => { const pre = el("pre", "", "post-code"); pre.append(el("code", line)); return [el("p", name, "ct-label"), pre]; }));
    const text = $("text").value;
    const out = $("out");
    if (!text.trim()) return out.replaceChildren();
    const rows = readPorts(text);
    if (!rows.length) return out.replaceChildren(el("p", "There is no connection in this text. Paste the lines that start with TCP, tcp, udp or LISTEN.", "uv-name uv-state ct-error"));
    const open = merged(rows.filter((r) => r.open).sort((a, b) => a.local.port - b.local.port), (r) => [r.proto, r.local.port, reach(r.local.host), who(r)].join());
    const live = rows.filter((r) => !r.open && r.peer);
    const parts = [];
    if (open.length) {
      parts.push(el("p", open.length === 1 ? "1 open port" : `${open.length} open ports`, "uv-name uv-state"));
      parts.push(table(["Port", "Who can reach it", "Program"], open.map((r) => [`${r.local.port} ${r.proto === "udp" ? "UDP" : ""}`.trim() + (USUAL[r.local.port] ? `, usually ${USUAL[r.local.port]}` : ""), reach(r.local.host), who(r)])));
    }
    if (live.length) {
      parts.push(el("p", live.length === 1 ? "1 connection" : `${live.length} connections`, "uv-name uv-state"));
      parts.push(table(["To", "State", "Program"], live.map((r) => [`${r.peer.host}, port ${r.peer.port}`, r.state ? STATES[r.state] : "UDP", who(r)])));
    }
    if (Math.max(open.length, live.length) > MAX) parts.push(el("p", `Each table shows the first ${MAX} lines.`));
    if (rows.every((r) => !r.pid)) parts.push(el("p", "The output has no program names. Use the first command above, it adds them."));
    out.replaceChildren(...parts);
  }
  box.addEventListener("input", draw);
  for (const b of box.querySelectorAll("[data-example]")) b.addEventListener("click", () => { $("text").value = b.dataset.example; draw(); });
  const agent = navigator.userAgent;
  const mine = /Windows/.test(agent) ? "windows" : /Mac OS X/.test(agent) ? "mac" : "linux";
  box.querySelector(`[data-system][value="${mine}"]`).checked = true;
  draw();
  box.hidden = false;
})();

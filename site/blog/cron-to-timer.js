/* Cron line in, systemd .timer and .service out. Nothing leaves the page. */
(() => {
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const DAY_NAMES = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  const MONTH_NAMES = Object.fromEntries(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].map((m, i) => [m, i + 1]));
  const FIELDS = [
    { label: "minute", min: 0, max: 59, names: {} },
    { label: "hour", min: 0, max: 23, names: {} },
    { label: "day of the month", min: 1, max: 31, names: {} },
    { label: "month", min: 1, max: 12, names: MONTH_NAMES },
    { label: "day of the week", min: 0, max: 7, names: DAY_NAMES },
  ];
  const MACROS = {
    "@hourly": "0 * * * *",
    "@daily": "0 0 * * *",
    "@midnight": "0 0 * * *",
    "@weekly": "0 0 * * 0",
    "@monthly": "0 0 1 * *",
    "@yearly": "0 0 1 1 *",
    "@annually": "0 0 1 1 *",
  };
  const two = (n) => String(n).padStart(2, "0");

  // "1-5,*/10" -> [{ from, to, step, star }]
  function parseField(text, field) {
    const number = (raw) => {
      const value = /^\d+$/.test(raw) ? Number(raw) : field.names[raw.toLowerCase()];
      if (value === undefined || value < field.min || value > field.max) {
        throw new Error(`"${raw}" is not a valid ${field.label}. Use ${field.min} to ${field.max}.`);
      }
      return value;
    };
    return text.split(",").map((part) => {
      const match = /^(\*|[a-z0-9]+)(?:-([a-z0-9]+))?(?:\/(\d+))?$/i.exec(part);
      if (!match || (match[1] === "*" && match[2])) throw new Error(`Can't read "${part}" as the ${field.label}.`);
      const step = match[3] === undefined ? 1 : Number(match[3]);
      if (step < 1) throw new Error("A step has to be 1 or more.");
      if (match[1] === "*") return { from: field.min, to: field.max, step, star: true };
      const from = number(match[1]);
      const to = match[2] ? number(match[2]) : from;
      if (match[3] !== undefined && !match[2]) throw new Error(`"${part}" needs a range in cron, such as ${from}-${field.max}/${step}.`);
      if (to < from) throw new Error(`The range "${part}" runs backwards.`);
      return { from, to, step, star: false };
    });
  }

  function clock(parts) {
    if (parts.some((p) => p.star && p.step === 1)) return "*";
    return parts.map(({ from, to, step, star }) => {
      if (star) return `${two(from)}/${step}`;
      if (from === to) return two(from);
      return `${two(from)}..${two(to)}${step > 1 ? `/${step}` : ""}`;
    }).join(",");
  }

  function weekdays(parts) {
    const on = new Set();
    for (const { from, to, step, star } of parts) {
      for (let d = from; d <= (star ? 6 : to); d += step) on.add((d + 6) % 7);
    }
    if (on.size === 7) return "";
    const out = [];
    for (let i = 0; i < 7; i++) {
      if (!on.has(i)) continue;
      let end = i;
      while (on.has(end + 1)) end++;
      if (end - i > 1) out.push(`${DAYS[i]}..${DAYS[end]}`);
      else for (let d = i; d <= end; d++) out.push(DAYS[d]);
      i = end;
    }
    return `${out.join(",")} `;
  }

  // The command runs without a shell in ExecStart=, so shell syntax goes through sh -c.
  function execStart(command) {
    const plain = command.replace(/\\%/g, "%");
    if (/^\/[\w@+=:,./ %-]*$/.test(plain)) return plain.replace(/%/g, "%%");
    const quoted = plain.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/%/g, "%%").replace(/\$/g, "$$$$");
    return `/bin/sh -c '${quoted}'`;
  }

  function convert(line) {
    let text = line.trim();
    if (!text || text.startsWith("#")) throw new Error("Paste a line from your crontab.");
    if (/^[A-Za-z_]\w*\s*=/.test(text)) throw new Error("That is a variable, not a job. Put it in the service as Environment=.");
    const notes = [];
    let schedule;
    let command;
    const macro = /^(@\w+)(?:\s+(.*))?$/.exec(text);
    if (macro) {
      const name = macro[1].toLowerCase();
      command = macro[2] || "";
      if (name === "@reboot") schedule = ["OnBootSec=1min"];
      else if (MACROS[name]) text = MACROS[name];
      else throw new Error(`Cron has no ${macro[1]}.`);
    }
    if (!schedule) {
      const words = /^(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)(?:\s+(.*))?$/.exec(text);
      if (!words) throw new Error("A cron line has five time fields, then the command.");
      if (!macro) command = words[6] || "";
      const [minute, hour, dom, month, dow] = FIELDS.map((field, i) => parseField(words[i + 1], field));
      const time = `${clock(hour)}:${clock(minute)}:00`;
      const date = (day) => `*-${clock(month)}-${day}`;
      const week = weekdays(dow);
      // Cron runs on either match when both day fields are set and neither starts with a star.
      const either = !words[3].startsWith("*") && !words[5].startsWith("*");
      schedule = either && week
        ? [`OnCalendar=${date(clock(dom))} ${time}`, `OnCalendar=${week}${date("*")} ${time}`]
        : [`OnCalendar=${either ? "" : week}${date(either ? "*" : clock(dom))} ${time}`];
      if (either && week) notes.push("Cron runs this when either the date or the weekday matches, so the timer needs two OnCalendar lines.");
    }
    if (/(^|[^\\])%/.test(command)) notes.push("Cron turns a bare % into a new line and sends what follows to the command as input. A timer doesn't, so check this command.");
    if (command && !/^\S*\//.test(command)) notes.push("Write the full path of the program. A service does not read your shell profile.");
    if (/>/.test(command)) notes.push("You can drop the log redirect: a service writes its output to the journal.");
    return { schedule, exec: execStart(command || "/usr/local/bin/job.sh"), notes, calendar: schedule[0].startsWith("OnCalendar") };
  }

  function files(result, name) {
    return {
      timer: `[Unit]\nDescription=Run ${name} on a schedule\n\n[Timer]\n${result.schedule.join("\n")}\n${result.calendar ? "Persistent=true\n" : ""}\n[Install]\nWantedBy=timers.target\n`,
      service: `[Unit]\nDescription=${name}\n\n[Service]\nType=oneshot\nExecStart=${result.exec}\n`,
    };
  }

  if (typeof module !== "undefined") module.exports = { convert, files };
  const root = typeof document !== "undefined" && document.getElementById("cron-timer");
  if (!root) return;

  const input = root.querySelector("#ct-line");
  const unit = root.querySelector("#ct-name");
  const error = root.querySelector("[data-error]");
  const output = root.querySelector("[data-output]");
  const notes = root.querySelector("[data-notes]");

  function render() {
    const name = unit.value.trim().replace(/\.(timer|service)$/, "").replace(/[^\w@.-]+/g, "-") || "job";
    let result;
    try {
      result = convert(input.value);
    } catch (problem) {
      error.textContent = problem.message;
      error.hidden = false;
      output.hidden = true;
      return;
    }
    error.hidden = true;
    output.hidden = false;
    const made = files(result, name);
    for (const kind of ["timer", "service"]) {
      root.querySelector(`[data-path=${kind}]`).textContent = `${name}.${kind}`;
      root.querySelector(`[data-file=${kind}]`).textContent = made[kind];
    }
    root.querySelector("[data-enable]").textContent = `sudo systemctl daemon-reload\nsudo systemctl enable --now ${name}.timer`;
    notes.replaceChildren(...result.notes.map((note) => Object.assign(document.createElement("li"), { textContent: note })));
    notes.hidden = result.notes.length === 0;
  }

  input.addEventListener("input", render);
  unit.addEventListener("input", render);
  for (const button of root.querySelectorAll("[data-example]")) {
    button.addEventListener("click", () => { input.value = button.dataset.example; render(); });
  }
  for (const button of root.querySelectorAll("[data-copy]")) {
    button.addEventListener("click", async () => {
      const text = root.querySelector(`[data-file=${button.dataset.copy}]`).textContent;
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = "Copied";
      } catch {
        button.textContent = "Press Ctrl+C";
        getSelection().selectAllChildren(root.querySelector(`[data-file=${button.dataset.copy}]`));
      }
      setTimeout(() => { button.textContent = "Copy"; }, 1600);
    });
  }
  root.hidden = false;
  render();
})();

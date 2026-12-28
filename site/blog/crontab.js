/* Reads crontab lines: when they run, and what will keep them from working. Nothing leaves the page. */
const NAMES = {
  month: Object.fromEntries("jan feb mar apr may jun jul aug sep oct nov dec".split(" ").map((m, i) => [m, i + 1])),
  weekday: Object.fromEntries("sun mon tue wed thu fri sat".split(" ").map((d, i) => [d, i])),
};
const FIELDS = [
  { name: "minute", min: 0, max: 59 },
  { name: "hour", min: 0, max: 23 },
  { name: "day of the month", min: 1, max: 31 },
  { name: "month", min: 1, max: 12, words: NAMES.month },
  { name: "weekday", min: 0, max: 7, words: NAMES.weekday },
];
const MACROS = { "@hourly": "0 * * * *", "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@weekly": "0 0 * * 0", "@monthly": "0 0 1 * *", "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *" };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const two = (n) => String(n).padStart(2, "0");
const list = (words) => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0]);

function parseField(text, field) {
  const number = (raw) => {
    const value = /^\d+$/.test(raw) ? Number(raw) : field.words?.[raw.toLowerCase()];
    if (value === undefined || value < field.min || value > field.max) throw new Error(`"${raw}" is not a valid ${field.name}. Use ${field.min} to ${field.max}.`);
    return value;
  };
  const on = new Set();
  for (const part of text.split(",")) {
    const m = /^(\*|[a-z0-9]+)(?:-([a-z0-9]+))?(?:\/(\d+))?$/i.exec(part);
    if (!m || (m[1] === "*" && m[2])) throw new Error(`Cron can't read "${part}" as the ${field.name}.`);
    const step = m[3] === undefined ? 1 : Number(m[3]);
    if (step < 1) throw new Error("A step has to be 1 or more.");
    const from = m[1] === "*" ? field.min : number(m[1]);
    const to = m[1] === "*" ? field.max : m[2] ? number(m[2]) : from;
    if (m[3] !== undefined && m[1] !== "*" && !m[2]) throw new Error(`"${part}" needs a range, such as ${from}-${field.max}/${step}.`);
    if (to < from) throw new Error(`The range "${part}" runs backwards.`);
    for (let n = from; n <= to; n += step) on.add(field.name === "weekday" ? n % 7 : n);
  }
  return [...on].sort((a, b) => a - b);
}

/* Cron takes either day field when both are set. A field that starts with a star counts as not set. */
function dayMatches(job, date) {
  const dom = job.days.includes(date.getDate());
  const dow = job.weekdays.includes(date.getDay());
  return job.months.includes(date.getMonth() + 1) && (job.either ? dom || dow : dom && dow);
}

function nextRuns(job, start, count) {
  const out = [];
  const day = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  /* A 29 February on a chosen weekday can be decades away. */
  for (let i = 0; i < 366 * 41 && out.length < count; i++, day.setDate(day.getDate() + 1)) {
    if (!dayMatches(job, day)) continue;
    for (const h of job.hours) for (const m of job.minutes) {
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
      if (at > start && at.getHours() === h && out.length < count) out.push(at);
    }
  }
  return out;
}

function inWords(job) {
  const { minutes: m, hours: h } = job;
  const every = (all, size) => { const s = all[1] - all[0]; return all.length > 1 && all[0] === 0 && size % s === 0 && all.length === size / s ? s : 0; };
  const run = (all) => all.at(-1) - all[0] === all.length - 1;
  const em = every(m, 60), eh = every(h, 24);
  const minuteWords = em === 1 ? "every minute" : em ? `every ${em} minutes` : "";
  let time;
  if (m.length * h.length <= 6) time = `at ${list(h.flatMap((x) => m.map((y) => `${two(x)}:${two(y)}`)))}`;
  else {
    const hours = eh === 1 ? "" : eh ? ` in every ${eh === 2 ? "second" : eh === 3 ? "third" : `${eh}th`} hour` : run(h) ? ` from ${two(h[0])}:00 to ${two(h.at(-1))}:59` : ` in the hours ${list(h.map(two))}`;
    if (minuteWords) time = minuteWords + hours;
    else if (m.length === 1 && eh) time = `${eh === 1 ? "every hour" : `every ${eh} hours`} at minute ${two(m[0])}`;
    else time = `at minute ${m.length > 8 ? `${m.slice(0, 3).map(two).join(", ")} and so on` : list(m.map(two))} of ${eh === 1 ? "every hour" : `the hours ${h.length > 2 && run(h) ? `${two(h[0])} to ${two(h.at(-1))}` : list(h.map(two))}`}`;
  }
  const w = job.weekdays;
  const weekdays = w.length === 7 ? "" : w.length > 2 && run(w) ? `${DAYS[w[0]]} to ${DAYS[w.at(-1)]}` : list(w.map((d) => DAYS[d]));
  const days = job.days.length === 31 ? "" : `on day${job.days.length > 1 ? "s" : ""} ${job.days.length > 2 && run(job.days) ? `${job.days[0]} to ${job.days.at(-1)}` : job.days.length > 8 ? `${job.days.slice(0, 3).join(", ")} and so on` : list(job.days.map(String))} of the month`;
  const when = [days, weekdays && (/ to /.test(weekdays) && !days ? weekdays : `on ${weekdays}`)].filter(Boolean).join(job.either ? " and also " : ", if it falls ");
  const months = job.months.length === 12 ? "" : `in ${list(job.months.map((x) => MONTHS[x - 1]))}`;
  const text = [time, when || (m.length * h.length <= 6 ? "every day" : ""), months].filter(Boolean).join(", ");
  return text[0].toUpperCase() + text.slice(1);
}

const gap = (text, size, unit) => {
  const step = Number(/^\*\/(\d+)$/.exec(text)?.[1]);
  if (!step || step < 2 || size % step === 0) return null;
  if (step >= size) return { tone: "bad", title: `*/${step} means once ${unit === "minute" ? "an hour" : "a day"}, not every ${step} ${unit}s`, text: `The ${unit} field ends at ${size - 1}, so only 0 is left.` };
  const last = Math.floor((size - 1) / step) * step;
  return { tone: "warn", title: `The runs are not always ${step} ${unit}s apart`, text: `Cron starts again at 0. After ${last} the next run comes ${size - last} ${unit}${size - last === 1 ? "" : "s"} later.` };
};

function checkCommand(command) {
  const out = [];
  const add = (tone, title, text) => out.push({ tone, title, text });
  if (!command) return add("bad", "There is no command", "Write it after the five time fields."), out;
  if (/(^|[^\\])%/.test(command)) add("bad", "The % breaks this command", "Cron turns it into a new line and cuts the command there. Write \\% instead.");
  if (/2>&1\s*>>?\s*\S/.test(command)) add("bad", "Errors don't reach the log", "2>&1 has to come after the file: >> file 2>&1.");
  if (/&>/.test(command)) add("bad", "&> is only known to bash", "Cron uses sh. In dash, Ubuntu's sh, this starts the job in the background and leaves the log empty. Write >> file 2>&1.");
  if (/(^|[;&|]\s*)source\s|\[\[/.test(command)) add("bad", "This command needs bash", "Cron uses sh. Put SHELL=/bin/bash on a line above the job.");
  const word = command.replace(/^(\w+=\S*\s+)*/, "").replace(/^(sudo|nice|time)\s+/, "").split(/\s/)[0];
  if (/^\.{1,2}\//.test(word) || /^[\w.-]+\.(sh|py|js|php|rb|pl)$/.test(word)) add("bad", "The path is not complete", "Cron starts in your home folder, not next to your script. Write the full path, such as /home/anna/backup.sh.");
  else if (/^(node|npm|npx|pnpm|yarn|bun|deno|composer|artisan|go|cargo|conda|poetry|uv|pm2|aws|gcloud|kubectl|terraform|brew|claude)$/.test(word)) add("warn", `Cron may not find ${word}`, `It searches fewer folders than your terminal. Run "command -v ${word}" and write the full path that it prints.`);
  if (/^(\S*\/)?(python3?|node|php|bash|sh|ruby|perl)$/.test(word)) {
    const script = command.slice(command.indexOf(word) + word.length).trim().split(/\s+/).find((x) => !x.startsWith("-"));
    if (script && !/^[/~$"']/.test(script) && /\.\w+$/.test(script)) add("bad", "The path of the script is not complete", `Cron starts in your home folder. Write the full path of ${script}.`);
  }
  if (!/>|\|\s*(tee|logger|mail)\b/.test(command)) add("tip", "The output goes nowhere you will look", 'Cron mails it, and many computers have no mail set up. Add >> "$HOME/job.log" 2>&1 to keep it.');
  return out;
}

function readLine(line, start = new Date(), count = 5) {
  let text = line.trim();
  if (!text || text.startsWith("#")) return null;
  const variable = /^([A-Za-z_]\w*)\s*=\s*(.*)$/.exec(text);
  if (variable) {
    const notes = /\$/.test(variable[2]) && variable[1] === "PATH" ? [{ tone: "bad", title: "Cron doesn't fill in $ here", text: "Write every folder out, such as PATH=/usr/local/bin:/usr/bin:/bin." }] : [];
    return { line: text, variable: true, words: `Sets ${variable[1]} for the jobs below it`, runs: [], notes };
  }
  const notes = [];
  const macro = /^(@\w+)(?:\s+(.*))?$/.exec(text);
  if (macro) {
    const name = macro[1].toLowerCase();
    if (name === "@reboot") return { line: text, words: "Once each time the computer starts", runs: [], notes: checkCommand(macro[2] ?? "") };
    if (!MACROS[name]) return { line: text, error: `Cron has no ${macro[1]}.` };
    text = `${MACROS[name]} ${macro[2] ?? ""}`;
  }
  const t = text.trim().split(/\s+/);
  if (t.length < 5) return { line: line.trim(), error: `A cron line has five time fields, this one has ${t.length}.` };
  if (t.length >= 6 && t.slice(0, 6).every((x) => /^[\d*?][\d*/,?-]*$/.test(x))) return { line: line.trim(), error: "This has six time fields. Cron has no field for seconds: take the first one out." };
  if (t.slice(0, 5).includes("?")) return { line: line.trim(), error: "The ? comes from Quartz, a scheduler for Java. Write * in cron." };
  let job;
  try {
    const [minutes, hours, days, months, weekdays] = FIELDS.map((f, i) => parseField(t[i], f));
    job = { minutes, hours, days, months, weekdays, either: !t[2].startsWith("*") && !t[4].startsWith("*") };
  } catch (e) {
    return { line: line.trim(), error: e.message };
  }
  let command = text.trim().replace(/^(\S+\s+){4}\S+\s*/, "");
  if (/^(root|www-data|nobody|ubuntu|postgres|mysql|nginx|apache)\s+\S/.test(command)) {
    notes.push({ tone: "warn", title: `Is "${command.split(/\s/)[0]}" the user?`, text: "Only /etc/crontab and the files in /etc/cron.d have a user in the sixth place. In crontab -e, take it out." });
    command = command.replace(/^\S+\s+/, "");
  }
  const block = job.hours.length > 1 && job.hours.at(-1) - job.hours[0] === job.hours.length - 1;
  if (t[0] === "*" && t[1] !== "*" && !block) notes.push({ tone: "warn", title: "This runs 60 times in the hour", text: `The star stands for every minute. For one run at the start of the hour, write 0 ${t.slice(1, 5).join(" ")}.` });
  if (job.either) notes.push({ tone: "warn", title: "Either day is enough", text: "With a date and a weekday, cron runs when one of them fits. It doesn't wait for both." });
  notes.push(...[gap(t[0], 60, "minute"), gap(t[1], 24, "hour")].filter(Boolean));
  const runs = nextRuns(job, start, count);
  if (!runs.length) notes.unshift({ tone: "bad", title: "This never runs", text: "No month in the list has that day." });
  else if (!job.either && job.months.some((m) => job.days[0] > [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1])) notes.push({ tone: "warn", title: "Some months are left out", text: "Cron skips a month that doesn't have the day. February has a 29th only in leap years." });
  return { line: line.trim(), words: inWords(job), runs, notes: [...notes, ...checkCommand(command)] };
}

if (typeof module !== "undefined") module.exports = { readLine, nextRuns, parseField };

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("crontab");
  if (!box) return;
  const input = box.querySelector("textarea"), out = box.querySelector("[data-out]");
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls ?? "" });
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const TONES = { bad: "Fix", warn: "Check", tip: "Tip" };
  const RANK = { bad: 0, warn: 1, tip: 2 };

  function draw() {
    const lines = input.value.split("\n").filter((l) => l.trim() && !l.trim().startsWith("#"));
    const several = lines.length > 1;
    out.replaceChildren(...lines.slice(0, 20).flatMap((line) => {
      const r = readLine(line, new Date(), several ? 2 : 5);
      const part = el("div", "", "cr-job");
      if (several) part.append(el("p", r.line, "cr-line"));
      if (r.error) return part.append(el("p", r.error, "uv-name uv-state ct-error")), [part];
      part.append(el("p", r.words, "uv-name uv-state"));
      if (r.runs.length) {
        part.append(el("p", several ? "Next" : "Next runs, in your time zone", "ct-label"));
        const runs = el("ul", "", "cr-runs");
        runs.append(...r.runs.map((d) => el("li", day.format(d))));
        part.append(runs);
      }
      if (r.notes.length) {
        const notes = el("ul", "", "cr-notes");
        notes.append(...[...r.notes].sort((a, b) => RANK[a.tone] - RANK[b.tone]).map((n) => { const li = el("li", "", n.tone); li.append(el("strong", TONES[n.tone]), el("span", `${n.title}. ${n.text}`)); return li; }));
        part.append(notes);
      }
      return [part];
    }));
    if (lines.length > 20) out.append(el("p", "Only the first 20 lines are shown."));
  }
  input.addEventListener("input", draw);
  for (const b of box.querySelectorAll("[data-example]")) b.addEventListener("click", () => { input.value = b.dataset.example; draw(); });
  box.hidden = false;
  draw();
})();

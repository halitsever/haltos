/* A small Vim: enough of insert, delete, undo and redo to practise on. Checked against Vim 9.1. */
class MiniVim {
  constructor(text) { this.states = [{ text, parent: null, child: null }]; this.at = 0; this.lines = text.split("\n"); this.row = 0; this.col = 0; this.mode = "normal"; this.want = 0; this.count = ""; this.pending = ""; this.note = ""; }
  get text() { return this.lines.join("\n"); }
  /** Keep a change as a new state. A redo from here on follows the newest branch. */
  save() {
    if (this.text === this.states[this.at].text) return;
    this.states.push({ text: this.text, parent: this.at, child: null, cursor: this.before });
    this.states[this.at].child = this.states.length - 1;
    this.at = this.states.length - 1;
  }
  /** Like Vim, undo and redo both put the cursor where it was before the change. */
  go(state, change) { this.at = state; this.lines = this.states[state].text.split("\n"); [this.row, this.col] = this.states[change].cursor; this.clamp(); }
  /** Going to a state by number makes its branch the one Ctrl+R follows. */
  jump(state) { for (let s = state; this.states[s].parent !== null; s = this.states[s].parent) this.states[this.states[s].parent].child = s;
    const above = new Set();
    for (let s = state; s !== null; s = this.states[s].parent) above.add(s);
    let change = state;
    if (!above.has(this.at)) { let s = this.at; while (!above.has(this.states[s].parent)) s = this.states[s].parent; if (this.states[s].parent === state) change = s; }
    if (change || state !== this.at) this.go(state, change || 1);
  }
  clamp() { this.row = Math.max(0, Math.min(this.row, this.lines.length - 1)); const end = this.lines[this.row].length - (this.mode === "normal" ? 1 : 0); this.col = Math.max(0, Math.min(this.col, end)); }
  undo(n) { let done = 0; for (; n-- > 0 && this.states[this.at].parent !== null; done++) this.go(this.states[this.at].parent, this.at); this.note = done ? `Undid ${done} change${done > 1 ? "s" : ""}` : "Already at oldest change"; }
  redo(n) { let done = 0; for (; n-- > 0 && this.states[this.at].child !== null; done++) this.go(this.states[this.at].child, this.states[this.at].child); this.note = done ? `Redid ${done} change${done > 1 ? "s" : ""}` : "Already at newest change"; }
  walk(n) { const to = Math.max(0, Math.min(this.at + n, this.states.length - 1)); if (to === this.at) { this.note = n < 0 ? "Already at oldest change" : "Already at newest change"; return; } this.jump(to); this.note = `Text state ${to} of ${this.states.length - 1}`; }
  /** Up and down remember the column, every other key sets it. */
  key(k) {
    const vertical = /^([jk]|Arrow(Up|Down))$/.test(k) && !(this.mode === "insert" && k.length === 1);
    const used = this.mode === "insert" ? this.insertKey(k) : this.normalKey(k);
    if (!vertical && !/^\d$/.test(k)) this.want = this.col;
    return used;
  }
  insertKey(k) {
    const line = this.lines[this.row];
    if (k === "Escape") { this.save(); this.mode = "normal"; this.col--; this.clamp(); }
    else if (k === "Enter") { this.lines.splice(this.row, 1, line.slice(0, this.col), line.slice(this.col)); this.row++; this.col = 0; }
    else if (k === "Backspace") {
      if (this.col) { this.lines[this.row] = line.slice(0, this.col - 1) + line.slice(this.col); this.col--; }
      else if (this.row) { this.col = this.lines[this.row - 1].length; this.lines.splice(this.row - 1, 2, this.lines[this.row - 1] + line); this.row--; }
    }
    else if (k.startsWith("Arrow")) { this.save(); this.move(k, 1); this.before = [this.row, this.col]; }
    else if ([...k].length === 1) { this.lines[this.row] = line.slice(0, this.col) + k + line.slice(this.col); this.col += k.length; }
    else return false;
    return true;
  }
  move(k, n) { if (k === "h" || k === "ArrowLeft") this.col -= n; else if (k === "l" || k === "ArrowRight") this.col += n; else { this.row += k === "k" || k === "ArrowUp" ? -n : n; this.col = this.want; this.clamp(); return; } this.clamp(); this.want = this.col; }
  normalKey(k) {
    this.before = [this.row, this.col];
    if (/^\d$/.test(k) && (k !== "0" || this.count)) { this.count = (this.count + k).slice(0, 3); this.note = this.pending + this.count; return true; }
    const n = Number(this.count) || 1, line = this.lines[this.row], seq = this.pending + k;
    if (!this.pending && (k === "g" || k === "d")) { this.pending = k; this.note = this.count + k; return true; }
    this.pending = ""; this.count = ""; this.note = "";
    if (seq === "u") this.undo(n);
    else if (seq === "Ctrl+r") this.redo(n);
    else if (seq === "g-") this.walk(-n);
    else if (seq === "g+") this.walk(n);
    else if (seq === "dd") { this.before = [this.row, 0]; this.lines.splice(this.row, n); if (!this.lines.length) this.lines = [""]; this.clamp(); this.col = 0; this.save(); }
    else if (seq === "x") { this.lines[this.row] = line.slice(0, this.col) + line.slice(this.col + n); this.clamp(); this.save(); }
    else if (seq === "0") this.col = 0;
    else if (seq === "$") { this.col = line.length; this.clamp(); }
    else if (/^([hjkl]|Arrow(Left|Right|Up|Down))$/.test(seq)) this.move(seq, n);
    else if (/^[iaAoI]$/.test(seq)) {
      this.mode = "insert";
      if (k === "a") this.col = Math.min(this.col + 1, line.length);
      if (k === "A") this.col = line.length;
      if (k === "I") this.col = 0;
      this.before = [this.row, this.col];
      if (k === "o") { this.lines.splice(this.row + 1, 0, ""); this.row++; this.col = 0; }
    }
    else if (k !== "Escape") { this.note = `${seq} isn't part of this small Vim`; return [...k].length === 1; }
    return true;
  }
}

if (typeof module !== "undefined") module.exports = MiniVim;

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("vim-undo");
  if (!box) return;
  const $ = (name) => box.querySelector(`[data-${name}]`);
  const START = "one two three\nfour five six\nseven eight nine";
  let vim;
  const LABEL = { Escape: "Esc" };

  function draw() {
    const screen = $("screen");
    screen.textContent = "";
    vim.lines.forEach((line, row) => {
      const div = document.createElement("div");
      if (row !== vim.row) div.textContent = line || " ";
      else {
        const cur = document.createElement("span");
        cur.className = vim.mode === "insert" ? "vu-cur ins" : "vu-cur";
        cur.textContent = line[vim.col] || " ";
        div.append(line.slice(0, vim.col), cur, line.slice(vim.col + 1));
      }
      screen.append(div);
    });
    $("mode").textContent = vim.mode === "insert" ? "-- INSERT --" : vim.note || "Normal mode";
    const list = $("states");
    list.textContent = "";
    vim.states.forEach((s, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = i === 0 ? "0 start" : s.parent === i - 1 ? String(i) : `${i} from ${s.parent}`;
      if (i === vim.at) b.setAttribute("aria-current", "true");
      b.addEventListener("click", () => { if (vim.mode === "insert") vim.key("Escape"); vim.jump(i); vim.note = `:undo ${i}`; draw(); });
      list.append(b);
    });
  }
  function press(k) { const used = vim.key(k); if (used) $("last").textContent = LABEL[k] || k; draw(); return used; }
  function reset() { vim = new MiniVim(START); $("last").textContent = ""; draw(); }

  $("screen").addEventListener("keydown", (e) => {
    if (e.key === "Tab" || e.metaKey || e.altKey || e.isComposing) return;
    if (e.ctrlKey) { if (e.key.toLowerCase() === "r" && vim.mode === "normal") { e.preventDefault(); press("Ctrl+r"); } return; }
    if (press(e.key)) e.preventDefault();
  });
  box.querySelectorAll("[data-keys]").forEach((b) => b.addEventListener("click", () => {
    if (vim.mode === "insert") vim.key("Escape");
    b.dataset.keys.split(" ").forEach((k) => press(k === "SPACE" ? " " : k));
    $("last").textContent = b.dataset.show || b.dataset.keys.replace(/ /g, "");
  }));
  $("reset").addEventListener("click", reset);
  reset();
  box.hidden = false;
})();

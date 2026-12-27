/* Says what a group command does to a user before it is run. Nothing leaves the page. */
function groupCommand(line, state) {
  const words = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m, last = -1;
  while ((m = re.exec(line))) {
    const w = m[1] ?? m[2] ?? m[3];
    if (last === m.index && words.length) words[words.length - 1] += w; else words.push(w);
    last = re.lastIndex;
  }
  while (words[0] === "sudo" || words[0] === "$" || words[0] === "#") words.shift();
  const tool = (words.shift() || "").replace(/^\/usr\/sbin\/|^\/usr\/bin\/|^\/sbin\//, "");
  const before = [...state.groups];
  const fail = (error) => ({ ok: false, error, before, after: before, lost: [], gained: [] });
  const done = (user, after, primary) => ({
    ok: true, user, before, after, primary: primary || state.primary,
    lost: before.filter((g) => !after.includes(g)), gained: after.filter((g) => !before.includes(g)),
  });
  const add = (list) => [...before, ...list.filter((g) => !before.includes(g))];

  if (tool === "adduser" || tool === "deluser" || tool === "addgroup" || tool === "delgroup") {
    if (words.some((w) => w.startsWith("-"))) return fail("This page reads only the short form: " + tool + " user group.");
    if (words.length !== 2) return fail(tool + " needs one user and one group: " + tool + " anna docker.");
    if (tool.startsWith("del") && !before.includes(words[1])) return fail(`${words[0]} is not in ${words[1]}, so ${tool} stops with an error.`);
    return done(words[0], tool.startsWith("add") ? add([words[1]]) : before.filter((g) => g !== words[1]));
  }
  if (tool === "gpasswd") {
    const i = words.findIndex((w) => w === "-a" || w === "-d");
    if (i < 0 || words.length !== 3 || i === 2) return fail("gpasswd takes the user first, then the group: gpasswd -a anna docker.");
    const user = words[i + 1], group = words.filter((_, n) => n !== i && n !== i + 1)[0];
    if (words[i] === "-d" && !before.includes(group)) return fail(`${user} is not in ${group}, so gpasswd stops with an error.`);
    return done(user, words[i] === "-a" ? add([group]) : before.filter((g) => g !== group));
  }
  if (tool !== "usermod") return fail(tool ? `This page doesn't know ${tool}. It reads usermod, gpasswd, adduser and deluser.` : "Type a command.");

  let append = false, remove = false, list = null, primary = null;
  const rest = [];
  const long = { "--append": "a", "--remove": "r", "--groups": "G", "--gid": "g" };
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    let flags;
    if (w.startsWith("--")) {
      const [name, value] = w.split(/=(.*)/s);
      if (!long[name]) return fail(`This page doesn't read ${name}.`);
      flags = long[name];
      if (value !== undefined) { if (flags === "G") list = value; else if (flags === "g") primary = value; else return fail(`${name} takes no value.`); continue; }
    } else if (w.startsWith("-") && w.length > 1) flags = w.slice(1);
    else { rest.push(w); continue; }
    for (let k = 0; k < flags.length; k++) {
      const f = flags[k];
      if (f === "a") append = true;
      else if (f === "r") remove = true;
      else if (f === "G" || f === "g") {
        const tail = flags.slice(k + 1);
        const value = tail || words[++i];
        if (value === undefined) return fail(`-${f} needs a group after it.`);
        if (f === "G") list = value; else primary = value;
        if (tail) {
          if (f === "G" && /^[ar]$/.test(tail)) return fail(`Write -${tail}G, not -G${tail}. usermod reads the ${tail} in -G${tail} as the name of a group.`);
          break;
        }
      } else return fail(`This page doesn't read -${f}.`);
    }
  }
  if (rest.length && list !== null && /,$/.test(list)) return fail("Take out the space after the comma. usermod wants dev,docker in one piece.");
  if (append && list === null) return fail("-a does nothing without -G. usermod prints its help and stops.");
  if (remove && list === null) return fail("-r does nothing without -G. usermod prints its help and stops.");
  if (append && remove) return fail("-a and -r can't be used together.");
  if (rest.length !== 1) return fail(rest.length ? "usermod takes one user at a time. Put the groups after -G, with commas and no spaces." : "The user name is missing at the end.");
  if (list !== null && /\s/.test(list)) return fail("Take out the space after the comma. usermod looks for a group whose name starts with a space.");
  const wanted = list === null ? null : [...new Set(list.split(",").filter(Boolean))];
  let after = before;
  if (wanted) after = append ? add(wanted) : remove ? before.filter((g) => !wanted.includes(g)) : wanted;
  if (!wanted && primary === null) return fail("There is no group in this command.");
  return done(rest[0], after, primary);
}

if (typeof module !== "undefined") module.exports = groupCommand;

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("linux-groups");
  if (!box) return;
  const $ = (name) => box.querySelector(`[data-${name}]`);
  const now = $("now"), command = $("command");
  const ROOT = {
    sudo: "can run anything as root", wheel: "can run anything as root on Fedora, Red Hat and Arch",
    docker: "can become root through Docker, without a password", lxd: "can become root through LXD", disk: "can read and write whole disks",
  };
  const and = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];

  function draw() {
    const groups = [...new Set(now.value.split(/[\s,]+/).filter(Boolean))];
    const r = groupCommand(command.value, { groups });
    const says = $("says"), notes = $("notes");
    says.classList.toggle("uv-old", !r.ok || r.lost.length > 0);
    notes.textContent = "";
    const note = (text, code) => {
      const li = document.createElement("li");
      li.append(text);
      if (code) { const c = document.createElement("code"); c.textContent = code; li.append(c); }
      notes.append(li);
    };
    if (!r.ok) says.textContent = r.error;
    else {
      const parts = [];
      if (r.gained.length) parts.push(`adds ${r.user} to ${and(r.gained)}`);
      if (r.lost.length) parts.push(`takes ${r.user} out of ${and(r.lost)}`);
      if (r.primary) parts.push(`makes ${r.primary} the main group of ${r.user}`);
      says.textContent = parts.length ? `This ${and(parts)}.` : `This changes nothing for ${r.user}.`;
      note(r.after.length ? `Groups afterwards: ${r.after.join(", ")}` : "No groups are left, apart from the main one.");
      const bare = /^\s*(sudo\s+)?usermod\s/.test(command.value) && r.lost.length && r.gained.length;
      if (bare) note("To keep the old groups, add -a: ", `sudo usermod -aG ${r.gained.join(",")} ${r.user}`);
      if (r.lost.includes("sudo") || r.lost.includes("wheel")) note(`${r.user} can't use sudo any more after this. Check that another account can.`);
      for (const g of r.gained) if (ROOT[g]) note(`A member of ${g} ${ROOT[g]}.`);
    }
  }
  now.addEventListener("input", draw);
  command.addEventListener("input", draw);
  for (const b of box.querySelectorAll("[data-example]")) b.addEventListener("click", () => { command.value = b.textContent; draw(); });
  draw();
  box.hidden = false;
})();

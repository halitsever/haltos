/* Sorts lines of /etc/passwd and /etc/group into people, services and warnings. Nothing leaves the page. */
function readUsers(text) {
  const users = [], groups = [];
  for (const raw of text.split(/\r?\n/)) {
    const f = raw.trim().split(":");
    if (f.length === 7 && /^\d+$/.test(f[2])) users.push({ name: f[0], uid: Number(f[2]), gid: Number(f[3]), info: f[4].replace(/,+$/, ""), home: f[5], shell: f[6] });
    else if (f.length === 4 && /^\d+$/.test(f[2])) groups.push({ name: f[0], gid: Number(f[2]), members: f[3].split(",").filter(Boolean) });
  }
  const noLogin = (u) => /\/(nologin|false|sync|shutdown|halt)$/.test(u.shell);
  const person = (u) => u.uid >= 1000 && u.uid < 60000;
  const admin = groups.filter((g) => /^(sudo|wheel|admin)$/.test(g.name));
  const isAdmin = (u) => u.uid === 0 || admin.some((g) => g.members.includes(u.name) || g.gid === u.gid);
  const warnings = [];
  for (const u of users) {
    if (u.uid === 0 && u.name !== "root") warnings.push(`${u.name} has user ID 0. It has the same power as root.`);
    if (u.uid > 0 && u.uid < 1000 && !noLogin(u)) warnings.push(`${u.name} is a system account (ID ${u.uid}) with a login shell, ${u.shell || "/bin/sh"}.`);
  }
  return { users, groups, people: users.filter(person).map((u) => ({ ...u, admin: isAdmin(u), login: !noLogin(u) })), services: users.filter((u) => !person(u)), adminKnown: admin.length > 0, warnings };
}

if (typeof module !== "undefined") module.exports = readUsers;

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("linux-users");
  if (!box) return;
  const $ = (name) => box.querySelector(`[data-${name}]`);
  const input = $("input");

  function draw() {
    const r = readUsers(input.value);
    const empty = !r.users.length;
    $("error").hidden = !empty;
    $("result").hidden = empty;
    if (empty) return;
    const n = r.people.length;
    $("name").textContent = n === 1 ? "1 person" : `${n} people`;
    $("services").textContent = `${r.services.length} of the ${r.users.length} accounts belong to the system: ${r.services.slice(0, 6).map((u) => u.name).join(", ")}${r.services.length > 6 ? " and others" : ""}.`;
    const list = $("people");
    list.textContent = "";
    for (const u of r.people) {
      const li = document.createElement("li");
      const b = document.createElement("strong");
      b.textContent = u.name;
      li.append(b, `, ID ${u.uid}, ${u.home}`, u.login ? "" : ", no login shell", u.admin ? ", can use sudo" : "");
      list.append(li);
    }
    $("sudo").hidden = r.adminKnown;
    const warn = $("warnings");
    warn.textContent = "";
    for (const w of r.warnings) { const li = document.createElement("li"); li.textContent = w; warn.append(li); }
    $("warnbox").hidden = !r.warnings.length;
  }
  input.addEventListener("input", draw);
  $("clear").addEventListener("click", () => { input.value = ""; draw(); input.focus(); });
  draw();
  box.hidden = false;
})();

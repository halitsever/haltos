/* Writes the commands that give a user sudo rights. Nothing leaves the page. */
const SYSTEMS = { ubuntu: "sudo", debian: "sudo", fedora: "wheel", arch: "wheel", mac: "admin" };

/** sudoers wants these characters in arguments with a backslash. */
const escapeArgs = (args) => args.replace(/[\\,:=]/g, "\\$&");

/** One command per line. Returns the part of the rule, or a sentence that says what is wrong. */
function commandList(text) {
  const list = text.split("\n").map((l) => l.trim().replace(/^sudo\s+/, "")).filter(Boolean);
  if (!list.length) return { error: "Write at least one command." };
  const bad = list.find((l) => !l.startsWith("/"));
  if (bad) return { error: `sudo needs the full path. Find it with: command -v ${bad.split(/\s/)[0].replace(/[^\w.+-]/g, "")}` };
  return { list: list.map((l) => { const [cmd, ...args] = l.split(/\s+/); return [cmd, ...args.map(escapeArgs)].join(" "); }) };
}

function sudoSteps({ user, system, access, right, commands = "" }) {
  user = user.trim();
  if (!/^[A-Za-z_][\w.-]*$/.test(user)) return { error: "This name doesn't work here. Write the login name, the one that whoami shows, without spaces." };
  const steps = [], notes = [], group = SYSTEMS[system];
  const s = access === "sudo" ? "sudo " : "";
  if (access === "root") steps.push(["Become root, with the dash", "su -"]);
  if (access === "wsl") steps.push(["In PowerShell on Windows", "wsl -u root"]);
  if (access === "none") notes.push(system === "mac" ? "Sign in with an administrator account first. This account can't give itself the right." : "Start the computer in recovery mode, or open your provider's console, to get a root shell. Then run these there.");
  if (system === "debian" && access !== "sudo") steps.push(["If sudo is missing", "apt install sudo"]);
  if (system === "arch" && access !== "sudo") steps.push(["If sudo is missing", "pacman -S sudo"]);

  if (right === "all") {
    if (system === "mac") steps.push(["Make the user an administrator", `${s}dseditgroup -o edit -a ${user} -t user admin`]);
    else steps.push([`Add the user to the group ${group}`, `${s}usermod -aG ${group} ${user}`]);
    if (system === "arch") {
      steps.push(["Open the rules", `${s}EDITOR=nano visudo`], ["Take the # away from this line", "%wheel ALL=(ALL:ALL) ALL"]);
    }
    notes.push(`${user} has to log out completely and log in again.`);
  } else {
    let what = "ALL";
    if (right === "some") {
      const c = commandList(commands);
      if (c.error) return c;
      what = c.list.join(", ");
      if (c.list.some((l) => /\/(vim?|nano|less|more|man|bash|sh|zsh|python3?|perl|find|awk|env|docker|tar)( |$)/.test(l))) notes.push("One of these programs can start other programs. That gives full root rights, not only this one command.");
      if (c.list.some((l) => !l.includes(" "))) notes.push("A command without options may be run with any options.");
    }
    /* Files with a dot in the name are skipped by sudo. */
    const file = `/etc/sudoers.d/${user.replace(/\./g, "_")}`;
    if (user.includes(".")) notes.push("The file name has no dot on purpose. sudo skips files with a dot in the name.");
    steps.push(["Open a file for the rule", `${s}visudo -f ${file}`], ["Put this line in and save", `${user} ALL=(ALL:ALL) NOPASSWD: ${what}`]);
    notes.push("This counts at once, without logging in again.");
  }
  steps.push(["Check it", `${s}sudo -l -U ${user}`.replace("sudo sudo", "sudo")]);
  return { steps, notes };
}

if (typeof module !== "undefined") module.exports = { sudoSteps, commandList };

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("sudoers");
  if (!box) return;
  const $ = (name) => box.querySelector(`[data-${name}]`);
  const out = $("out");
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls ?? "" });
  function draw() {
    const system = $("system").value;
    const wsl = $("access").querySelector("[value=wsl]");
    wsl.disabled = system === "mac";
    if (wsl.disabled && wsl.selected) $("access").value = "sudo";
    $("some").hidden = $("right").value !== "some";
    const r = sudoSteps({ user: $("user").value, system, access: $("access").value, right: $("right").value, commands: $("commands").value });
    if (r.error) return out.replaceChildren(el("p", r.error, "ct-error"));
    const parts = r.steps.flatMap(([label, code]) => {
      const pre = el("pre", "", "post-code");
      pre.append(el("code", code));
      return [el("p", label, "ct-label"), pre];
    });
    out.replaceChildren(...parts, ...r.notes.map((n) => el("p", n)));
  }
  box.addEventListener("input", draw);
  box.hidden = false;
  draw();
})();

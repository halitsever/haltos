/* Writes the install command for a .deb file and explains apt and dpkg errors. Nothing leaves the page. */
const PC = { amd64: "Intel and AMD computers", arm64: "64-bit ARM computers", i386: "32-bit Intel and AMD computers", armhf: "32-bit ARM computers" };

function debFile(input, pc) {
  let path = String(input).trim().replace(/^(['"])(.*)\1$/, "$2").replace(/^file:\/\//, "");
  if (!path) return { ok: false, says: "Type the name of the file you downloaded." };
  const file = path.split("/").pop();
  const other = [
    [/\.rpm$/i, "An .rpm file is for Fedora, Red Hat and openSUSE. Look for the .deb on the same download page."],
    [/\.appimage$/i, "An AppImage isn't installed. Make it executable with chmod +x and run it."],
    [/\.(snap)$/i, "A .snap file goes through snap, not apt."],
    [/\.(flatpak|flatpakref)$/i, "This file goes through flatpak, not apt."],
    [/\.(tar\.\w+|tgz|zip)$/i, "This is an archive, not a package. Unpack it and read the README inside."],
    [/\.(exe|msi|dmg|pkg)$/i, "This file is for Windows or macOS. Look for the .deb on the same download page."],
    [/\.deb\.(part|crdownload|download)$/i, "The download isn't finished yet."],
  ].find(([re]) => re.test(file));
  if (other) return { ok: false, says: other[1] };
  if (!/\.deb$/i.test(file)) return { ok: false, says: "The name has to end in .deb." };
  if (!path.includes("/")) path = "~/Downloads/" + path;
  /* ~ only works outside the quotes, so the quotes start after the first slash. */
  const bare = /^[\w@%+=:,.~\/-]+$/.test(path);
  const [, home, rest] = path.match(/^(~\/)?(.*)$/s);
  const quoted = bare ? path : (home || "") + "'" + rest.replace(/'/g, `'\\''`) + "'";
  const found = file.match(/[_.-](amd64|x86[_-]64|x64|arm64|aarch64|i386|i686|armhf|armv7l?|all)(?=[_.\s(-])/i);
  const arch = found && { x86_64: "amd64", "x86-64": "amd64", x64: "amd64", aarch64: "arm64", i686: "i386", armv7: "armhf", armv7l: "armhf" }[found[1].toLowerCase()] || found && found[1].toLowerCase();
  const std = file.match(/^([a-z0-9][a-z0-9.+-]+)_(\d[^_]*|current)_(amd64|arm64|i386|armhf|all)( ?\(\d+\))?\.deb$/);
  const wrong = arch && arch !== "all" && arch !== pc;
  return {
    ok: !wrong, arch, name: std ? std[1] : null, path: quoted, install: `sudo apt install ${quoted}`,
    says: wrong && arch === "i386" && pc === "amd64" ? "This is a 32-bit file. Take the amd64 file if there is one. If not, run sudo dpkg --add-architecture i386 and sudo apt update first." : wrong ? `This file is for ${PC[arch]}, not for yours. Download the ${pc} file.` : "Paste this into a terminal:",
  };
}

const PKG = "([a-z0-9][a-z0-9.+-]*)(?::\\w+)?";
const ERRORS = [
  { re: /dpkg was interrupted/, title: "An earlier install was cut off", why: "Finish it first, then install your file.", steps: () => ["sudo dpkg --configure -a"] },
  { re: /Could not get lock|frontend lock was locked/, title: "Another program is installing something", why: "Often it is the automatic update. Wait a few minutes and try again. Don't delete the lock file, dpkg itself warns that this can damage the system. To see which program it is:", steps: (m, t) => { const p = t.match(/(?:held by process|with pid) (\d+)/); return p ? [`ps -fp ${p[1]}`] : ["ps aux | grep -E '[a]pt|[d]pkg|[u]nattended'"]; } },
  { re: /requires superuser privilege|are you root\?/, title: "sudo is missing", why: "Installing needs root. Put sudo in front:", steps: (m, t, f) => [`sudo apt install ${f}`] },
  { re: /package architecture \((\w+)\) does not match system \((\w+)\)/, title: "The file is for another processor", why: (m) => `It is built for ${m[1]} and your system is ${m[2]}. Download the ${m[2]} file. If there is none, this program doesn't run here.`, steps: () => [] },
  { re: /unexpected end of file|Invalid archive member header|lzma error/, title: "The download is incomplete", why: "Part of the file is missing. Delete it and download it again.", steps: () => [] },
  { re: /not a Debian format archive|Invalid archive signature/, title: "This isn't a .deb file inside", why: "The name ends in .deb, but the content is something else, often a web page saved by curl or wget. Look at it, then download it again:", steps: (m, t, f) => [`file ${f}`] },
  { re: new RegExp(`trying to overwrite '([^']+)', which is also in package ${PKG}`), title: "Another package owns the same file", why: (m) => `${m[1]} already belongs to ${m[2]}, and dpkg doesn't let two packages own one file. If the new package replaces ${m[2]}, remove the old one and install again:`, steps: (m, t, f) => [`sudo apt remove ${m[2]}`, `sudo apt install ${f}`] },
  { re: new RegExp(`${PKG} : Depends: ${PKG}(?: \\([^)]*\\))? but it is not installed`), title: "An earlier package waits for something it needs", why: (m) => `${m[1]} needs ${m[2]}. Let apt fetch it. Read the list before you confirm: if ${m[1]} stands under REMOVED, apt couldn't find it.`, steps: () => ["sudo apt --fix-broken install"] },
  { re: new RegExp(`${PKG} : Depends: ${PKG}(?: \\([^)]*\\))? but it is not (installable|going to be installed)`), title: "Your system doesn't offer a package it needs", why: (m, t) => /fix-broken/.test(t) ? `${m[1]} is half installed and needs ${m[2]}, which your sources don't have. It blocks every other install until you remove it:` : `It needs ${m[2]}, and your sources don't have it. Update the lists and look again. If Candidate is (none) or nothing comes back, the file was made for another Ubuntu release.`, steps: (m, t) => /fix-broken/.test(t) ? [`sudo apt remove ${m[1]}`] : ["sudo apt update", `apt policy ${m[2]}`] },
  { re: new RegExp(`${PKG} : Depends: ${PKG} \\(([^)]*)\\) but (\\S+) is to be installed`), title: "The file is built for a newer system", why: (m) => `It needs ${m[2]} ${m[3]}, and yours is ${m[4]}. Look for a file for your release. Don't install a newer ${m[2]} by hand${m[2] === "libc6" ? ", the whole system runs on it" : ""}.`, steps: () => [] },
  { re: new RegExp(`dependency problems prevent configuration of ${PKG}|dependency problems - leaving unconfigured`), title: "dpkg doesn't fetch what a package needs", why: (m) => `The package is unpacked but not set up. apt can finish it. Read the list before you confirm: if ${m[1] || "your package"} stands under REMOVED, apt couldn't find what it needs.`, steps: () => ["sudo apt --fix-broken install"] },
  { re: /without --allow-downgrades|will be DOWNGRADED|DOWNGRADING/, title: "You already have a newer version", why: "If you want the older one:", steps: (m, t, f) => [`sudo apt install --allow-downgrades ${f}`] },
  { re: /(?:Unable to locate package|Couldn't find any package by \w+) '?(\S*\.deb)/, title: "apt took the file name for a package name", why: "Without a slash, apt searches its own sources. Put ./ in front, or write the whole path:", steps: (m) => [`sudo apt install ./${m[1].replace(/'$/, "")}`] },
  { re: /Unable to locate package (\S+)/, title: "Your sources don't have this package", why: "Update the lists and check the spelling. If the program comes as a .deb file, write the path to that file.", steps: (m) => ["sudo apt update", `apt search ${m[1]}`] },
  { re: /Unsupported file (\S+)|cannot access archive|No such file or directory/, title: "There is no file at that path", why: "Look at what you really downloaded:", steps: () => ["ls ~/Downloads/*.deb"] },
  { re: /already the newest version/, title: "It is installed already", why: "To install the same version once more:", steps: (m, t, f) => [`sudo apt install --reinstall ${f}`] },
  { re: /performed unsandboxed as root/, title: "This is a note, not an error", why: "The package is installed. apt reads files as the user _apt, that user can't open your home folder, so root did it.", steps: () => [] },
  { re: /Sub-process \/usr\/bin\/dpkg returned an error code/, title: "The reason stands further up", why: "This line only says that dpkg failed. Paste the lines above it, from dpkg: error on.", steps: () => [] },
];

function debError(text, file = "./FILE.deb") {
  const t = String(text).replace(/\r/g, "").replace(/[‘’]/g, "'");
  if (!t.trim()) return null;
  for (const e of ERRORS) {
    const m = t.match(e.re);
    if (m) return { title: e.title, why: typeof e.why === "function" ? e.why(m, t) : e.why, steps: e.steps(m, t, file) };
  }
  return { title: "This page doesn't know that message", why: "Paste the lines that start with E:, Error: or dpkg:.", steps: [] };
}

if (typeof module !== "undefined") module.exports = { debFile, debError };

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("deb-install");
  if (!box) return;
  const $ = (name) => box.querySelector(`[data-${name}]`);
  const file = $("file"), error = $("error");
  const code = (lines) => {
    const pre = document.createElement("pre"), c = document.createElement("code");
    pre.className = "post-code";
    c.textContent = lines.join("\n");
    pre.append(c);
    return pre;
  };
  function draw() {
    const pc = box.querySelector("[data-pc]:checked").value;
    const f = debFile(file.value, pc);
    $("says").textContent = f.says;
    $("says").classList.toggle("ct-error", !f.ok);
    $("command").replaceChildren(...(f.ok ? [code([f.install])] : []));
    const remove = $("remove");
    remove.hidden = !f.ok;
    remove.replaceChildren(...(f.name ? ["To remove it later: ", Object.assign(document.createElement("code"), { textContent: `sudo apt remove ${f.name}` })] : ["For the name you need to remove it later: ", Object.assign(document.createElement("code"), { textContent: `dpkg-deb -f ${f.path} Package` })]));
    const e = debError(error.value, f.path);
    $("result").hidden = !e;
    if (!e) return;
    $("title").textContent = e.title;
    $("why").textContent = e.why;
    $("steps").replaceChildren(...(e.steps.length ? [code(e.steps)] : []));
  }
  box.addEventListener("input", draw);
  for (const b of box.querySelectorAll("[data-example]")) b.addEventListener("click", () => { error.value = b.dataset.example; draw(); });
  draw();
  box.hidden = false;
})();

// Which programs each Ubuntu 26.04.1 image has. Data: the .manifest files next to the images.
const FLAVOURS = ["Ubuntu", "Kubuntu", "Xubuntu", "Lubuntu"];

const OTHER_NAMES = {
  chrome: "google-chrome", "google chrome": "google-chrome", libreoffice: "libreoffice-writer", office: "libreoffice-writer", python: "python3", java: "default-jre",
  "kde connect": "kdeconnect", spectacle: "kde-spectacle", discover: "plasma-discover", files: "nautilus", terminal: "ptyxis", plasma: "plasma-desktop", kde: "plasma-desktop", gnome: "gnome-shell", xfce: "xfce4-session", lxqt: "lxqt-session",
  "app center": "snap-store", kwin: "kwin-wayland", docker: "docker.io", node: "nodejs", mail: "thunderbird", x11: "xserver-xorg", xorg: "xserver-xorg", vscode: "code", "vs code": "code",
};

// Not in Ubuntu's archive, so apt install does not find them.
const ELSEWHERE = {
  "google-chrome": ["Google's own download, not in Ubuntu's archive.", "https://projects.halit.org/claude-code-vps/blog/install-chrome-ubuntu-server", "How to install it"],
  code: ["Microsoft's own download, not in Ubuntu's archive.", "install-vscode-ubuntu.html", "How to install it"],
};

function readPackages(json) {
  const map = new Map();
  for (const [mask, names] of Object.entries(json)) for (const name of names.split(" ")) map.set(name, Number(mask));
  return map;
}

function lookUp(map, text) {
  const typed = text.trim().toLowerCase().replace(/^(?:sudo\s+)?apt(?:-get)?\s+install\s+(?:-y\s+)?/, "");
  if (!typed) return null;
  const name = map.has(typed) || map.has(`snap:${typed}`) ? typed : OTHER_NAMES[typed] || typed.replace(/\s+/g, "-");
  const deb = map.get(name) || 0, snap = map.get(`snap:${name}`) || 0;
  const like = [...map.keys()].filter((n) => n !== name && n !== `snap:${name}` && n.replace("snap:", "").startsWith(name)).sort((a, b) => a.length - b.length).slice(0, 6);
  return { name, valid: /^[a-z0-9][a-z0-9+.-]*$/.test(name), snap, rows: FLAVOURS.map((f, i) => ({ flavour: f, has: Boolean((deb | snap) >> i & 1), snap: Boolean(snap >> i & 1) })), like };
}

if (typeof module !== "undefined") module.exports = { readPackages, lookUp, OTHER_NAMES };

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("flavours");
  if (!box) return;
  const input = box.querySelector("input"), out = box.querySelector("[data-out]");
  const el = (tag, text = "", name = "") => { const e = document.createElement(tag); e.textContent = text; if (name) e.className = name; return e; };
  let map = null, loading = null;
  const load = () => (loading ||= fetch("flavour-packages.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => { map = readPackages(j); }).catch((e) => { loading = null; throw e; }));
  const pick = (name) => { input.value = name.replace("snap:", ""); draw(); };
  async function draw() {
    if (!map) try { await load(); } catch { return out.replaceChildren(el("p", "The package list did not load. Check your connection and type again.", "ct-error")); }
    const r = lookUp(map, input.value);
    if (!r) return out.replaceChildren(el("p", "Type the name of a program or package."));
    const has = r.rows.filter((x) => x.has).length, list = el("ul", "", "fl-list");
    for (const row of r.rows) {
      const li = el("li", "", row.has ? "fl-yes" : "");
      li.append(el("span", row.flavour), el("strong", row.has ? (row.snap ? "Yes, as a snap" : "Yes") : "No"));
      list.append(li);
    }
    const parts = [el("p", `${r.name}: ${has === 4 ? "in all four images" : has ? `in ${has} of the 4 images` : "in none of the four images"}`, "ct-label"), list];
    const other = !has && Object.hasOwn(ELSEWHERE, r.name) && ELSEWHERE[r.name];
    if (other) {
      const p = el("p", `${other[0]} `), a = el("a", other[2]);
      a.href = other[1]; p.append(a); parts.push(p);
    } else if (has < 4 && r.valid) {
      const p = el("p", has ? "Add it to the others: " : "If Ubuntu has a package with this name, this installs it: ");
      p.append(el("code", r.snap && !r.rows.some((x) => x.has && !x.snap) ? `sudo snap install ${r.name}` : `sudo apt install ${r.name}`));
      parts.push(p);
    }
    if (r.like.length) {
      const row = el("div", "", "ct-examples"); row.setAttribute("aria-label", "Similar names");
      for (const n of r.like) { const b = el("button", n.replace("snap:", "")); b.type = "button"; b.addEventListener("click", () => pick(n)); row.append(b); }
      parts.push(el("p", "Names that start the same:"), row);
    }
    out.replaceChildren(...parts);
  }
  input.addEventListener("input", draw);
  box.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => pick(b.dataset.pick)));
  box.hidden = false; draw();
})();

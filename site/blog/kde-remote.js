// Which remote desktop server fits a Plasma version. X11 sessions ended with Plasma 6.8, and xrdp needs one.
const SYSTEMS = {
  u2404: { plasma: "5.27", x11: "sudo apt install kde-plasma-desktop kwin-x11 dbus-x11 xrdp" },
  u2604: { plasma: "6.6", x11: "sudo apt install kde-plasma-desktop plasma-session-x11 kwin-x11 dbus-x11 xrdp", krdp: "sudo apt install krdp" },
  u2610: { plasma: "6.7", x11: "sudo apt install kde-plasma-desktop plasma-session-x11 kwin-x11 dbus-x11 xrdp", krdp: "sudo apt install krdp" },
  fedora: { plasma: "6.8", krdp: "sudo dnf install krdp" },
  arch: { plasma: "6.8", krdp: "sudo pacman -S krdp" },
};
const SESSION = `cat > ~/.xsession <<'END'
export XDG_SESSION_TYPE=x11
export XDG_CURRENT_DESKTOP=KDE
export DESKTOP_SESSION=plasma
exec startplasma-x11
END`;

function choose(system, place) {
  const s = SYSTEMS[system];
  if (!s) return null;
  if (place === "desk" && s.krdp)
    return { title: "Use KRdp", why: `It belongs to Plasma ${s.plasma} and shows the desktop you are logged in to.`, steps: [["Install it", s.krdp]], after: "Then search for Remote Desktop in System Settings, add a user and switch it on." };
  if (s.x11)
    return {
      title: "Use xrdp",
      why: place === "desk" ? `Plasma ${s.plasma} has no KRdp yet. xrdp opens a second desktop, so sign out at the computer first.` : `Plasma ${s.plasma} still has the X11 session that xrdp needs, and nobody has to log in at the machine.`,
      steps: [["Install both", s.x11], ["Start Plasma for your user", SESSION], ["Restart xrdp", "sudo systemctl restart xrdp"]],
      after: "Do not open port 3389 to the internet. The SSH tunnel below is safer.",
    };
  return {
    title: "No good answer with Plasma alone",
    why: `Plasma ${s.plasma} has no X11 session, so xrdp cannot start it. KRdp only works once somebody is logged in.`,
    steps: [],
    after: "For a server, Ubuntu 26.04 with xrdp is the simple way. Or use xrdp with Xfce. If it has to be this system, install KRdp and let the login manager log in by itself, and remember that the machine is then unlocked after every start.",
  };
}

if (typeof module !== "undefined") module.exports = { choose, SYSTEMS };

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("kde-remote");
  if (!box) return;
  const out = box.querySelector("[data-out]");
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls ?? "" });
  function block([label, code]) {
    const pre = el("pre", "", "post-code"), row = el("div", "", "ct-examples"), button = el("button", "Copy");
    pre.append(el("code", code)); button.type = "button"; row.append(button);
    button.addEventListener("click", () => navigator.clipboard.writeText(code).then(() => { button.textContent = "Copied"; }, () => {}));
    return [el("p", label, "ct-label"), pre, row];
  }
  function draw() {
    const r = choose(box.querySelector("[data-system]").value, box.querySelector("[data-place]").value);
    const title = el("p", r.title, "ct-label");
    title.setAttribute("data-title", "");
    out.replaceChildren(title, el("p", r.why), ...r.steps.flatMap(block), el("p", r.after));
  }
  box.addEventListener("change", draw);
  box.hidden = false;
  draw();
})();

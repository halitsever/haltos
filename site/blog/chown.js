// Builds a chown command from a few answers. Used by chown.html.
"use strict";

/** Changing the owner of all of these breaks programs, sudo or the login. */
const SYSTEM = /^\/(?:|(?:bin|boot|dev|etc|home|lib|lib64|media|mnt|opt|proc|root|run|sbin|srv|sys|usr|var)(?:\/)?|usr\/(?:bin|lib|lib64|sbin|share|local)\/?|var\/(?:lib|log|cache|spool)\/?)$/;
const NAME = /^(?:[a-z_][a-z0-9_.-]*\$?|\d+)$/i;

function quotePath(path) {
  if (path.startsWith("-")) path = "./" + path;
  const home = /^~\/(.*)$/.exec(path);
  const plain = /^[\w@%+=:,./~-]+$/;
  if (plain.test(path)) return path;
  // Inside single quotes ~ would not work.
  return home ? `~/'${home[1].replace(/'/g, "'\\''")}'` : `'${path.replace(/'/g, "'\\''")}'`;
}

function buildChown(o) {
  const user = (o.user || "").trim(), group = (o.group || "").trim(), old = (o.old || "").trim();
  let path = (o.path || "").trim();
  if (!path) return { error: "Enter the file or folder." };
  if (/[*?]/.test(path)) return { error: "Leave out the *. It skips hidden files such as .env. Enter the folder instead." };
  const onlyGroup = o.what === "group";
  if (onlyGroup ? !NAME.test(group) : !NAME.test(user)) return { error: onlyGroup ? "Enter the name of the group." : "Enter the name of the new owner. id prints yours." };
  if (group && !NAME.test(group)) return { error: "This group name doesn't work. Letters, digits, dashes and underscores do." };
  if (o.what === "from" && !NAME.test(old)) return { error: "Enter the name of the old owner." };
  const all = o.what !== "file";
  if (all && SYSTEM.test(path.replace(/\/{2,}/g, "/"))) return { error: `Don't do this with ${path}. The system needs its own owners there, and sudo or the login can stop working. Choose the one folder you mean.` };
  // With the slash, chown goes into a folder that is a link. Without it, only the link changes.
  if (all && !path.endsWith("/")) path += "/";
  const p = quotePath(path);
  const who = onlyGroup ? `:${group}` : group ? `${user}:${group}` : o.what === "from" ? user : `${user}:`;
  const notes = [];
  if (!onlyGroup && !group && o.what !== "from") notes.push(`The colon after ${user} also sets the group, to the main group of ${user}.`);
  if (all) notes.push("The / at the end matters if the folder is a link. Without it, only the link gets the new owner.");
  if (o.what === "from") notes.push(`Files of everybody except ${old} stay as they are.`);
  return { command: `sudo chown ${all ? "-R " : ""}${o.what === "from" ? `--from=${old} ` : ""}${who} ${p}`, check: `ls -l${all ? "a" : ""} ${p}`, notes };
}

if (typeof module !== "undefined") module.exports = { buildChown, quotePath };

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("chown");
  if (!box) return;
  const get = (k) => box.querySelector(`[data-${k}]`), out = get("out");
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls ?? "" });
  function block(code) {
    const pre = el("pre", "", "post-code"), row = el("div", "", "ct-examples"), button = el("button", "Copy");
    pre.append(el("code", code)); button.type = "button"; row.append(button);
    button.addEventListener("click", () => navigator.clipboard.writeText(code).then(() => { button.textContent = "Copied"; }, () => {}));
    return [pre, row];
  }
  function draw() {
    const what = get("what").value;
    get("if-user").hidden = what === "group";
    get("if-old").hidden = what !== "from";
    const r = buildChown({ what, user: get("user").value, group: get("group").value, old: get("old").value, path: get("path").value });
    if (r.error) return out.replaceChildren(el("p", r.error, "ct-error"));
    const ul = el("ul"); ul.append(...r.notes.map((t) => el("li", t)));
    out.replaceChildren(...block(r.command), el("p", "Look at the result", "ct-label"), ...block(r.check), ...(r.notes.length ? [ul] : []));
  }
  box.addEventListener("input", draw);
  box.hidden = false;
  draw();
})();

// Suggests a swap size and builds the commands for a swap file. Used by swap-file.html.
"use strict";

/** The table in Red Hat's documentation, in GB. null means: hibernation isn't recommended. */
function swapSize(ram, hibernate) {
  if (ram <= 2) return ram * (hibernate ? 3 : 2);
  if (ram <= 8) return ram * (hibernate ? 2 : 1);
  if (ram <= 64) return hibernate ? Math.ceil(ram * 1.5) : 4;
  return hibernate ? null : 4;
}

function buildSwap(o) {
  const path = (o.path || "").trim(), gb = Number(o.size), btrfs = o.fs === "btrfs", notes = [];
  if (!/^\/[\w.-]+(\/[\w.-]+)*$/.test(path) || /\/\.{1,2}(\/|$)/.test(path)) return { error: "Enter the full path of the file, such as /swapfile. Letters, digits, dots, dashes and underscores work." };
  if (/^\/(dev|proc|sys|run|tmp)\//.test(path)) return { error: "A swap file can't be there. Use a normal folder of your disk, such as /swapfile." };
  if (o.action !== "remove" && !(Number.isInteger(gb) && gb >= 1 && gb <= 512)) return { error: "Enter the size as a whole number of gigabytes, from 1 to 512." };
  const parent = path.slice(0, path.lastIndexOf("/"));
  if (btrfs && !parent && o.action !== "remove") return { error: "On Btrfs, give the file a folder of its own, such as /swap/swapfile. A subvolume with an active swap file can't be snapshotted." };
  const make = btrfs
    ? [`sudo btrfs filesystem mkswapfile --size ${gb}g ${path}`, `sudo swapon ${path}`]
    : [`sudo dd if=/dev/zero of=${path} bs=1M count=${gb * 1024} conv=excl status=progress`, `sudo chmod 600 ${path}`, `sudo mkswap ${path}`, `sudo swapon ${path}`];
  const join = (lines) => lines.join(" &&\n");
  const off = [`sudo swapoff ${path}`, `sudo rm ${path}`];
  const line = `${path} none swap sw 0 0`;
  if (o.action === "remove") {
    notes.push("The second command takes the line out of /etc/fstab and keeps the old version as /etc/fstab.bak.", "If the line there starts with UUID=, delete it by hand.");
    return { steps: [["Switch it off and delete it", join(off)], ["Remove it from the start", `sudo sed -i.bak '\\#^${path.replace(/\./g, "\\.")}[[:space:]]#d' /etc/fstab`]], notes };
  }
  if (o.action === "resize") {
    notes.push("Everything in swap has to fit into your memory for a moment. Close large programs first.", "The line in /etc/fstab can stay, as long as it has the path and not a UUID.");
    return { steps: [["Delete the old file and make a new one", join([...off, ...make])]], notes };
  }
  if (btrfs) notes.push("If the subvolume exists already, leave out the first line.");
  else notes.push("conv=excl makes dd stop if the file exists already, so nothing is overwritten.");
  return { steps: [["Make it and switch it on", join(btrfs ? [`sudo btrfs subvolume create ${parent}`, ...make] : make)], ["Keep it after a restart", `echo '${line}' | sudo tee -a /etc/fstab`]], notes };
}

if (typeof module !== "undefined") module.exports = { swapSize, buildSwap };

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("swap");
  if (!box) return;
  const get = (k) => box.querySelector(`[data-${k}]`), out = get("out");
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls ?? "" });
  function block(code) {
    const pre = el("pre", "", "post-code"), row = el("div", "", "ct-examples"), button = el("button", "Copy");
    pre.append(el("code", code)); button.type = "button"; row.append(button);
    button.addEventListener("click", () => navigator.clipboard.writeText(code).then(() => { button.textContent = "Copied"; }, () => {}));
    return [pre, row];
  }
  function draw(event) {
    const name = event?.target?.name;
    if (name === "ram" || name === "hibernate" || !event) {
      const size = swapSize(Number(get("ram").value), get("hibernate").value === "yes");
      get("size").value = size ?? 4;
      get("advice").textContent = size ? "" : "Red Hat doesn't recommend hibernation with this much memory.";
    }
    if (name === "fs") {
      const p = get("path");
      if (get("fs").value === "btrfs" && p.value === "/swapfile") p.value = "/swap/swapfile";
      else if (get("fs").value !== "btrfs" && p.value === "/swap/swapfile") p.value = "/swapfile";
    }
    const action = get("action").value;
    get("if-size").hidden = action === "remove";
    const r = buildSwap({ action, size: get("size").value, path: get("path").value, fs: get("fs").value });
    if (r.error) return out.replaceChildren(el("p", r.error, "ct-error"));
    const ul = el("ul"); ul.append(...r.notes.map((t) => el("li", t)));
    out.replaceChildren(...r.steps.flatMap(([label, code]) => [el("p", label, "ct-label"), ...block(code)]), ul);
  }
  box.addEventListener("input", draw);
  box.hidden = false;
  draw();
})();

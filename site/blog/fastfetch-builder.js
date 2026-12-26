/* fastfetch config generator: options in, live preview and config.jsonc out. Nothing leaves the page. */
(() => {
  const root = document.getElementById("ff-builder");
  if (!root) return;

  const SCHEMA = "https://github.com/fastfetch-cli/fastfetch/raw/dev/doc/json_schema.json";
  // Module type, default label, sample value
  const MODULES = [
    ["os", "OS", "Ubuntu 26.04 LTS x86_64"],
    ["host", "Host", "ThinkPad X1 Carbon"],
    ["kernel", "Kernel", "Linux 7.0.0-14-generic"],
    ["uptime", "Uptime", "3 hours, 12 mins"],
    ["packages", "Packages", "2104 (dpkg), 12 (flatpak)"],
    ["shell", "Shell", "bash 5.3.9"],
    ["display", "Display", "1920x1200 @ 60 Hz"],
    ["de", "DE", "KDE Plasma 6.6"],
    ["wm", "WM", "KWin (Wayland)"],
    ["terminal", "Terminal", "konsole 26.04"],
    ["font", "Font", "Noto Sans (10pt)"],
    ["cpu", "CPU", "Intel Core Ultra 7 (16) @ 4.8 GHz"],
    ["gpu", "GPU", "Intel Arc Graphics"],
    ["memory", "Memory", "6.21 GiB / 31.05 GiB (20%)"],
    ["swap", "Swap", "0 B / 8.00 GiB (0%)"],
    ["disk", "Disk (/)", "118 GiB / 467 GiB (25%)"],
    ["localip", "Local IP", "192.168.1.24/24"],
    ["battery", "Battery", "81% [Discharging]"],
  ];
  const PRESETS = {
    minimal: ["os", "kernel", "uptime", "shell", "memory", "disk"],
    neofetch: ["os", "host", "kernel", "uptime", "packages", "shell", "display", "de", "wm", "terminal", "cpu", "gpu", "memory"],
    everything: MODULES.map((m) => m[0]),
  };
  const COLORS = { blue: "#60a5fa", cyan: "#22d3ee", green: "#4ade80", yellow: "#facc15", red: "#f87171", magenta: "#e879f9", white: "#fafafa" };
  const TUX = ["    .--.", "   |o_o |", "   |:_/ |", "  //   \\ \\", " (|     | )", "/'\\_   _/`\\", "\\___)=(___/"].join("\n");

  const $ = (sel) => root.querySelector(sel);
  const picked = (name) => root.querySelector(`input[name="${name}"]:checked`).value;
  const list = $("[data-modules]");
  list.innerHTML = MODULES.map(([id, label]) => `<label class="ff-chip"><input type="checkbox" value="${id}"><span>${label}</span></label>`).join("");
  const boxes = [...list.querySelectorAll("input")];

  const applyPreset = (name) => boxes.forEach((b) => (b.checked = PRESETS[name].includes(b.value)));

  const build = () => {
    const logo = picked("ff-logo");
    const accent = picked("ff-color") === "custom" ? $("#ff-hex").value : picked("ff-color");
    const labels = picked("ff-labels");
    const separator = picked("ff-sep");
    const mods = MODULES.filter((m) => boxes.find((b) => b.value === m[0]).checked);
    const art = $("#ff-art").value.replace(/\s+$/, "");
    const name = (m) => (labels === "lower" ? m[1].toLowerCase() : m[1]);
    const width = Math.max(0, ...mods.map((m) => name(m).length)) + 1;

    const config = { $schema: SCHEMA };
    if (logo === "auto") config.logo = { padding: { right: 3 } };
    if (logo === "small") config.logo = { type: "small", padding: { right: 3 } };
    if (logo === "none") config.logo = { type: "none" };
    if (logo === "own") {
      // $1 to $9 switch colours in fastfetch, any other dollar sign has to be doubled
      const source = art.replace(/\$(?![1-9])/g, "$$$$");
      config.logo = { type: "data", source: /^\$[1-9]/.test(source) ? source : "$1" + source, color: { 1: accent }, padding: { right: 3 } };
    }
    config.display = { separator, color: { keys: accent, title: accent } };
    config.display.key = labels === "icons" ? { type: "both" } : { width };
    config.modules = ["title", "separator"];
    for (const m of mods) {
      const extra = m[0] === "disk" ? { folders: "/" } : {};
      if (labels === "lower") config.modules.push({ type: m[0], key: name(m), ...extra });
      else config.modules.push(extra.folders ? { type: m[0], ...extra } : m[0]);
    }
    if ($("#ff-palette").checked) config.modules.push("break", "colors");
    return { config, logo, accent, labels, separator, mods, art, name, width };
  };

  // One module per line reads better than what JSON.stringify gives
  const print = (c) => {
    const line = (v) => JSON.stringify(v).replace(/":/g, '": ').replace(/,"/g, ', "').replace(/^\{/, "{ ").replace(/\}$/, " }");
    const top = { ...c, modules: [] };
    const mods = c.modules.map((m) => "    " + (typeof m === "string" ? JSON.stringify(m) : line(m))).join(",\n");
    return JSON.stringify(top, null, 2).replace('"modules": []', () => `"modules": [\n${mods}\n  ]`) + "\n";
  };

  const el = (text, color) => {
    const s = document.createElement("span");
    s.textContent = text;
    if (color) s.style.color = color;
    return s;
  };

  const render = () => {
    const s = build();
    const color = COLORS[s.accent] || s.accent;
    root.querySelectorAll("[data-only]").forEach((n) => (n.hidden = !n.dataset.only.split(" ").some((k) => k === s.logo || k === s.labels)));

    const out = $("[data-screen]");
    out.replaceChildren();
    if (s.logo !== "none") {
      const pre = document.createElement("pre");
      const art = s.logo === "own" ? s.art.replace(/\$[1-9]/g, "") : s.logo === "small" ? TUX.split("\n").slice(0, 3).join("\n") : TUX;
      pre.append(el(art, color));
      out.append(pre);
    }
    const info = document.createElement("pre");
    info.append(el("you", color), "@", el("laptop", color), "\n----------\n");
    for (const m of s.mods) {
      const key = s.labels === "icons" ? "\u25c6 " + s.name(m) : s.name(m).padEnd(s.width);
      info.append(el(key, color), s.separator + m[2] + "\n");
    }
    if ($("#ff-palette").checked) {
      info.append("\n");
      ["#3f3f46", "#f87171", "#4ade80", "#facc15", "#60a5fa", "#e879f9", "#22d3ee", "#e4e4e7"].forEach((c) => info.append(el("███", c)));
    }
    out.append(info);
    $("[data-output]").textContent = print(s.config);
  };

  $("#ff-art").value = " _   _ _\n| | | (_)\n| |_| | |\n|  _  | |\n|_| |_|_|";
  applyPreset("neofetch");
  root.addEventListener("input", (e) => {
    if (e.target.name === "ff-preset") applyPreset(e.target.value);
    if (e.target.id === "ff-hex") root.querySelector('input[name="ff-color"][value="custom"]').checked = true;
    render();
  });
  $("[data-copy-config]").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    try {
      await navigator.clipboard.writeText($("[data-output]").textContent);
      btn.textContent = "Copied";
    } catch {
      btn.textContent = "Select and copy";
    }
    setTimeout(() => (btn.textContent = "Copy"), 1600);
  });
  $("[data-download]").addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([$("[data-output]").textContent], { type: "application/json" }));
    a.download = "config.jsonc";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  render();
  root.hidden = false;
})();

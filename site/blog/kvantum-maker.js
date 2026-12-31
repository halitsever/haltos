// Fills the HaltMono Kvantum theme with the reader's colours and packs it as a .tar file.
const KV_PRESETS = {
  Mocha: ["#1e1e2e", "#cdd6f4", "#cba6f7"],
  Nord: ["#2e3440", "#d8dee9", "#88c0d0"],
  Gruvbox: ["#282828", "#ebdbb2", "#fe8019"],
  Dracula: ["#282a36", "#f8f8f2", "#bd93f9"],
  Latte: ["#eff1f5", "#4c4f69", "#8839ef"],
  Mono: ["#09090b", "#fafafa", "#fafafa"],
};

const kvRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const kvHex = (rgb) => `#${rgb.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`;
const kvMix = (a, b, t) => kvHex(kvRgb(a).map((n, i) => n + (kvRgb(b)[i] - n) * t));
const kvLight = (hex) => {
  const [r, g, b] = kvRgb(hex).map((n) => { const c = n / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const kvContrast = (a, b) => { const [x, y] = [kvLight(a), kvLight(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

function kvTokens(bg, fg, accent) {
  const step = (t) => kvMix(bg, fg, t);
  // Grey text goes darker on light themes until it can be read.
  const readable = (t, least) => { while (t < 1 && kvContrast(bg, step(t)) < least) t += 0.02; return step(Math.min(t, 1)); };
  return {
    bg, fg, card: bg, primary: accent, primary_fg: kvContrast(accent, "#000000") >= kvContrast(accent, "#ffffff") ? "#111111" : "#ffffff",
    alt: step(0.03), muted: step(0.07), accent: step(0.14), border: step(0.14), strong: step(0.24), hover: step(0.33),
    subtle: readable(0.45, 3), muted_fg: readable(0.68, 4.5), ring: step(0.85), dark: kvMix(bg, "#000000", 0.5),
  };
}

const kvName = (text) => text.trim().replace(/\s+/g, "-").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40) || "MyTheme";

function kvFill(text, tokens, name) {
  return text.replace(/@(\w+)(\.rgb)?@/g, (all, key, rgb) => {
    if (key === "name") return name;
    if (!(key in tokens)) throw new Error(`no colour for ${key}`);
    return rgb ? kvRgb(tokens[key]).join(",") : tokens[key];
  });
}

function kvFiles(template, name, tokens) {
  const light = kvLight(tokens.bg) > kvLight(tokens.fg);
  let conf = template.kvconfig.replace("link.color=@ring@", "link.color=@primary@")
    .replace("author=HaltOS", "author=Kvantum theme maker").replace(/comment=.*/, "comment=Based on HaltMono (MIT), projects.halit.org/haltos");
  if (light) conf = conf.replace("dark_titlebar=true", "dark_titlebar=false");
  return [
    [`${name}/${name}.kvconfig`, kvFill(conf, tokens, name)],
    [`${name}/${name}.svg`, kvFill(template.svg, tokens, name)],
    [`${name}/${name}.colors`, kvFill(template.colors, tokens, name)],
  ];
}

// The old ustar format: a 512-byte header per file, contents padded to 512 bytes, two empty blocks at the end.
function kvTar(files, time) {
  const enc = new TextEncoder(), blocks = [];
  const add = (path, data, type, mode) => {
    const head = new Uint8Array(512), put = (text, at) => head.set(enc.encode(text), at), oct = (n, len) => `${n.toString(8).padStart(len - 1, "0")}\0`;
    put(path, 0); put(oct(mode, 8), 100); put(oct(0, 8), 108); put(oct(0, 8), 116); put(oct(data.length, 12), 124); put(oct(time, 12), 136);
    put("        ", 148); put(type, 156); put("ustar\x0000", 257);
    put(`${head.reduce((a, b) => a + b, 0).toString(8).padStart(6, "0")}\0 `, 148);
    const body = new Uint8Array(Math.ceil(data.length / 512) * 512); body.set(data);
    blocks.push(head, body);
  };
  add(`${files[0][0].split("/")[0]}/`, new Uint8Array(0), "5", 0o755);
  for (const [path, text] of files) add(path, enc.encode(text), "0", 0o644);
  blocks.push(new Uint8Array(1024));
  const out = new Uint8Array(blocks.reduce((n, b) => n + b.length, 0));
  let at = 0;
  for (const b of blocks) { out.set(b, at); at += b.length; }
  return out;
}

if (typeof module !== "undefined") module.exports = { KV_PRESETS, kvTokens, kvFiles, kvFill, kvTar, kvName, kvContrast };

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("kvmaker");
  if (!box) return;
  const field = (n) => box.querySelector(`[name=${n}]`), preview = box.querySelector(".kvm-preview"), note = box.querySelector("[data-note]"), code = box.querySelector("[data-code]"), save = box.querySelector("[data-save]");
  const picks = ["bg", "fg", "accent"].map(field);
  const template = () => (template.wait ||= fetch("kvantum-template.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { template.wait = null; throw e; }));

  function draw() {
    const [bg, fg, accent] = picks.map((p) => p.value), t = kvTokens(bg, fg, accent), name = kvName(field("name").value);
    for (const [key, value] of Object.entries(t)) preview.style.setProperty(`--k-${key}`, value);
    const text = kvContrast(bg, fg), acc = kvContrast(bg, accent);
    note.textContent = text < 4.5 ? `Text is hard to read on this background (contrast ${text.toFixed(1)}, aim for 4.5).` : acc < 3 ? `The accent is hard to see on this background (contrast ${acc.toFixed(1)}, aim for 3).` : "";
    code.textContent = `mkdir -p ~/.config/Kvantum\ntar -xf ~/Downloads/${name}.tar -C ~/.config/Kvantum\nkvantummanager --set ${name}`;
    box.querySelectorAll("[data-preset]").forEach((b) => b.setAttribute("aria-pressed", String(KV_PRESETS[b.dataset.preset].every((c, i) => c === picks[i].value))));
  }

  box.addEventListener("input", draw);
  box.addEventListener("click", (e) => {
    const preset = e.target.dataset && e.target.dataset.preset;
    if (!preset) return;
    KV_PRESETS[preset].forEach((c, i) => { picks[i].value = c; });
    draw();
  });
  save.addEventListener("click", async () => {
    try {
      const name = kvName(field("name").value), t = kvTokens(...picks.map((p) => p.value));
      const url = URL.createObjectURL(new Blob([kvTar(kvFiles(await template(), name, t), Math.floor(Date.now() / 1000))], { type: "application/x-tar" }));
      const a = document.createElement("a"); a.href = url; a.download = `${name}.tar`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch { note.textContent = "The template did not load. Check your connection and try again."; }
  });
  draw();
})();

// Previews Konsole colour schemes and writes the command that installs one.
// Order: background, its intense variant, text, its intense variant, Color0-7, Color0-7 intense.
// Then the faint colours: background, text, Color0-7. "-" where the theme's own file has none.
// Sources: KDE/konsole, catppuccin/konsole, nordtheme/konsole, dracula/konsole, mbadolato/iTerm2-Color-Schemes, haltos.
const KO_THEMES = [
  ["Breeze", "232627 000000 fcfcfc 3daee9 232627 ed1515 11d116 f67400 1d99f3 9b59b6 1abc9c fcfcfc 7f8c8d c0392b 1cdc9a fdbc4b 3daee9 8e44ad 16a085 ffffff", "31363b eff0f1 31363b 783228 17a262 b65619 1b668f 614a73 186c60 63686d"],
  ["Campbell", "0c0c0c 000000 cccccc ffffff 0c0c0c c50f1f 13a10e c19c00 0037da 881798 3a96dd cccccc 7c7c7c e74856 16c60c f9f1a5 3b78ff b4009e 61d6d6 f2f2f2", "2c2c2c aaaaaa 2c2c2c 960b19 10780a 967800 002daa 6a1278 2f7ab4 aaaaaa"],
  ["Solarized", "002b36 073642 839496 93a1a1 073642 dc322f 859900 b58900 268bd2 d33682 2aa198 eee8d5 6a7779 cb4b16 859900 657b83 839496 6c71c4 93a1a1 fdf6e3", "002b36 6a7779 06303b 93211f 5e6a00 8a6700 144d73 781e4b 185e58 aba79a"],
  ["Solarized Light", "fdf6e3 eee8d5 657b83 586e75 073642 dc322f 859900 b58900 268bd2 d33682 2aa198 eee8d5 002b36 cb4b16 586e75 657b83 839496 6c71c4 93a1a1 fdf6e3", "fdf6e3 8dacb6 084150 de5151 99a827 d5aa31 50ade2 df5c9e 4ed3c8 eee8d5"],
  ["Catppuccin Mocha", "1e1e2e 1e1e2e cdd6f4 cdd6f4 45475a f38ba8 a6e3a1 f9e2af 89b4fa f5c2e7 94e2d5 a6adc8 585b70 f37799 89d88b ebd391 74a8fc f2aede 6bd7ca bac2de", "1e1e2e cdd6f4 45475a f38ba8 a6e3a1 f9e2af 89b4fa f5c2e7 94e2d5 a6adc8"],
  ["Catppuccin Latte", "eff1f5 eff1f5 4c4f69 4c4f69 5c5f77 d20f39 40a02b df8e1d 1e66f5 ea76cb 179299 acb0be 6c6f85 de293e 49af3d eea02d 456eff fe85d8 2d9fa8 bcc0cc", "eff1f5 4c4f69 5c5f77 d20f39 40a02b df8e1d 1e66f5 ea76cb 179299 acb0be"],
  ["Nord", "2e3440 2e3440 d8dee9 d8dee9 3b4252 bf616a a3be8c ebcb8b 81a1c1 b48ead 88c0d0 e5e9f0 4c566a bf616a a3be8c ebcb8b 81a1c1 b48ead 8fbcbb eceff4", "- - - - - - - - - -"],
  ["Dracula", "21222c 6272a4 f8f8f2 ffffff 21222c ff5555 50fa7b f1fa8c bd93f9 ff79c6 8be9fd f8f8f2 6272a4 ff6e6e 69ff94 ffffa5 d6acff ff92df a4ffff ffffff", "21222c f8f8f2 21222c ff5555 50fa7b f1fa8c bd93f9 ff79c6 8be9fd f8f8f2"],
  ["Gruvbox Dark", "282828 282828 ebdbb2 ebdbb2 282828 cc241d 98971a d79921 458588 b16286 689d6a a89984 928374 fb4934 b8bb26 fabd2f 83a598 d3869b 8ec07c ebdbb2", "- - 282828 cc241d 98971a d79921 458588 b16286 689d6a a89984"],
  ["Gruvbox Light", "fbf1c7 fbf1c7 3c3836 3c3836 fbf1c7 cc241d 98971a d79921 458588 b16286 689d6a 7c6f64 928374 9d0006 79740e b57614 076678 8f3f71 427b58 3c3836", "- - fbf1c7 cc241d 98971a d79921 458588 b16286 689d6a 7c6f64"],
  ["Tokyo Night", "1a1b26 1a1b26 c0caf5 eeeeee 15161e f7768e 9ece6a e0af68 7aa2f7 bb9af7 7dcfff a9b1d6 414868 ff899d 9fe044 faba4a 8db0ff c7a9ff a4daff c0caf5", "- - 15161e f7768e 9ece6a e0af68 7aa2f7 bb9af7 7dcfff a9b1d6"],
  ["Rosé Pine", "191724 191724 e0def4 e0def4 26233a eb6f92 31748f f6c177 9ccfd8 c4a7e7 ebbcba e0def4 6e6a86 eb6f92 31748f f6c177 9ccfd8 c4a7e7 ebbcba e0def4", "- - 26233a eb6f92 31748f f6c177 9ccfd8 c4a7e7 ebbcba e0def4"],
  ["Everforest", "232a2e 232a2e d3c6aa dbbc7f 7a8478 e67e80 a7c080 dbbc7f 7fbbb3 d699b6 83c092 f2efdf a6b0a0 f85552 8da101 dfa000 3a94c5 df69ba 35a77c fffbef", "- - 7a8478 e67e80 a7c080 dbbc7f 7fbbb3 d699b6 83c092 f2efdf"],
  ["Kanagawa", "1f1f28 1f1f28 dcd7ba dcd7ba 090618 c34043 76946a c0a36e 7e9cd8 957fb8 6a9589 c8c093 727169 e82424 98bb6c e6c384 7fb4ca 938aa9 7aa89f dcd7ba", "- - 090618 c34043 76946a c0a36e 7e9cd8 957fb8 6a9589 c8c093"],
  ["One Dark", "21252b 21252b abb2bf abb2bf 21252b e06c75 98c379 e5c07b 61afef c678dd 56b6c2 abb2bf 767676 e06c75 98c379 e5c07b 61afef c678dd 56b6c2 abb2bf", "- - 21252b e06c75 98c379 e5c07b 61afef c678dd 56b6c2 abb2bf"],
  ["HaltOS Mono", "09090b 18181b fafafa ffffff 18181b ef4444 22c55e eab308 3b82f6 a855f7 06b6d4 d4d4d8 52525b f87171 4ade80 facc15 60a5fa c084fc 22d3ee fafafa", "09090b a1a1aa 09090b 991b1b 15803d a16207 1d4ed8 6b21a8 0e7490 71717a"],
];

const koRgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
const koHalf = (a, b) => koRgb(a).map((n, i) => Math.round((n + koRgb(b)[i]) / 2));

/** Letters, digits and dashes only, so the name is safe in a file name and in the shell. */
const koFile = (name) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]/g, "");
const koFont = (font) => font.replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 60);

function koScheme([name, colors, faint], opacity, blur) {
  const c = colors.split(" ");
  const f = faint.split(" ");
  const out = [`[General]\nDescription=${name}\nOpacity=${opacity / 100}\nBlur=${blur && opacity < 100}`];
  const add = (key, rgb) => out.push(`[${key}]\nColor=${rgb.join(",")}`);
  // Konsole fills missing faint colours from its own default scheme, so every one is written.
  const group = (key, normal, intense, dim) => {
    add(key, koRgb(normal));
    add(`${key}Faint`, dim !== "-" ? koRgb(dim) : key === "Background" ? koRgb(normal) : koHalf(normal, c[0]));
    add(`${key}Intense`, koRgb(intense));
  };
  group("Background", c[0], c[1], f[0]);
  group("Foreground", c[2], c[3], f[1]);
  for (let i = 0; i < 8; i++) group(`Color${i}`, c[4 + i], c[12 + i], f[2 + i]);
  return out.join("\n\n") + "\n";
}

function koProfile(name, font, size) {
  const family = koFont(font);
  const look = family ? `\nFont=${family},${size},-1,5,400,0,0,0,0,0,0,0,0,0,0,1` : "";
  return `[Appearance]\nColorScheme=${koFile(name)}${look}\n\n[General]\nName=${name}\nParent=FALLBACK/\n`;
}

function koCommand(theme, font, size, opacity, blur) {
  const id = koFile(theme[0]);
  const dir = "~/.local/share/konsole";
  return `mkdir -p ${dir}
cat > ${dir}/${id}.colorscheme <<'EOF'
${koScheme(theme, opacity, blur)}EOF
cat > ${dir}/${id}.profile <<'EOF'
${koProfile(theme[0], font, size)}EOF
kwriteconfig6 --file konsolerc --group "Desktop Entry" --key DefaultProfile ${id}.profile`;
}

if (typeof document !== "undefined") {
  const box = document.getElementById("konsole");
  const $ = (id) => document.getElementById(id);
  let theme = KO_THEMES[4];

  const line = (...parts) => {
    const p = document.createElement("span");
    for (const [text, color, bold] of parts) {
      const s = document.createElement("span");
      s.textContent = text;
      s.style.color = `#${theme[1].split(" ")[color]}`;
      if (bold) s.style.fontWeight = "700";
      p.append(s);
    }
    p.append("\n");
    return p;
  };

  function show() {
    const c = theme[1].split(" ");
    const opacity = Number($("ko-opacity").value);
    const font = koFont($("ko-font").value);
    const size = Number($("ko-size").value);
    const screen = $("ko-screen");
    screen.style.background = `rgba(${koRgb(c[0]).join(",")},${opacity / 100})`;
    screen.style.fontFamily = font ? `"${font}", var(--mono)` : "var(--mono)";
    const prompt = [["ada@kde", 14, true], [":", 2], ["~/app", 16, true], ["$ ", 2]];
    screen.replaceChildren(
      line(...prompt, ["git diff", 2]),
      line(["@@ -12,2 +12,2 @@", 10]),
      line(["-  timeout: 30,", 5]),
      line(["+  timeout: 60,", 6]),
      line(...prompt, ["ls", 2]),
      line(["docs  src  ", 16, true], ["build.sh  ", 14, true], ["logo.png  ", 17, true], ["README.md", 2]),
      line(...prompt, ["npm test", 2]),
      line(["PASS ", 6], ["24 tests   ", 2], ["WARN ", 7], ["1 slow test", 2]),
      line(...Array.from({ length: 8 }, (_, i) => ["\u2588\u2588 ", 4 + i])),
      line(...Array.from({ length: 8 }, (_, i) => ["\u2588\u2588 ", 12 + i])),
    );
    $("ko-opacity-value").textContent = `${opacity}%`;
    $("ko-blur").disabled = opacity === 100;
    $("ko-size").disabled = !font; // Konsole stores both in one line
    $("ko-command").textContent = koCommand(theme, font, size, opacity, $("ko-blur").checked);
    $("ko-copy").textContent = "Copy command";
    for (const b of $("ko-themes").children) b.setAttribute("aria-pressed", String(b.textContent === theme[0]));
  }

  for (const t of KO_THEMES) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = t[0];
    b.addEventListener("click", () => { theme = t; show(); });
    $("ko-themes").append(b);
  }
  for (const id of ["ko-font", "ko-size", "ko-opacity", "ko-blur"]) $(id).addEventListener("input", show);
  $("ko-copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("ko-command").textContent);
      $("ko-copy").textContent = "Copied";
    } catch {}
  });
  $("ko-save").addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([koScheme(theme, Number($("ko-opacity").value), $("ko-blur").checked)], { type: "text/plain" }));
    a.download = `${koFile(theme[0])}.colorscheme`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  box.hidden = false;
  show();
}

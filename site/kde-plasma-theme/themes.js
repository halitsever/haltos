// Previews KDE color schemes and writes the commands that install a theme.
// Each row: name, the theme's own .colors file on GitHub, its colors, how the whole theme installs.
// Colors: window, its text, lists, their text, button, its text, selection, its text, header, its text, dim text, link.
// "old": the global theme only has the metadata.desktop file of Plasma 5. Read 2027-01-01.
const KP_THEMES = [
  ["HaltOS Mono", "halitsever/haltos/main/plasma/color-schemes/HaltMono.colors", "09090b fafafa 09090b fafafa 18181b fafafa 27272a fafafa 09090b fafafa a1a1aa e4e4e7", "./install.sh user"],
  ["Breeze Dark", "KDE/breeze/master/colors/BreezeDark.colors", "202326 fcfcfc 141618 fcfcfc 292c30 fcfcfc 3daee9 fcfcfc 292c30 fcfcfc a1a9b1 1d99f3", "built-in"],
  ["Breeze Light", "KDE/breeze/master/colors/BreezeLight.colors", "eff0f1 232629 ffffff 232629 fcfcfc 232629 3daee9 ffffff dee0e2 232629 707d8a 2980b9", "built-in"],
  ["WhiteSur", "vinceliuice/WhiteSur-kde/master/color-schemes/WhiteSur.colors", "ffffff 242424 ffffff 242424 ffffff 242424 315bef ffffff ffffff 242424 787878 315bef", "./install.sh"],
  ["WhiteSur Dark", "vinceliuice/WhiteSur-kde/master/color-schemes/WhiteSurDark.colors", "363636 fcfcfc 242424 fcfcfc 656565 fcfcfc 315bef ffffff 363636 fcfcfc a0a0a0 315bef", "./install.sh"],
  ["Layan", "vinceliuice/Layan-kde/master/color-schemes/Layan.colors", "31313a eaeaea 31313a eaeaea 44454b eaeaea 5657f5 ffffff 31313a eaeaea 999999 4285f4", "./install.sh"],
  ["Orchis Dark", "vinceliuice/Orchis-kde/main/color-schemes/OrchisDark.colors", "282828 dfdfdf 303030 dfdfdf 4d4d4d dfdfdf 1a73e8 ffffff 2c2c2c dfdfdf dfdfdf 4285f4", "./install.sh"],
  ["Graphite Dark", "vinceliuice/Graphite-kde-theme/main/color-schemes/GraphiteDark.colors", "2c2c2c dfdfdf 303030 dfdfdf 474747 dfdfdf 3c3c3c dfdfdf 2c2c2c dfdfdf dfdfdf 4285f4", "./install.sh"],
  ["Fluent Dark", "vinceliuice/Fluent-kde/main/color-schemes/FluentDark.colors", "282828 dfdfdf 303030 dfdfdf 4d4d4d ffffff 0078d7 ffffff 202020 ffffff 696969 4285f4", "./install.sh"],
  ["Fluent Light", "vinceliuice/Fluent-kde/main/color-schemes/FluentLight.colors", "f2f2f2 333333 ffffff 333333 fcfcfc 333333 0078d4 ffffff f7f7f7 333333 888888 4285f4", "./install.sh"],
  ["Colloid Dark", "vinceliuice/Colloid-kde/main/color-schemes/ColloidDark.colors", "2c2c2c dedede 3d3d3d dedede 3d3d3d dedede 5b9bf8 ffffff 242424 dedede 888888 5b9bf8", "./install.sh"],
  ["Qogir Dark", "vinceliuice/Qogir-kde/master/color-schemes/QogirDark.colors", "282a33 e6ebef 32343d e0e5eb 282a33 e0e5eb 5294e2 fefdfd 282a33 e6ebef 666a73 2980b9", "./install.sh"],
  ["Win11OS Light", "yeyushengfan258/Win11OS-kde/main/color-schemes/Win11OSLight.colors", "fafafa 333333 f0f0f0 323232 fafafa 333333 e6e6e6 323232 36393e dcdcdc 969696 4285f4", "./install.sh"],
  ["Catppuccin Mocha", "catppuccin/kde/main/generated/color-schemes/CatppuccinMochaBlue.colors", "181825 cdd6f4 1e1e2e cdd6f4 313244 cdd6f4 89b4fa 11111b 181825 cdd6f4 a6adc8 89b4fa", "./install.sh"],
  ["Catppuccin Latte", "catppuccin/kde/main/generated/color-schemes/CatppuccinLatteBlue.colors", "e6e9ef 4c4f69 eff1f5 4c4f69 ccd0da 4c4f69 1e66f5 ffffff e6e9ef 4c4f69 6c6f85 1e66f5", "./install.sh"],
  ["Nordic", "EliverLara/Nordic/master/kde/colorschemes/Nordic.colors", "3b4252 d8dee9 434c5e d8dee9 3c4454 d8dee9 8fbcbb 2e3440 2f343f d3dae3 666a73 5e81ac", "old"],
  ["Sweet", "EliverLara/Sweet/nova/kde/colorschemes/Sweet.colors", "181b28 d3dae3 161925 d3dae3 1e2233 c3c7d1 c50ed2 fefefe 2f343f d3dae3 666a73 5294e2", "old"],
  ["Dracula", "dracula/gtk/master/kde/color-schemes/Dracula.colors", "282a36 f8f8f2 1e1f29 f8f8f2 282a36 f8f8f2 44475a fefefe 2f343f d3dae3 666a73 5294e2", ""],
  ["Arc Dark", "PapirusDevelopmentTeam/arc-kde/master/color-schemes/ArcDark.colors", "2f343f d3dae3 404552 d3dae3 414857 d3dae3 5294e2 d3dae3 2f343f d3dae3 898d99 1d99f3", "old"],
];
const KP_DIR = "~/.local/share/color-schemes";

const kpScheme = (theme) => theme[1].split("/").pop().replace(".colors", "");

function kpColors(theme) {
  const apply = `plasma-apply-colorscheme ${kpScheme(theme)}`;
  if (theme[3] === "built-in") return apply;
  return `mkdir -p ${KP_DIR}\ncurl -fsSL -o ${KP_DIR}/${kpScheme(theme)}.colors \\\n  https://raw.githubusercontent.com/${theme[1]}\n${apply}`;
}

function kpWhole(theme) {
  if (!theme[3].startsWith("./")) return "";
  const [owner, repo] = theme[1].split("/");
  return `git clone --depth 1 https://github.com/${owner}/${repo}\ncd ${repo}\n${theme[3]}`;
}

function kpNote(theme) {
  if (theme[3] === "built-in") return "Comes with Plasma, nothing to install.";
  if (theme[3] === "old") return "The global theme is packaged for Plasma 5, so take only the colors.";
  if (theme[3] === "") return "The repository has a global theme for Plasma 6, but no installer.";
  if (theme[0] === "HaltOS Mono") return "Our own theme. The installer saves your KDE settings first.";
  return "Afterwards choose it in System Settings, Global Theme.";
}

if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  let theme = KP_THEMES[0];
  const names = "w wt v vt b bt s st h ht dim link".split(" ");

  const show = () => {
    theme[2].split(" ").forEach((hex, i) => $("kp-desk").style.setProperty(`--${names[i]}`, `#${hex}`));
    for (const b of $("kp-themes").children) b.setAttribute("aria-pressed", String(b.textContent === theme[0]));
    $("kp-note").textContent = kpNote(theme);
    $("kp-colors").textContent = kpColors(theme);
    $("kp-whole").textContent = kpWhole(theme);
    $("kp-whole-box").hidden = !kpWhole(theme);
  };
  for (const t of KP_THEMES) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = t[0];
    b.addEventListener("click", () => { theme = t; show(); });
    $("kp-themes").append(b);
  }
  for (const b of document.querySelectorAll("[data-kp-copy]")) {
    b.addEventListener("click", async () => {
      const label = b.textContent;
      if (label !== "Copy") return;
      try {
        await navigator.clipboard.writeText($(b.dataset.kpCopy).textContent);
        b.textContent = "Copied";
      } catch {
        b.textContent = "Select and copy by hand";
      }
      setTimeout(() => { b.textContent = label; }, 2000);
    });
  }
  show();
  $("kp").hidden = false;
}

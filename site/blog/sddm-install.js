/* Pick a theme, get the commands to install, preview, switch to and undo it on Ubuntu or Debian with Plasma 6. */
(() => {
  const box = document.getElementById("sddm-install");
  if (!box) return;
  const Q = "qml6-module-";
  // Paths and QML imports read from each repository on 27 December 2026.
  const THEMES = {
    "sddm-astronaut-theme": { repo: "Keyitdev/sddm-astronaut-theme", packages: ["qt6-svg-dev", "qt6-multimedia-dev", "libxcb-cursor0", `${Q}qtquick-virtualkeyboard`, `${Q}qtquick-controls`, `${Q}qtquick-effects`], extra: "sudo cp -r sddm-astronaut-theme/Fonts/* /usr/share/fonts/" },
    pixie: { repo: "xCaptaiN09/pixie-sddm", packages: [`${Q}qtquick-controls`, `${Q}qtquick-effects`, `${Q}qtquick-layouts`] },
    where_is_my_sddm_theme: { repo: "stepanzubkov/where-is-my-sddm-theme", path: "where_is_my_sddm_theme", packages: [`${Q}qtquick-controls`, `${Q}qt5compat-graphicaleffects`] },
    minesddm: { repo: "Davi-S/sddm-theme-minesddm", path: "minesddm", packages: [`${Q}qtquick-controls`] },
    stray: { repo: "Bqrry4/sddm-stray", path: "theme", packages: [`${Q}qtquick-controls`, `${Q}qtquick-effects`, `${Q}qtmultimedia`, "qt6-svg-plugins"] },
    obscure: { repo: "saatvik333/obscure-sddm-theme", packages: [`${Q}qtquick-controls`, `${Q}qt5compat-graphicaleffects`] },
  };
  const commands = (name) => {
    const { repo, path, packages, extra } = THEMES[name];
    const folder = repo.split("/")[1];
    const target = `/usr/share/sddm/themes/${name}`;
    return {
      install: [`sudo apt install git ${packages.join(" ")}`, `git clone --depth 1 https://github.com/${repo}.git`, `sudo cp -r ${folder}${path ? `/${path}` : ""} ${target}`, extra].filter(Boolean).join("\n"),
      test: `sddm-greeter-qt6 --test-mode --theme ${target}`,
      use: `sudo install -d /etc/sddm.conf.d\nprintf '[Theme]\\nCurrent=${name}\\n' | sudo tee /etc/sddm.conf.d/90-theme.conf`,
      undo: `sudo rm /etc/sddm.conf.d/90-theme.conf\nsudo rm -r ${target}`,
    };
  };
  const draw = () => {
    const out = commands(box.querySelector('input[name="theme"]:checked').value);
    for (const key of Object.keys(out)) box.querySelector(`[data-out="${key}"]`).textContent = out[key];
  };
  box.addEventListener("change", draw);
  box.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-copy]");
    if (!button) return;
    const code = box.querySelector(`[data-out="${button.dataset.copy}"]`);
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "Copied";
    } catch {
      getSelection().selectAllChildren(code);
      button.textContent = "Selected";
    }
    setTimeout(() => { button.textContent = "Copy"; }, 1600);
  });
  draw();
  box.hidden = false;
})();

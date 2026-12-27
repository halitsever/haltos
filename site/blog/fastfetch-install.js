/* Pick a release, a source and a processor, get the commands to install, update and remove fastfetch. */
(() => {
  const box = document.getElementById("fastfetch-install");
  if (!box) return;
  const PPA = "ppa:zhangsongcui3371/fastfetch";
  // Which sources serve each release. Launchpad and the fastfetch README, read 27 December 2026.
  const RELEASES = {
    "26.04": { ways: ["ppa", "apt", "deb"], apt: "2.57.1" },
    "26.10": { ways: ["ppa", "apt", "deb"], apt: "2.66.0" },
    "24.04": { ways: ["ppa", "deb"] },
    "22.04": { ways: ["ppa", "deb"] },
    "20.04": { ways: ["deb"] },
    mint: { ways: ["deb"] },
    debian13: { ways: ["apt", "deb"] },
    debian12: { ways: ["deb"] },
  };
  const commands = (way, arch) => {
    const file = `fastfetch-linux-${arch}.deb`;
    const get = `wget https://github.com/fastfetch-cli/fastfetch/releases/latest/download/${file}`;
    if (way === "ppa") return {
      install: `sudo add-apt-repository ${PPA}\nsudo apt update\nsudo apt install fastfetch`,
      update: "sudo apt update\nsudo apt upgrade",
      remove: `sudo apt remove fastfetch\nsudo add-apt-repository --remove ${PPA}`,
    };
    if (way === "apt") return {
      install: "sudo apt update\nsudo apt install fastfetch",
      update: "sudo apt update\nsudo apt upgrade",
      remove: "sudo apt remove fastfetch",
    };
    return {
      install: `${get}\nsudo apt install ./${file}`,
      update: `rm -f ${file}\n${get}\nsudo apt install ./${file}`,
      remove: "sudo apt remove fastfetch",
    };
  };
  const NOTES = {
    ppa: () => "The newest version. It updates together with the rest of your system.",
    apt: (r) => r.apt ? `Version ${r.apt} from Ubuntu itself, older than the PPA. No extra source needed.` : "The version from Debian itself. No extra source needed.",
    deb: () => "The newest version, downloaded from GitHub. It doesn't update by itself.",
  };

  const radios = (name) => [...box.querySelectorAll(`input[name="${name}"]`)];
  const picked = (name) => radios(name).find((r) => r.checked).value;
  const draw = () => {
    const release = RELEASES[picked("release")];
    for (const r of radios("way")) {
      r.disabled = !release.ways.includes(r.value);
      r.closest("label").hidden = r.disabled;
    }
    if (!release.ways.includes(picked("way"))) radios("way").find((r) => r.value === release.ways[0]).checked = true;
    const way = picked("way");
    box.querySelector("[data-arch]").hidden = way !== "deb";
    const out = commands(way, picked("arch"));
    for (const key of Object.keys(out)) box.querySelector(`[data-out="${key}"]`).textContent = out[key];
    box.querySelector("[data-note]").textContent = NOTES[way](release);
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

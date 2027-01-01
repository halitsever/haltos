// Writes the commands that install a Plymouth theme and make it the default.
// Community list: adi1090x/plymouth-themes, read 2027-01-01: name, pack folder, size in MB, images.
const PL_COMMUNITY = (
  "abstract_ring:1:3.7:41,abstract_ring_alt:1:3.9:76,alienware:1:3.5:48,angular:1:1.1:30,angular_alt:1:1.1:61,black_hud:1:1.6:328,blockchain:1:0.6:68,circle:1:2.1:101,circle_alt:1:3.6:48,circle_flow:1:0.9:72,circle_hud:1:1.4:312,circuit:1:3.9:96,colorful:1:4.7:375,colorful_loop:1:1.3:178,colorful_sliced:1:4.7:120,connect:1:2.2:120,cross_hud:1:0.4:210,cubes:1:1:81,cuts:1:0.2:63,cuts_alt:1:0.2:41,cyanide:2:2.2:24,cybernetic:2:2.3:201,dark_planet:2:10.5:160,darth_vader:2:2.4:230,deus_ex:2:3.5:375,dna:2:0.7:26,double:2:0.3:40,dragon:2:3.6:94,flame:2:1.2:25,glitch:2:1.4:33,glowing:2:8.4:38,green_blocks:2:1.7:125,green_loader:2:0.3:40,hexagon:2:0.6:16,hexagon_2:2:4.1:200,hexagon_alt:2:3.4:238,hexagon_dots:2:0.5:32,hexagon_dots_alt:2:1.6:181,hexagon_hud:2:1.6:410,hexagon_red:2:0.5:75,hexa_retro:3:2.3:90,hud:3:2.1:40,hud_2:3:3.1:40,hud_3:3:3.4:125,hud_space:3:3.4:238,ibm:3:0.5:48,infinite_seal:3:20.7:540,ironman:3:18.5:100,liquid:3:0.6:38,loader:3:3.3:105,loader_2:3:0.9:50,loader_alt:3:1.7:87,lone:3:0.8:64,metal_ball:3:17.1:200,motion:3:1.6:60,optimus:3:1.9:163,owl:3:15.2:151,pie:3:0.9:120,pixels:3:11.4:240,polaroid:3:1.6:392,red_loader:4:0.5:53,rings:4:2.3:220,rings_2:4:6.6:270,rog:4:12.6:130,rog_2:4:1.5:15,seal:4:3.3:400,seal_2:4:6.1:399,seal_3:4:6.9:323,sliced:4:2.6:45,sphere:4:0.5:36,spin:4:7.2:169,spinner_alt:4:1:60,splash:4:0.5:65,square:4:1.2:45,square_hud:4:0.3:173,target:4:3.8:138,target_2:4:3:90,tech_a:4:6.2:166,tech_b:4:9.2:192,unrap:4:3.6:150"
).split(",").map((row) => {
  const [name, pack, size, images] = row.split(":");
  return { name, size, images, repo: "https://github.com/adi1090x/plymouth-themes.git", path: `pack_${pack}/${name}` };
});
const PL_CATPPUCCIN = ["latte", "frappe", "macchiato", "mocha"].map((flavor) => ({
  name: `catppuccin-${flavor}`, repo: "https://github.com/catppuccin/plymouth.git", path: `themes/catppuccin-${flavor}`,
}));
/** Themes that come with Plymouth. Fedora does not package glow. */
const PL_BUILTIN = [
  { name: "bgrt", about: "The maker's logo from the firmware with a spinner below it. Ubuntu's default." },
  { name: "spinner", about: "A simple spinner." },
  { name: "spinfinity", about: "A rotating infinity sign in the center." },
  { name: "glow", about: "A pie chart for the progress, then a glowing logo." },
  { name: "solar", about: "Space with a flaring blue star." },
  { name: "fade-in", about: "A logo that fades in and out, with stars." },
  { name: "details", about: "No picture: the boot messages." },
];
const PL_DIR = "/usr/share/plymouth/themes";

/** The name ends up in a root command, so only plain folder names pass. */
const plName = (name) => /^[A-Za-z0-9][A-Za-z0-9._-]{0,60}$/.test(name);

function plPackages(distro, theme) {
  // A theme from outside needs the plugins: script or two-step to draw it, label for its text.
  const outside = !PL_BUILTIN.includes(theme);
  if (distro === "arch") return theme.repo ? "git plymouth" : "plymouth";
  if (distro === "fedora") {
    if (outside) return `${theme.repo ? "git " : ""}plymouth plymouth-plugin-script plymouth-plugin-two-step plymouth-plugin-label`;
    if (theme.name === "details") return "plymouth";
    return `plymouth-theme-${theme.name === "bgrt" ? "spinner" : theme.name}`;
  }
  // The two-step plugin is in the spinner package on Ubuntu and in plymouth-themes on Debian.
  if (outside) return `${theme.repo ? "git " : ""}plymouth plymouth-label ${distro === "ubuntu" ? "plymouth-theme-spinner" : "plymouth-themes"}`;
  return theme.name === "details" ? "plymouth" : "plymouth-themes";
}

function plInstall(distro, theme) {
  const out = [`sudo ${{ arch: "pacman -S --needed", fedora: "dnf install" }[distro] || "apt install"} ${plPackages(distro, theme)}`];
  if (theme.repo) {
    out.push(
      `git clone --depth 1 --filter=blob:none --sparse ${theme.repo} plymouth-download`,
      `git -C plymouth-download sparse-checkout set ${theme.path}`,
      `sudo cp -r plymouth-download/${theme.path} ${PL_DIR}/`,
    );
  } else if (!PL_BUILTIN.includes(theme)) {
    out.push(`sudo cp -r ./${theme.name} ${PL_DIR}/`);
  }
  if (distro === "ubuntu") {
    const file = `${PL_DIR}/${theme.name}/${theme.name}.plymouth`;
    // bgrt is registered by its own package. A second --install would lower its priority.
    if (theme.name !== "bgrt") {
      out.push(`sudo update-alternatives --install ${PL_DIR}/default.plymouth default.plymouth ${file} 50`);
    }
    out.push(`sudo update-alternatives --set default.plymouth ${file}`, "sudo update-initramfs -u");
  } else if (distro === "debian") {
    out.push(`sudo plymouth-set-default-theme ${theme.name}`, "sudo update-initramfs -u");
  } else {
    out.push(`sudo plymouth-set-default-theme -R ${theme.name}`);
  }
  return out.join("\n");
}

function plUndo(distro) {
  if (distro === "ubuntu") return "sudo update-alternatives --auto default.plymouth\nsudo update-initramfs -u";
  if (distro === "debian") return "sudo plymouth-set-default-theme --reset\nsudo update-initramfs -u";
  return "sudo plymouth-set-default-theme --reset -R";
}

if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  const buttons = [...document.querySelectorAll("#plymaker [data-distro]")];
  let distro = "ubuntu";

  const group = (label, themes) => {
    const g = document.createElement("optgroup");
    g.label = label;
    for (const { name } of themes) g.append(new Option(name, name));
    $("pl-theme").append(g);
  };
  group("Comes with Plymouth", PL_BUILTIN);
  group("adi1090x/plymouth-themes", PL_COMMUNITY);
  group("Catppuccin", PL_CATPPUCCIN);
  $("pl-theme").append(new Option("My own theme folder", "own"));

  const show = () => {
    for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.distro === distro));
    const own = $("pl-theme").value === "own";
    $("pl-own-box").hidden = !own;
    const theme = own
      ? { name: $("pl-own").value.trim() }
      : [...PL_BUILTIN, ...PL_COMMUNITY, ...PL_CATPPUCCIN].find((t) => t.name === $("pl-theme").value);
    let note = theme.about || "";
    if (theme.size) note = `${theme.size} MB in ${theme.images} images. It can ask for a disk password.`;
    if (own) note = "Run this from the directory that holds the folder. The folder needs a .plymouth file of the same name.";
    let error = "";
    if (own && !plName(theme.name)) error = "Use the folder's name: letters, digits, dots, dashes and underscores.";
    if (distro === "fedora" && theme.name === "glow") error = "Fedora does not package glow. Pick another theme.";
    if (distro === "arch") note += " Arch also needs plymouth in the HOOKS line of /etc/mkinitcpio.conf.";
    $("pl-note").textContent = error || note;
    $("pl-note").classList.toggle("ct-error", Boolean(error));
    $("pl-out").textContent = error ? "" : plInstall(distro, theme);
    $("pl-undo").textContent = plUndo(distro);
    $("pl-copy").disabled = Boolean(error);
    $("pl-copy").textContent = "Copy commands";
  };
  for (const b of buttons) b.addEventListener("click", () => { distro = b.dataset.distro; show(); });
  $("pl-theme").addEventListener("change", show);
  $("pl-own").addEventListener("input", show);
  $("pl-copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("pl-out").textContent);
      $("pl-copy").textContent = "Copied";
    } catch {
      $("pl-copy").textContent = "Select and copy by hand";
    }
  });
  show();
}

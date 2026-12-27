/* Paste version output, see the release, its support dates and the next upgrade. Nothing leaves the page. */
(() => {
  const box = document.getElementById("ubuntu-version");
  if (!box) return;
  const $ = (name) => box.querySelector(`[data-${name}]`);
  // [version, name, codename, LTS dates]. Months from ubuntu.com/about/release-cycle, read 27 December 2026.
  const RELEASES = [
    ["26.10", "Stonking Stingray", "stonking"],
    ["26.04", "Resolute Raccoon", "resolute", "2031-05", "2036-05", "2041-05"],
    ["25.10", "Questing Quokka", "questing"],
    ["25.04", "Plucky Puffin", "plucky"],
    ["24.10", "Oracular Oriole", "oracular"],
    ["24.04", "Noble Numbat", "noble", "2029-05", "2034-05", "2039-05"],
    ["23.10", "Mantic Minotaur", "mantic"],
    ["23.04", "Lunar Lobster", "lunar"],
    ["22.10", "Kinetic Kudu", "kinetic"],
    ["22.04", "Jammy Jellyfish", "jammy", "2027-05", "2032-05", "2037-05"],
    ["20.04", "Focal Fossa", "focal", "2025-05", "2030-05", "2035-05"],
    ["18.04", "Bionic Beaver", "bionic", "2023-05", "2028-05", "2033-05"],
    ["16.04", "Xenial Xerus", "xenial", "2021-04", "2026-05", "2031-05"],
    ["14.04", "Trusty Tahr", "trusty", "2019-04", "2024-05", "2029-05"],
  ];
  const LATEST_LTS = "26.04";
  const LTS = ["14.04", "16.04", "18.04", "20.04", "22.04", "24.04", "26.04"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  const today = new Date();
  const index = (month) => { const [y, m] = month.split("-").map(Number); return y * 12 + m - 1; };
  const now = today.getFullYear() * 12 + today.getMonth();
  const label = (month) => { const [y, m] = month.split("-").map(Number); return `${MONTHS[m - 1]} ${y}`; };

  /** Interim releases get nine months of updates. */
  function interimEnd(version) {
    const [y, m] = version.split(".").map(Number);
    const end = (2000 + y) * 12 + m - 1 + 9;
    return `${Math.floor(end / 12)}-${String((end % 12) + 1).padStart(2, "0")}`;
  }

  function read(text) {
    const field = (key) => (new RegExp(`^\\s*${key}\\s*=\\s*"?([^"\\n]*)"?`, "m").exec(text) || [])[1];
    const id = field("ID");
    const base = field("UBUNTU_CODENAME");
    const name = field("PRETTY_NAME") || field("NAME");
    if (id && id !== "ubuntu") {
      const on = RELEASES.find((r) => r[2] === base);
      return on ? { release: on, other: name } : { error: `This is ${name || id}, not Ubuntu, and the output names no Ubuntu release.` };
    }
    const number = /(?:^|[^\d.])(\d{2}\.(?:04|10))(?![\d])/.exec(text);
    if (number) {
      const known = RELEASES.find((r) => r[0] === number[1]);
      if (known) return { release: known };
      const [year, month] = number[1].split(".").map(Number);
      if ((year === 26 && month > 10) || year > 26) return { error: `Ubuntu ${number[1]} is not in this list. The newest one here is ${RELEASES[0][0]}.` };
      if (year < 12) return { error: `Ubuntu ${number[1]} lost its support many years ago. Install ${LATEST_LTS} fresh.` };
      if (number[1] === "12.04") return { release: [number[1], "", "", "2017-04", "2019-04", "2019-04"] };
      return { release: [number[1], "", ""] };
    }
    const word = RELEASES.find((r) => new RegExp(`\\b(${r[2]}|${r[1].split(" ")[0]})\\b`, "i").test(text));
    if (word) return { release: word };
    if (/\b\d\.\d+\.\d+(-\d+)?/.test(text)) return { error: "That looks like a kernel version. It doesn't tell you the Ubuntu release. Run cat /etc/os-release and paste its output." };
    return { error: "No Ubuntu version found. Paste the output of cat /etc/os-release, or type a number such as 24.04." };
  }

  function next(version, ended, other) {
    if (other) return "Upgrade with the tool of your own distribution, not with Ubuntu's.";
    if (version === LATEST_LTS) return "This is the newest LTS. Install updates and stay on it.";
    const path = LTS.slice(LTS.indexOf(version) + 1);
    if (LTS.includes(version)) {
      if (path.length === 1) return `When you are ready, go straight to ${LATEST_LTS}: sudo do-release-upgrade`;
      return `The upgrade tool moves one LTS at a time: ${[version, ...path].join(" → ")}. ${path.length > 2 ? "With that many steps, a fresh install of the newest LTS is less work." : "Back up first, then run sudo do-release-upgrade for each step."}`;
    }
    if (!ended) return "Plan to move to the next release before that month, because interim releases stop getting updates after nine months.";
    if (version === "25.10") return `Go to ${LATEST_LTS}: sudo do-release-upgrade`;
    return `Its packages have moved to Ubuntu's archive for old releases, so a normal upgrade can fail. A fresh install of ${LATEST_LTS} is the simple way.`;
  }

  function show(text) {
    const result = read(text);
    $("error").hidden = !result.error;
    $("result").hidden = !!result.error;
    if (result.error) return void ($("error").textContent = result.error);
    const [version, name, , std, pro, legacy] = result.release;
    const end = std || interimEnd(version);
    const ended = now > index(end);
    $("name").textContent = `${result.other ? `${result.other}, built on ` : ""}Ubuntu ${version}${std ? " LTS" : ""}${name ? `, ${name}` : ""}`;
    const left = index(end) - now;
    $("state").textContent = ended
      ? `Standard support ended in ${label(end)}.`
      : `Supported until ${label(end)}${left <= 12 ? `, ${left === 0 ? "this month" : `about ${left} month${left === 1 ? "" : "s"} from now`}` : ""}.`;
    $("state").classList.toggle("uv-old", ended);
    const extra = !std ? "" : now <= index(pro)
      ? `With Ubuntu Pro, security updates go on until ${label(pro)}. Pro is free for personal use on up to five machines.`
      : now <= index(legacy) ? `Only Ubuntu Pro with the paid Legacy add-on still covers it, until ${label(legacy)}.` : "No kind of support is left.";
    $("pro").hidden = !extra;
    $("pro").textContent = extra + (result.other ? " These are Ubuntu's dates. Your distribution sets its own." : "");
    $("next").textContent = next(version, ended, result.other);
  }

  const input = $("input");
  input.addEventListener("input", () => show(input.value));
  for (const button of box.querySelectorAll("[data-example]")) {
    button.addEventListener("click", () => { input.value = button.dataset.example; show(input.value); });
  }
  box.hidden = false;
  show(input.value);
})();

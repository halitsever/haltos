/* Says what an exit code means on Linux, a Mac or Windows. Nothing leaves the page. */
const SIGNALS = {
  1: ["SIGHUP", "Its terminal or SSH session closed", "Start long jobs in tmux or as a service, so they survive a lost connection."],
  2: ["SIGINT", "Someone pressed Ctrl+C", "Nothing is broken."],
  3: ["SIGQUIT", "Someone pressed Ctrl+\\", "Nothing is broken."],
  4: ["SIGILL", "The processor didn't know an instruction", "The program was probably built for a newer processor. Look for a build that fits yours."],
  5: ["SIGTRAP", "The program hit a breakpoint", "Some programs stop themselves this way after an internal error. Read its last lines."],
  6: ["SIGABRT", "The program gave up by itself", "It found a problem it couldn't go on with. The reason is usually in its last lines."],
  8: ["SIGFPE", "A forbidden calculation, usually a division by zero", "Look at the last input it worked on."],
  9: ["SIGKILL", "It was killed from outside", "Often the memory ran out. Check with: sudo dmesg | grep -i 'killed process'. In Docker: docker inspect -f '{{.State.OOMKilled}}' NAME. If that says false, someone or something stopped it, such as docker stop after its waiting time."],
  11: ["SIGSEGV", "It touched memory that isn't its own", "This is a bug in the program or in a library it loads. Update both, and look at what changed last."],
  13: ["SIGPIPE", "The program it was writing to had closed", "Normal in a pipe such as: command | head."],
  14: ["SIGALRM", "Its own timer ran out", "The program had set itself a time limit."],
  15: ["SIGTERM", "It was asked to stop", "Normal for docker stop, systemctl stop, kill and a shutdown."],
  24: ["SIGXCPU", "It used up its processor time", "Look at the limit with: ulimit -t."],
  25: ["SIGXFSZ", "A file grew past the allowed size", "Look at the limit with: ulimit -f."],
};
const LINUX = {
  0: ["It worked", "The program reported no error."],
  1: ["A general error", "The program itself chose this number, so the reason is in its output, in the lines before it stopped."],
  2: ["Wrong use, in many programs", "Bash returns it for a syntax error and ls for a missing file. Check the options and the file names."],
  124: ["The time limit was reached", "The timeout command returns this when it had to stop the program."],
  125: ["Docker couldn't start the container", "The error is in the docker command itself, such as an unknown option. The program inside never ran."],
  126: ["Found, but can't be run", "The file isn't executable or is a folder. Try: chmod +x FILE."],
  127: ["Command not found", "Check the spelling, then whether it is installed, then PATH. In Docker the image often doesn't have the program."],
  128: ["Not a signal", "Some programs use it for their own errors. Git does when it stops with fatal:."],
  203: ["systemd couldn't start the file", "Check the path in ExecStart, whether the file is executable, and the first line of a script."],
  255: ["The program ended with -1, or SSH failed", "Linux keeps only 0 to 255, so -1 becomes 255. The ssh command also returns it when the connection fails."],
};
const NT = {
  0x80000003: ["STATUS_BREAKPOINT", "The program hit a breakpoint", "Many programs stop themselves this way after an internal error. Look into their log."],
  0xc0000005: ["STATUS_ACCESS_VIOLATION", "It touched memory that isn't its own", "The program, a mod or a driver has a bug. Undo the last thing you added, then update the graphics driver."],
  0xc0000006: ["STATUS_IN_PAGE_ERROR", "Windows couldn't read part of the program from the disk", "Check the disk, the network drive or the USB stick it runs from."],
  0xc0000017: ["STATUS_NO_MEMORY", "Memory ran out", "Close other programs, or let Windows manage the size of the paging file."],
  0xc000001d: ["STATUS_ILLEGAL_INSTRUCTION", "The processor didn't know an instruction", "The program may need a newer processor than yours."],
  0xc0000022: ["STATUS_ACCESS_DENIED", "Windows refused access", "Check the rights on the program's folder and what your antivirus blocked."],
  0xc000007b: ["STATUS_INVALID_IMAGE_FORMAT", "A file is broken or of the wrong kind", "Often a 32-bit program finds a 64-bit DLL, or the other way round. Install the program again."],
  0xc0000094: ["STATUS_INTEGER_DIVIDE_BY_ZERO", "It divided by zero", "This is a bug in the program. Look for an update."],
  0xc00000fd: ["STATUS_STACK_OVERFLOW", "Its stack is full", "Usually code that calls itself without end. In a modded game, take out the mod you added last."],
  0xc0000135: ["STATUS_DLL_NOT_FOUND", "A DLL is missing", "Install what the program asks for, such as the Visual C++ or .NET runtime."],
  0xc0000139: ["STATUS_ENTRYPOINT_NOT_FOUND", "A DLL has the wrong version", "Install the program again, so that it brings the DLL it needs."],
  0xc000013a: ["STATUS_CONTROL_C_EXIT", "It was stopped with Ctrl+C or its window was closed", "Nothing is broken."],
  0xc0000142: ["STATUS_DLL_INIT_FAILED", "A DLL failed while starting", "Restart Windows, then install the program again."],
  0xc0000374: ["STATUS_HEAP_CORRUPTION", "Its memory was damaged", "A bug in the program, a mod or a library. The place where it stops is often not the place of the mistake."],
  0xc0000409: ["STATUS_STACK_BUFFER_OVERRUN", "It stopped itself at once", "The name is misleading: today it only means that the program ended itself on purpose after a serious error. Look into its log, then update the graphics driver."],
  0xc0000602: ["STATUS_FAIL_FAST_EXCEPTION", "It stopped itself at once", "The program found an error it couldn't go on with. Look into its log."],
  0xcfffffff: ["Not in Microsoft's list", "It stopped responding and was closed", "The program froze, and Windows or you closed it. Too little memory is one possible reason, not the only one."],
};

/** Finds the code in a number or in a whole line of output. */
function findCode(text) {
  const near = /(?:code|status|exited|returned)\D{0,12}?(-?\s?(?:0x[0-9a-f]{1,8}\b|\d+))/i.exec(text);
  const all = text.match(/(?<![\w.])-?(?:0x[0-9a-f]{1,8}\b|\d+)(?![\w.]*\w)/gi);
  const found = (near ? near[1] : all?.at(-1) ?? "").replace(/\s/g, "");
  if (!found) return null;
  const minus = found.startsWith("-");
  const value = Number(found.replace("-", "")) * (minus ? -1 : 1);
  return value >= -0x80000000 && value <= 0xffffffff ? value : null;
}

function explain(text, system) {
  const value = findCode(text);
  if (value === null) return null;
  const raw = value < 0 ? value + 0x100000000 : value;
  const signed = raw > 0x7fffffff ? raw - 0x100000000 : raw;
  const forms = raw > 255 && (system === "windows" || value < -31 || value >= -1) ? [signed, raw, `0x${raw.toString(16).toUpperCase().padStart(8, "0")}`].filter((x, i, a) => a.indexOf(x) === i) : [];
  const own = ["The program chose this number itself", "It has no fixed meaning. Look into the program's manual, or its last lines of output."];
  const say = (code, [title, next], name = "", note = "") => ({ code, title, next, name, note, forms });

  /* Python's subprocess writes signal 9 as -9. */
  if (system !== "windows" && value < -1 && SIGNALS[-value]) return say(value, SIGNALS[-value].slice(1), `${SIGNALS[-value][0]}, signal ${-value}`, `Python writes signals with a minus. A shell shows the same end as ${128 - value}.`);

  /* A number beyond 255 can't come from Linux or a Mac. */
  if (raw > 255 || system === "windows") {
    if (NT[raw]) return say(signed, NT[raw].slice(1), NT[raw][0]);
    /* People leave the minus out. */
    if (signed > 0 && NT[0x100000000 - signed]) { const r = explain(String(-signed), system); return { ...r, note: `We read it as -${signed}, the same code with its minus.` }; }
    if (raw === 0xffffffff) return say(-1, ["A general error", "The program ended with -1 and says no more than \"failed\". The reason is in its log."]);
    if (raw === 0) return say(0, LINUX[0]);
    if (raw === 1) return say(1, LINUX[1]);
    if (raw === 3) return say(3, ["Often: the program gave up by itself", "Programs in C and C++ end with 3 when they call abort(). Others use it for their own errors."]);
    if (raw === 1853227067) return say(raw, ["Probably the NVIDIA driver", "Update the graphics driver, or go back one version if the crashes began after an update. This is not a Windows code. In the five public crash reports we could check, the computer had an NVIDIA card."]);
    if (raw >= 0xc0000000 && raw < 0xd0000000) return say(signed, ["A Windows error that isn't in our list", "Search Microsoft's list for the number that starts with 0x."]);
    return say(signed, own);
  }
  if (LINUX[raw]) return say(raw, LINUX[raw]);
  let n = raw - 128;
  if (system === "mac" && n === 10) return say(raw, ["It touched memory that isn't there", "This is a bug in the program or in a library it loads."], "SIGBUS, signal 10");
  if (system === "linux" && n === 7) return say(raw, ["It touched memory that isn't there", "This is a bug, a file that shrank while in use, or a full /dev/shm in Docker."], "SIGBUS, signal 7");
  if (SIGNALS[n]) return say(raw, SIGNALS[n].slice(1), `${SIGNALS[n][0]}, signal ${n}`);
  if (system === "linux" && n === 31) return say(raw, ["It asked the system for something forbidden", "A sandbox such as seccomp stopped it."], "SIGSYS, signal 31");
  return say(raw, own);
}

if (typeof module !== "undefined") module.exports = { explain, findCode };

if (typeof document !== "undefined") (() => {
  const box = document.getElementById("exitcode");
  if (!box) return;
  const input = box.querySelector("[data-code]"), out = box.querySelector("[data-out]");
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls ?? "" });
  function draw() {
    if (!input.value.trim()) return out.replaceChildren();
    const r = explain(input.value, box.querySelector("[data-system]:checked").value);
    if (!r) return out.replaceChildren(el("p", "There is no exit code in this text.", "ct-error"));
    out.replaceChildren(...[el("p", `${r.code}: ${r.title}`, "uv-name uv-state"), el("p", r.next), r.note && el("p", r.note), r.name && el("p", `Name: ${r.name}`), r.forms.length && el("p", `The same code in other places: ${r.forms.join(", ")}`)].filter(Boolean));
  }
  input.addEventListener("input", draw);
  for (const s of box.querySelectorAll("[data-system]")) s.addEventListener("change", draw);
  for (const b of box.querySelectorAll("[data-example]")) b.addEventListener("click", () => {
    input.value = b.dataset.example;
    box.querySelector(`[data-system][value=${b.dataset.on}]`).checked = true;
    draw();
  });
  box.hidden = false;
  draw();
})();

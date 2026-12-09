// Von Neumann Architecture Simulator: content/computer-science/von-neumann-architecture.html

// Exam question 1: check the cycle diagram answers
document.getElementById("q1-check").addEventListener("click", () => {
  const a = document.getElementById("q1a").value;
  const b = document.getElementById("q1b").value;
  const fb = document.getElementById("q1-feedback");
  if (!a || !b) {
    fb.textContent = "Choose an answer for both (a) and (b).";
    fb.className = "feedback wrong";
  } else if (a === "Decode" && b === "Execute") {
    fb.textContent = "Correct! Fetch, then Decode, then Execute.";
    fb.className = "feedback right";
  } else {
    const right = (a === "Decode") + (b === "Execute");
    fb.textContent = `${right} out of 2 correct. Watch the cycle diagram in the simulator and try again.`;
    fb.className = "feedback wrong";
  }
});

(() => {
  "use strict";

  // ---------------- Programs (address: contents) ----------------
  const PROGRAMS = {
    memadd: {
      name: "Add two numbers stored in memory",
      desc: "Adds the numbers in addresses 10 and 11, stores the answer in address 12 and outputs it.",
      mem: { 0: "LDA 10", 1: "ADD 11", 2: "STA 12", 3: "OUT", 4: "HLT", 10: "7", 11: "5" }
    },
    inadd: {
      name: "Add two inputs",
      desc: "Asks for two numbers, adds them and outputs the total.",
      mem: { 0: "INP", 1: "STA 15", 2: "INP", 3: "ADD 15", 4: "OUT", 5: "HLT" }
    },
    countdown: {
      name: "Countdown (uses a loop)",
      desc: "Asks for a positive number and counts down to 0. Uses a loop.",
      mem: { 0: "INP", 1: "OUT", 2: "SUB 15", 3: "BRZ 5", 4: "BRA 1", 5: "OUT", 6: "HLT", 15: "1" }
    },
    larger: {
      name: "Output the larger of two inputs",
      desc: "Asks for two numbers and outputs the larger one.",
      mem: { 0: "INP", 1: "STA 14", 2: "INP", 3: "STA 15", 4: "SUB 14", 5: "BRP 8", 6: "LDA 14", 7: "BRA 9", 8: "LDA 15", 9: "OUT", 10: "HLT" }
    },
    blank: {
      name: "Blank memory (write your own)",
      desc: "Memory is empty. Click the cells to type in your own program.",
      mem: {}
    }
  };

  const MEM_SIZE = 16;
  const SPEEDS = [1700, 1150, 750, 420, 180];
  const STEP_LIMIT = 200;   // pause Run after this many instructions
  const WITH_ADDR = ["LDA", "ADD", "SUB", "STA", "BRA", "BRZ", "BRP"];
  const NO_ADDR = ["INP", "OUT", "HLT"];

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const val = x => (typeof x === "function" ? x() : x);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------------- State ----------------
  // A memory cell is either an instruction {ins: "LDA", addr: 10} or data {num: 7}
  let mem, reg, prevReg, queue, halted, running, busy, waiting, resumeMode;
  let inputQueue, outputs, cycle, cuText, aluText, errorMsg, pending;
  let setupMem, edited;   // memory as set up before running (with the student's edits)
  let started, limitAt, cellError;

  const stage = $("stage");
  const token = $("token");
  const programSel = $("program");

  // ---------------- Instructions ----------------
  function parseCell(text) {
    const t = text.trim().toUpperCase().replace(/\s+/g, " ");
    if (t === "") return { num: 0 };
    if (/^-?\d+$/.test(t)) {
      const n = parseInt(t, 10);
      return n >= -999 && n <= 999 ? { num: n } : null;
    }
    if (NO_ADDR.includes(t)) return { ins: t, addr: null };
    const m = t.match(/^([A-Z]{3}) (\d+)$/);
    if (m && WITH_ADDR.includes(m[1])) {
      const a = parseInt(m[2], 10);
      return a < MEM_SIZE ? { ins: m[1], addr: a } : null;
    }
    return null;
  }

  function cellProblem(text) {
    const t = text.trim().toUpperCase().replace(/\s+/g, " ");
    const word = t.split(" ")[0];
    if (/^-?\d+$/.test(t)) return "numbers must be whole numbers from -999 to 999";
    if (/^[A-Z]{3} \d+$/.test(t) && WITH_ADDR.includes(word)) return `memory only has addresses 0 to ${MEM_SIZE - 1}`;
    if (WITH_ADDR.includes(t)) return `${t} needs an address after it, such as <code>${t} 10</code>`;
    if (NO_ADDR.includes(word)) return `${word} does not take an address. Type just <code>${word}</code>`;
    return "it is not an instruction or a number. Use an instruction from the <b>Instruction set</b>, such as <code>LDA 10</code>, or a whole number from -999 to 999";
  }

  const show = c => (c.ins ? (c.addr === null ? c.ins : `${c.ins} ${c.addr}`) : String(c.num));

  function meaning(c) {
    const a = c.addr;
    return {
      LDA: `load the number from address ${a} into the accumulator`,
      ADD: `add the number at address ${a} to the accumulator`,
      SUB: `subtract the number at address ${a} from the accumulator`,
      STA: `store the accumulator in address ${a}`,
      BRA: `jump to address ${a}`,
      BRZ: `jump to address ${a} if the accumulator is zero`,
      BRP: `jump to address ${a} if the accumulator is zero or more`,
      INP: "get a number from the input device",
      OUT: "send the accumulator to the output device",
      HLT: "stop the program"
    }[c.ins];
  }

  function fail(msg) { halted = true; errorMsg = msg; return "error"; }

  // ---------------- Steps ----------------
  // Each step: phase, hl (parts to highlight), act() (changes state),
  // move {from, to, via, label} (token animation), text (explanation), short (log entry)

  function fetchSteps() {
    let addr = 0;
    return [
      {
        phase: "fetch",
        short: () => `Ask memory for address ${addr}`,
        hl: () => ["cu", "reg-PC", "bus", "cell-" + addr],
        act() {
          if (reg.PC >= MEM_SIZE) return fail("The program counter has gone past the last memory address. The program needs a HLT instruction.");
          addr = reg.PC;
          cuText = "Fetching";
        },
        move: () => ({ from: "reg-PC", to: "cell-" + addr, via: "bus-down", label: addr }),
        text: () => `<b>Fetch:</b> the program counter says the next instruction is at address <b>${addr}</b>. The Control Unit asks memory for it.`
      },
      {
        phase: "fetch",
        short: () => `Instruction ${reg.CIR} arrives`,
        hl: () => ["cell-" + addr, "bus", "reg-CIR", "reg-PC"],
        act() {
          reg.CIR = show(mem[addr]);
          reg.PC = addr + 1;
        },
        move: () => ({ from: "cell-" + addr, to: "reg-CIR", via: "bus-up", label: reg.CIR }),
        text: () => `<b>${reg.CIR}</b> travels along the bus into the CPU. The program counter goes up to <b>${reg.PC}</b>, ready for next time.`
      },
      {
        phase: "decode",
        short: () => `Decode ${reg.CIR}`,
        hl: ["reg-CIR", "cu"],
        act() {
          const c = mem[addr];
          if (!c.ins) {
            cuText = `${c.num} is not an instruction`;
            return fail(`<b>Decode:</b> the CPU tried to run <b>${c.num}</b> as an instruction, but it is data. Instructions and data share the same memory, so the CPU cannot tell them apart.`);
          }
          cuText = `${show(c)}: ${meaning(c)}`;
          queue.push(...executeSteps(c));
        },
        move: { from: "reg-CIR", to: "cu", label: () => reg.CIR },
        text: () => `<b>Decode:</b> the Control Unit works out what <b>${reg.CIR}</b> means: ${meaning(mem[addr]) || ""}.`
      }
    ];
  }

  function readNumber(a) {
    const c = mem[a];
    if (c.ins) { fail(`Address ${a} holds an instruction (${show(c)}), not a number.`); return null; }
    return c.num;
  }

  function executeSteps(c) {
    const a = c.addr;
    switch (c.ins) {
      case "LDA":
        return [{
          phase: "execute",
          short: () => `Load ${reg.ACC} from address ${a}`,
          hl: ["cu", "cell-" + a, "bus", "reg-ACC"],
          act() { const n = readNumber(a); if (n === null) return "error"; reg.ACC = n; },
          move: { from: "cell-" + a, to: "reg-ACC", via: "bus-up", label: () => reg.ACC },
          text: () => `<b>Execute:</b> the number at address ${a} (<b>${reg.ACC}</b>) travels along the bus into the accumulator.`
        }];

      case "ADD":
      case "SUB": {
        const sym = c.ins === "ADD" ? "+" : "-";
        let before = 0, n = 0;
        return [
          {
            phase: "execute",
            short: () => `Get ${n} from address ${a}`,
            hl: ["cu", "cell-" + a, "bus", "alu"],
            act() { n = readNumber(a); if (n === null) return "error"; },
            move: { from: "cell-" + a, to: "alu", via: "bus-up", label: () => n },
            text: () => `<b>Execute:</b> the number at address ${a} (<b>${n}</b>) travels along the bus to the ALU.`
          },
          {
            phase: "execute",
            short: () => `ALU: ${before} ${sym} ${n} = ${reg.ACC}`,
            hl: ["alu", "reg-ACC"],
            act() {
              before = reg.ACC;
              reg.ACC = c.ins === "ADD" ? before + n : before - n;
              aluText = `${before} ${sym} ${n} = ${reg.ACC}`;
            },
            move: { from: "alu", to: "reg-ACC", label: () => reg.ACC },
            text: () => `The ALU works out <b>${before} ${sym} ${n} = ${reg.ACC}</b>. The answer goes into the accumulator.`
          }
        ];
      }

      case "STA":
        return [{
          phase: "execute",
          short: () => `Store ${reg.ACC} in address ${a}`,
          hl: ["cu", "reg-ACC", "bus", "cell-" + a],
          act() { pending = reg.ACC; },
          move: { from: "reg-ACC", to: "cell-" + a, via: "bus-down", label: () => reg.ACC },
          after() { mem[a] = { num: pending }; },
          text: () => `<b>Execute:</b> the accumulator's value (<b>${reg.ACC}</b>) travels along the bus and is stored in address <b>${a}</b>.`
        }];

      case "INP":
        return [{
          phase: "execute",
          short: () => `Input ${reg.ACC}`,
          hl: ["input-dev", "reg-ACC", "cu"],
          act() {
            if (!inputQueue.length) return "wait";
            reg.ACC = inputQueue.shift();
          },
          move: { from: "input-dev", to: "reg-ACC", label: () => reg.ACC },
          text: () => `<b>Execute:</b> the number <b>${reg.ACC}</b> comes from the input device into the accumulator.`
        }];

      case "OUT":
        return [{
          phase: "execute",
          short: () => `Output ${reg.ACC}`,
          hl: ["reg-ACC", "output-dev", "cu"],
          act() {},
          move: { from: "reg-ACC", to: "output-dev", label: () => reg.ACC },
          after() { outputs.push(reg.ACC); },
          text: () => `<b>Execute:</b> the accumulator's value (<b>${reg.ACC}</b>) is sent to the output device.`
        }];

      case "BRA":
        return [{
          phase: "execute",
          short: `Jump to ${a}`,
          hl: ["cu", "reg-PC"],
          act() { reg.PC = a; },
          move: { from: "cu", to: "reg-PC", label: a },
          text: `<b>Execute:</b> the program counter is set to <b>${a}</b>, so the next instruction comes from address ${a}. This is how loops work.`
        }];

      case "BRZ":
      case "BRP": {
        let taken = false;
        const question = c.ins === "BRZ" ? "zero" : "zero or more";
        return [{
          phase: "execute",
          short: () => (taken ? `${reg.ACC} is ${question}: jump to ${a}` : `Not ${question}: no jump`),
          hl: () => (taken ? ["alu", "reg-ACC", "reg-PC"] : ["alu", "reg-ACC"]),
          act() {
            taken = c.ins === "BRZ" ? reg.ACC === 0 : reg.ACC >= 0;
            aluText = `Is ${reg.ACC} ${question}? ${taken ? "Yes" : "No"}`;
            if (taken) reg.PC = a;
          },
          move: () => (taken ? { from: "alu", to: "reg-PC", label: a } : null),
          text: () => taken
            ? `<b>Execute:</b> the ALU checks: is <b>${reg.ACC}</b> ${question}? <b>Yes</b>, so the CPU jumps to address ${a}.`
            : `<b>Execute:</b> the ALU checks: is <b>${reg.ACC}</b> ${question}? <b>No</b>, so the CPU carries on to the next instruction.`
        }];
      }

      case "HLT":
        return [{
          phase: "execute",
          short: "Stop",
          hl: ["cu"],
          act() { halted = true; cuText = "Stopped"; },
          move: null,
          kind: "done",
          after() { log("", `Program stopped. Output: ${outputs.length ? outputs.join(", ") : "none"}`, "end"); },
          text: () => `<b>HLT:</b> the program stops after ${cycle} instruction${cycle === 1 ? "" : "s"}. ` +
            (outputs.length ? `The output device shows <b>${outputs.join(", ")}</b>. ` : "Nothing was sent to the output device. ") +
            "Press <b>Reset</b> to run it again, or <b>Reload example</b> to go back to the original program."
        }];
    }
    return [];
  }

  // ---------------- Rendering ----------------
  function buildMemory() {
    const grid = $("mem-grid");
    grid.innerHTML = "";
    for (let i = 0; i < MEM_SIZE; i++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.id = "cell-" + i;
      cell.innerHTML = `<span class="addr">${i}</span><input type="text" aria-label="Memory address ${i}" spellcheck="false" autocomplete="off">`;
      const input = cell.querySelector("input");
      input.addEventListener("change", () => {
        const c = parseCell(input.value);
        if (c === null) {
          cellError = `Address ${i}: <code>${esc(input.value.trim())}</code> was not saved because ${cellProblem(input.value)}.`;
          input.classList.add("bad");
          setTimeout(() => input.classList.remove("bad"), 900);
        } else {
          mem[i] = c;
          setupMem[i] = { ...c };
          edited = true;
          cellError = null;
        }
        renderMemory(true);
        renderMsgs();
      });
      input.addEventListener("keydown", e => {
        // Enter saves and moves to the next cell; up and down arrows move a row.
        const go = { Enter: 1, ArrowDown: 8, ArrowUp: -8 }[e.key];
        if (!go) return;
        e.preventDefault();
        const next = $("cell-" + (i + go));
        if (next) next.querySelector("input").focus(); else input.blur();
      });
      grid.appendChild(cell);
    }
  }

  function renderMemory(force) {
    for (let i = 0; i < MEM_SIZE; i++) {
      const cell = $("cell-" + i);
      const input = cell.querySelector("input");
      if (force || document.activeElement !== input) input.value = show(mem[i]);
      input.classList.toggle("ins", !!mem[i].ins);
      cell.title = mem[i].ins ? `Instruction: ${meaning(mem[i])}` : "Data";
      const here = reg.PC === i && !halted;
      cell.classList.toggle("pc-here", here);
      let tag = cell.querySelector(".pc-tag");
      if (here && !tag) {
        tag = document.createElement("span");
        tag.className = "pc-tag";
        tag.textContent = "PC";
        cell.appendChild(tag);
      } else if (!here && tag) {
        tag.remove();
      }
    }
  }

  function renderRegisters() {
    for (const r of Object.keys(reg)) {
      $("v-" + r).textContent = reg[r];
      if (prevReg && prevReg[r] !== reg[r]) {
        const el = $("reg-" + r);
        el.classList.remove("flash");
        void el.offsetWidth;
        el.classList.add("flash");
      }
    }
    prevReg = { ...reg };
  }

  function renderMsgs() {
    const msgs = [];
    if (cellError) msgs.push(`<li class="err">${cellError}</li>`);
    const ins = setupMem.filter(c => c.ins);
    if (!ins.length) msgs.push(`<li class="warn">Memory has no instructions yet. Click address 0 and type the first instruction of your program.</li>`);
    else if (!ins.some(c => c.ins === "HLT")) msgs.push(`<li class="warn">There is no <code>HLT</code> instruction. Without one, the CPU will carry on past the end of your program.</li>`);
    $("mem-msgs").innerHTML = msgs.join("");
  }

  function renderUnits() {
    $("cu-text").textContent = cuText;
    $("alu-text").textContent = aluText;
  }

  function renderIO() {
    $("in-queue").textContent = inputQueue.length ? "Queued: " + inputQueue.join(", ") : "Nothing queued";
    const screen = $("screen");
    screen.replaceChildren(...outputs.map(o => { const d = document.createElement("div"); d.textContent = o; return d; }));
    screen.scrollTop = screen.scrollHeight;
  }

  function renderAll() {
    renderRegisters();
    renderMemory();
    renderUnits();
    renderIO();
    updateButtons();
  }

  function updateButtons() {
    const locked = busy || running;
    $("btn-step").disabled = locked || halted;
    $("btn-instr").disabled = locked || halted;
    $("btn-run").disabled = halted || (busy && !running);
    $("btn-run").textContent = running ? "Pause" : "Run";
    programSel.disabled = running;
    document.querySelectorAll("#mem-grid input").forEach(i => { i.disabled = locked || started; });
    $("diagram-card").classList.toggle("locked", started);
    $("mem-hint").innerHTML = started
      ? "The program has started, so only the CPU can change memory now. Press <b>Reset</b> to change memory."
      : "Click a memory cell to change it. Type an instruction (for example <code>LDA 10</code> or <code>OUT</code>) or a number, then press Enter to move to the next cell.";
  }

  function highlight(ids) {
    document.querySelectorAll(".vn .active").forEach(el => el.classList.remove("active"));
    (ids || []).forEach(id => { const el = $(id); if (el) el.classList.add("active"); });
  }

  function setPhase(p) {
    ["fetch", "decode", "execute"].forEach(name => $("phase-" + name).classList.toggle("on", name === p));
  }

  function explain(html, kind) {
    const el = $("explain");
    el.innerHTML = html;
    el.className = "explain" + (kind ? " " + kind : "");
  }

  function log(phase, text, cls) {
    const li = document.createElement("li");
    if (cls) li.className = cls;
    li.innerHTML = phase ? `<span class="ph">${phase}</span>${text}` : text;
    const ol = $("log");
    ol.appendChild(li);
    while (ol.children.length > 600) ol.removeChild(ol.firstChild);
    ol.scrollTop = ol.scrollHeight;
  }

  // ---------------- Animation ----------------
  function animMs() { return reducedMotion ? 60 : SPEEDS[$("speed").value - 1]; }
  function pauseMs() { return SPEEDS[$("speed").value - 1]; }

  function centre(id) {
    const r = $(id).getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2 };
  }

  async function animateToken(from, to, via, label) {
    const pts = [centre(from)];
    if (via) pts.push(centre(via));
    pts.push(centre(to));
    token.textContent = label;
    token.style.display = "block";
    const w = token.offsetWidth, h = token.offsetHeight;
    const frames = pts.map(p => ({ transform: `translate(${p.x - w / 2}px, ${p.y - h / 2}px)` }));
    const ms = animMs();
    const anim = token.animate(frames, { duration: ms, easing: "ease-in-out", fill: "forwards" });
    // The timeout stops the simulator stalling if the browser pauses animations (e.g. a background tab)
    try { await Promise.race([anim.finished, sleep(ms + 150)]); } catch (e) { /* cancelled by reset */ }
    anim.cancel();
    token.style.display = "none";
  }

  // ---------------- Execution ----------------
  async function step() {
    if (busy || halted) return false;
    if (!started) { started = true; cellError = null; renderMsgs(); updateButtons(); }
    if (!queue.length) {
      queue = fetchSteps();
      cycle++;
      log("", `Instruction ${cycle}`, "cyc");
    }
    const s = queue[0];
    const result = s.act ? s.act() : undefined;

    if (result === "wait") {
      waiting = true;
      setPhase(s.phase);
      highlight(["input-dev"]);
      cuText = "Waiting for input";
      renderUnits();
      explain("The CPU is <b>waiting for input</b>. Type a number into the input device and press <b>Enter</b>.", "wait");
      $("in-val").focus();
      updateButtons();
      return false;
    }

    queue.shift();

    if (result === "error") {
      setPhase(s.phase);
      highlight(["cu"]);
      explain(errorMsg, "error");
      log(s.phase, "Error: CPU stopped");
      renderAll();
      return false;
    }

    setPhase(s.phase);
    highlight(val(s.hl));
    renderUnits();
    explain(val(s.text), s.kind);
    log(s.phase, val(s.short));

    busy = true;
    updateButtons();
    const mv = val(s.move);
    if (mv) await animateToken(val(mv.from), val(mv.to), mv.via, val(mv.label));
    if (s.after) s.after();
    busy = false;
    renderAll();
    return !halted;
  }

  async function run() {
    if (running) { running = false; updateButtons(); return; }
    running = true;
    updateButtons();
    while (running) {
      const ok = await step();
      if (!ok) { if (waiting) resumeMode = "run"; break; }
      if (!queue.length && cycle >= limitAt) {
        limitAt += STEP_LIMIT;
        explain(`The CPU has carried out ${cycle} instructions and the program still hasn't stopped. It might be in a loop that never ends. ` +
          "Press <b>Run</b> to let it carry on, or <b>Reset</b> to start again.", "error");
        break;
      }
      await sleep(pauseMs() * 0.5);
    }
    running = false;
    updateButtons();
  }

  async function stepInstruction() {
    running = true;
    updateButtons();
    let ok;
    do {
      ok = await step();
      if (ok && queue.length) await sleep(pauseMs() * 0.3);
    } while (ok && queue.length && running);
    if (!ok && waiting) resumeMode = "instr";
    running = false;
    updateButtons();
  }

  function submitInput() {
    const field = $("in-val");
    const raw = field.value.trim();
    if (!/^-?\d+$/.test(raw)) { field.focus(); return; }
    inputQueue.push(Math.max(-999, Math.min(999, parseInt(raw, 10))));
    field.value = "";
    renderIO();
    if (waiting && !busy) {
      waiting = false;
      const mode = resumeMode;
      resumeMode = null;
      if (mode === "run") run();
      else if (mode === "instr") stepInstruction();
      else step();
    }
  }

  function reload() {
    // Put memory back to the example exactly as it was loaded.
    const p = PROGRAMS[programSel.value];
    setupMem = Array.from({ length: MEM_SIZE }, (_, i) => (p.mem[i] ? parseCell(p.mem[i]) : { num: 0 }));
    edited = false;
    reset();
  }

  function reset() {
    // Go back to the start of the run, keeping the student's edits to memory.
    running = false;
    token.getAnimations().forEach(a => a.cancel());
    token.style.display = "none";
    const p = PROGRAMS[programSel.value];
    mem = setupMem.map(c => ({ ...c }));
    reg = { PC: 0, CIR: "", ACC: 0 };
    prevReg = null;
    queue = [];
    halted = false; busy = false; waiting = false; resumeMode = null;
    started = false; limitAt = STEP_LIMIT; cellError = null;
    inputQueue = []; outputs = []; cycle = 0;
    cuText = "Ready"; aluText = "Idle"; errorMsg = "";
    $("prog-desc").textContent = p.desc;
    $("log").innerHTML = "";
    setPhase(null);
    highlight([]);
    explain("Press <b>Step</b> to go one step at a time, or <b>Run</b> to run the whole program.");
    renderMemory(true);
    renderMsgs();
    renderAll();
  }

  // ---------------- Wiring ----------------
  for (const [key, p] of Object.entries(PROGRAMS)) {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = p.name;
    programSel.appendChild(opt);
  }
  programSel.addEventListener("change", reload);
  $("btn-step").addEventListener("click", () => { resumeMode = null; step(); });
  $("btn-instr").addEventListener("click", stepInstruction);
  $("btn-run").addEventListener("click", run);
  $("btn-reset").addEventListener("click", reset);
  $("btn-reload").addEventListener("click", () => {
    if (edited && !confirm("Reload the example? Your changes to memory will be lost.")) return;
    reload();
  });
  $("in-btn").addEventListener("click", submitInput);
  $("in-val").addEventListener("keydown", e => { if (e.key === "Enter") submitInput(); });

  buildMemory();
  reload();
})();

// Turing Machine Simulator: content/computer-science/turing-machine.html

// Exam question 6: check the output
document.getElementById("q6-check").addEventListener("click", () => {
  const raw = document.getElementById("q6-input").value.toUpperCase().replace(/[^01B]/g, "");
  const fb = document.getElementById("q6-feedback");
  if (!raw) {
    fb.textContent = "Type the symbols left on the tape.";
    fb.className = "feedback wrong";
  } else if (raw === "BB1111BB") {
    fb.textContent = "Correct! There are now four 1s.";
    fb.className = "feedback right";
  } else if (raw.replace(/B/g, "") === "1111") {
    fb.textContent = "Right number of 1s! Include the blanks, so the answer is 8 symbols long.";
    fb.className = "feedback wrong";
  } else {
    fb.textContent = "Not quite. Load Unary increment and step through it to see why.";
    fb.className = "feedback wrong";
  }
});

(() => {
  "use strict";

  // ---------------- Example machines ----------------
  const EXAMPLES = {
    increment: {
      name: "Unary increment",
      desc: "Adds 1 to a number written in unary, where 3 is written 111. The head starts on the blank just before the number. It should end with BB1111BB on the tape.",
      tape: "BB111BBB", head: 1, start: "S0", halt: "S2",
      rules: [["S0", "B", "B", "R", "S1"], ["S1", "1", "1", "R", "S1"], ["S1", "B", "1", "R", "S2"]]
    },
    binary: {
      name: "Binary input 0110",
      desc: "A machine that works on a binary number. The head starts on the left-most digit of 0110 and always moves right. Before you run it, trace it on paper: what is on the tape when it halts in S3, and what has the machine done to the number?",
      tape: "0110B", head: 0, start: "S0", halt: "S3",
      layout: { S0: { x: 150, y: 210 }, S1: { x: 380, y: 120 }, S2: { x: 380, y: 300 }, S3: { x: 610, y: 210 } },
      rules: [
        ["S0", "1", "0", "R", "S1"], ["S0", "0", "0", "R", "S2"],
        ["S1", "1", "1", "R", "S1"], ["S1", "0", "1", "R", "S2"], ["S1", "B", "B", "R", "S3"],
        ["S2", "0", "0", "R", "S2"], ["S2", "1", "0", "R", "S1"], ["S2", "B", "B", "R", "S3"]
      ]
    },
    blank: {
      name: "Blank machine (build your own)",
      desc: "An empty tape and no rules. Put an input on the tape, then build your machine on the state transition diagram (add states, then arrows between them) or in the table. Choose the start and halting states, then run it.",
      tape: "", head: 0, start: "S0", halt: "",
      rules: []
    }
  };

  const VIEW = 13;          // tape cells shown at once
  const CW = 48;            // cell width in px (matches --cw)
  const STEP_LIMIT = 500;   // pause Run after this many transitions
  const SPEEDS = [1500, 950, 550, 240, 60];
  const CYCLE = ["B", "0", "1"];
  const PHASES = ["read", "write", "move", "update"];

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const symWord = s => (s === "B" ? "a blank (B)" : `a <b>${s}</b>`);
  const dirWord = d => (d === "L" ? "left" : "right");

  // ---------------- State ----------------
  let cfg = null;          // the machine as set up: tape string, head, start, halt, rules
  let sim = null;          // the running machine
  let viewStart = -1;      // index of the left-most tape cell shown
  let running = false;
  let timer = null;
  let limitAt = STEP_LIMIT;
  let hasErrors = false;
  let edited = false;      // the student has changed the example since it was loaded

  // Diagram builder
  let tool = "move";       // move | state | arrow
  let lastPos = {};        // where each state was last drawn
  let dragging = false;    // a state is being dragged
  let drag = null;         // the pointer gesture in progress
  let arrowFrom = null;    // first state clicked when adding an arrow
  let popup = null;        // { kind: "state", s } or { kind: "edge", from, to }

  // ---------------- Helpers ----------------
  const haltSet = () => new Set(cfg.halt.split(/[\s,]+/).map(s => s.trim().toUpperCase()).filter(Boolean));
  const nameOK = s => /^[A-Z0-9_]{1,6}$/.test(s);
  const cellOf = (map, i) => map.get(i) || "B";

  function stateList() {
    const out = [];
    const add = s => { if (s && !out.includes(s)) out.push(s); };
    add(cfg.start);
    cfg.rules.forEach(r => { add(r.state); add(r.next); });
    cfg.extra.forEach(add);   // states added on the diagram that have no rules yet
    haltSet().forEach(add);
    return out;
  }

  function newSim() {
    const tape = new Map();
    [...cfg.tape].forEach((c, i) => { if (c !== "B") tape.set(i, c); });
    const s = {
      tape, head: cfg.head, state: cfg.start, steps: 0, phase: 0, rule: null, readSym: null,
      halted: false, haltKind: null, started: false, flashIdx: null, lastPhase: null,
      minV: Math.min(0, cfg.head), maxV: Math.max(cfg.tape.length - 1, cfg.head), history: []
    };
    s.history.push({ state: s.state, head: s.head, cells: new Map(tape) });
    return s;
  }

  function outputString() {
    let out = "";
    for (let i = sim.minV; i <= sim.maxV; i++) out += cellOf(sim.tape, i);
    return out;
  }

  // ---------------- Validation ----------------
  function validate() {
    const errs = [], warns = [], bad = new Set(), seen = new Map();
    if (!nameOK(cfg.start)) errs.push("Give the start state a name, such as S0.");
    haltSet().forEach(h => { if (!nameOK(h)) errs.push(`"${esc(h)}" is not a valid state name. Use up to 6 letters or numbers, such as S2.`); });
    cfg.rules.forEach((r, i) => {
      if (!nameOK(r.state) || !nameOK(r.next)) {
        bad.add(i);
        errs.push(`Rule ${i + 1}: fill in the current state and next state. Use up to 6 letters or numbers, such as S1.`);
        return;
      }
      const key = r.state + "|" + r.read;
      if (seen.has(key)) {
        bad.add(i); bad.add(seen.get(key));
        errs.push(`Rules ${seen.get(key) + 1} and ${i + 1} both say what to do in state ${esc(r.state)} when reading ${r.read}. A Turing machine needs exactly one rule for each (state, symbol) pair, so it always knows what to do.`);
      } else seen.set(key, i);
    });
    const halts = haltSet();
    cfg.rules.forEach((r, i) => {
      if (halts.has(r.state)) warns.push(`Rule ${i + 1} starts from ${esc(r.state)}, which is a halting state. The machine stops as soon as it reaches a halting state, so this rule will never be used.`);
    });
    if (halts.size === 0) warns.push("There is no halting state yet. The machine can only stop if there is no rule for what it reads.");
    if (cfg.rules.length === 0) warns.push("There are no rules yet. Press <b>+ Add rule</b> to add one.");
    return { errs, warns, bad };
  }

  function renderValidation() {
    const v = validate();
    hasErrors = v.errs.length > 0;
    $("table-msgs").innerHTML =
      [...new Set(v.errs)].map(m => `<li class="err">${m}</li>`).join("") +
      v.warns.map(m => `<li class="warn">${m}</li>`).join("");
    [...$("tt-body").querySelectorAll("tr[data-i]")].forEach(tr => tr.classList.toggle("bad", v.bad.has(+tr.dataset.i)));
  }

  // ---------------- Tape ----------------
  function ensureIndex(i) {
    // Grow the input string so that cell i is part of it; returns i after any shift.
    if (i < 0) {
      const pad = -i;
      cfg.tape = "B".repeat(pad) + cfg.tape;
      cfg.head += pad;
      viewStart += pad;
      i = 0;
    }
    if (i >= cfg.tape.length) cfg.tape += "B".repeat(i - cfg.tape.length + 1);
    return i;
  }

  function editCell(i, sym) {
    i = ensureIndex(i);
    const cur = cfg.tape[i];
    const nxt = sym || CYCLE[(CYCLE.indexOf(cur) + 1) % CYCLE.length];
    cfg.tape = cfg.tape.slice(0, i) + nxt + cfg.tape.slice(i + 1);
    syncTapeInputs();
    configChanged();
    return i;
  }

  function placeHead(i) {
    i = ensureIndex(i);
    cfg.head = i;
    syncTapeInputs();
    configChanged();
  }

  function syncTapeInputs() {
    $("tape-input").value = cfg.tape;
    $("head-input").value = cfg.head;
  }

  function centreView() {
    viewStart = Math.min(-1, cfg.head - 1);
    if (cfg.head > viewStart + VIEW - 2) viewStart = cfg.head - VIEW + 2;
  }

  function keepHeadVisible() {
    if (sim.head < viewStart + 1) viewStart = sim.head - 1;
    if (sim.head > viewStart + VIEW - 2) viewStart = sim.head - VIEW + 2;
  }

  function renderTape() {
    const locked = sim.started;
    const tape = $("tape"), row = $("head-row");
    let cells = `<div class="col"><span class="idx"></span><div class="tcell ell">&hellip;</div></div>`;
    let slots = `<div class="slot" aria-hidden="true"></div>`;
    for (let k = 0; k < VIEW; k++) {
      const i = viewStart + k;
      const s = cellOf(sim.tape, i);
      const cls = ["tcell"];
      if (k === 0) cls.push("first");
      if (s === "B") cls.push("blank");
      if (i === sim.head && sim.phase === 1 && !sim.halted) cls.push("reading");
      if (i === sim.flashIdx) cls.push("flash");
      cells += `<div class="col"><span class="idx">${i}</span><button type="button" class="${cls.join(" ")}" data-i="${i}" ${locked ? "disabled" : ""} aria-label="Cell ${i}: ${s === "B" ? "blank" : s}">${s}</button></div>`;
      slots += `<button type="button" class="slot" data-i="${i}" ${locked ? "disabled" : ""} aria-label="Put the head on cell ${i}"></button>`;
    }
    cells += `<div class="col"><span class="idx"></span><div class="tcell ell">&hellip;</div></div>`;
    tape.innerHTML = cells;
    row.innerHTML = slots;
    sim.flashIdx = null;

    const head = $("head");
    const k = sim.head - viewStart;
    if (k >= 0 && k < VIEW) {
      head.style.display = "";
      head.style.left = (k + 1) * CW + "px";
    } else head.style.display = "none";
    $("tape-state").textContent = sim.state;

    $("tape-input").disabled = locked;
    $("head-input").disabled = locked;
    $("btn-clear-tape").disabled = locked;
    $("tape-hint").innerHTML = locked
      ? "The machine has started, so only the machine can change the tape now. Press <b>Reset</b> to change the input."
      : "Click a cell to change it (B &rarr; 0 &rarr; 1), or type 0, 1 or B while a cell is selected. Click the space under a cell to put the head there. The tape is infinite: every cell you can't see holds a blank (B).";

    const out = $("output");
    if (sim.halted) {
      out.className = "output show" + (sim.haltKind === "halt" ? "" : " stuck");
      out.innerHTML = sim.haltKind === "halt"
        ? `<b>Halted in ${esc(sim.state)}.</b> Output (the symbols left on the tape): <code>${outputString()}</code>`
        : `<b>Stopped in ${esc(sim.state)}, which is not a halting state.</b> Tape: <code>${outputString()}</code>`;
    } else out.className = "output";
  }

  // ---------------- Diagram ----------------
  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
  const unit = (x, y) => { const d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d }; };
  const rot = (u, a) => ({ x: u.x * Math.cos(a) - u.y * Math.sin(a), y: u.x * Math.sin(a) + u.y * Math.cos(a) });
  const f = n => n.toFixed(1);

  function labelSvg(anchor, dir, labels) {
    const m = labels.length, LH = 15;
    let ta = "middle", ys;
    if (Math.abs(dir.x) > 0.8) {
      ta = dir.x > 0 ? "start" : "end";
      ys = labels.map((_, k) => anchor.y + (k - (m - 1) / 2) * LH + 4);
    } else if (dir.y < 0) ys = labels.map((_, k) => anchor.y - (m - 1 - k) * LH);
    else ys = labels.map((_, k) => anchor.y + 11 + k * LH);
    return labels.map((l, k) =>
      `<text x="${f(anchor.x)}" y="${f(ys[k])}" text-anchor="${ta}" class="elabel${l.on ? " on" : ""}">${esc(l.t)}</text>`).join("");
  }

  function loopDirection(s, pos, away) {
    // Point a loop where it has the most room: away from the other states
    // (and from the start arrow on the left of the start state).
    const p = pos[s], avoid = [];
    Object.entries(pos).forEach(([o, q]) => {
      if (o !== s && Math.hypot(q.x - p.x, q.y - p.y) < 320) avoid.push(unit(q.x - p.x, q.y - p.y));
    });
    if (s === cfg.start) avoid.push({ x: -1, y: 0 });
    if (!avoid.length) return { x: 0, y: -1 };
    let best = null, bestScore = -Infinity;
    for (let k = 0; k < 8; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 4;     // start with straight up
      const u = { x: Math.cos(a), y: Math.sin(a) };
      const gap = Math.min(...avoid.map(v => Math.acos(Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y)))));
      const score = gap + 0.05 * (u.x * away.x + u.y * away.y) - (k % 2) * 0.02;   // prefer up/down/sideways a little
      if (score > bestScore + 1e-6) { bestScore = score; best = u; }
    }
    return best;
  }

  function renderDiagram() {
    const svg = $("diagram");
    const W = 760, H = 320, R = 28;
    // Arrowhead colours come from CSS (.mk / .mk-on) so they follow the light/dark theme.
    const marker = (id, cls) => `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="${cls}"/></marker>`;
    let out = `<defs>${marker("arr", "mk")}${marker("arr-on", "mk mk-on")}</defs>`;
    const states = stateList().filter(nameOK);
    const halts = haltSet();
    if (!states.length) {
      lastPos = {};
      svg.innerHTML = out + `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" class="d-empty">Use <tspan font-weight="700">Add state</tspan> above, or add rules to the table, to draw the diagram.</text>`;
      svg.setAttribute("viewBox", `0 ${H / 2 - 60} ${W} 120`);
      return;
    }

    // Fixed positions come from an example (to match a textbook figure) or from
    // the student building the diagram. A state without one is put in a free spot.
    const lay = cfg.layout;
    if (lay) placeMissing(states);
    const n = states.length, line = !lay && n <= 6, pos = {}, idx = {};
    states.forEach((s, i) => { idx[s] = i; });
    let cx = W / 2, cy = H / 2 + 5;
    if (lay) {
      states.forEach(s => { pos[s] = { x: lay[s].x, y: lay[s].y }; });
      cx = states.reduce((a, s) => a + pos[s].x, 0) / n;
      cy = states.reduce((a, s) => a + pos[s].y, 0) / n;
    } else if (line) {
      const sp = n > 1 ? Math.min(170, (W - 150) / (n - 1)) : 0;
      const x0 = (W - sp * (n - 1)) / 2 + 15;
      states.forEach((s, i) => { pos[s] = { x: x0 + i * sp, y: 150 }; });
    } else {
      const rx = W / 2 - 120, ry = H / 2 - 70;
      states.forEach((s, i) => {
        const a = Math.PI + (2 * Math.PI * i) / n;
        pos[s] = { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
      });
    }
    lastPos = pos;

    const edges = new Map();
    cfg.rules.forEach((r, i) => {
      if (!(r.state in pos) || !(r.next in pos)) return;
      const k = r.state + ">" + r.next;
      if (!edges.has(k)) edges.set(k, { from: r.state, to: r.next, items: [] });
      edges.get(k).items.push(i);
    });
    const activeIdx = sim && sim.rule ? cfg.rules.indexOf(sim.rule) : -1;

    let edgeSvg = "", labelSvgs = "";
    edges.forEach(e => {
      const on = e.items.includes(activeIdx);
      const labels = e.items.map(i => { const r = cfg.rules[i]; return { t: `(${r.read}, ${r.write}, ${r.move})`, on: i === activeIdx }; });
      let path, anchor, dir;
      const p = pos[e.from];
      if (e.from === e.to) {
        let u = line ? { x: 0, y: -1 } : unit(p.x - cx, p.y - cy);
        if (!u.x && !u.y) u = { x: 0, y: -1 };
        if (lay) u = loopDirection(e.from, pos, u);
        const p1 = add(p, mul(rot(u, -0.5), R)), p2 = add(p, mul(rot(u, 0.5), R + 1));
        const c1 = add(p, mul(rot(u, -0.62), 88)), c2 = add(p, mul(rot(u, 0.62), 88));
        path = `M${f(p1.x)},${f(p1.y)} C${f(c1.x)},${f(c1.y)} ${f(c2.x)},${f(c2.y)} ${f(p2.x)},${f(p2.y)}`;
        anchor = add(p, mul(u, 74));
        dir = u;
      } else {
        const q = pos[e.to];
        const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        const nrm = { x: -(q.y - p.y) / d, y: (q.x - p.x) / d };
        let off = 0, shift = 0;
        if (lay) {
          if (edges.has(e.to + ">" + e.from)) shift = 12;   // two-way pair: parallel straight arrows
          else {
            // If a straight arrow would pass through another state, bend it away from that state.
            const mid0 = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
            for (const o of states) {
              if (o === e.from || o === e.to) continue;
              const v = pos[o];
              const tt = Math.max(0, Math.min(1, ((v.x - p.x) * (q.x - p.x) + (v.y - p.y) * (q.y - p.y)) / (d * d)));
              if (Math.hypot(p.x + tt * (q.x - p.x) - v.x, p.y + tt * (q.y - p.y) - v.y) < R + 12) {
                const side = nrm.x * (v.x - mid0.x) + nrm.y * (v.y - mid0.y);
                off = (side > 0 ? -1 : 1) * (0.3 * d + 30);
                break;
              }
            }
          }
        } else if (line) {
          const i = idx[e.from], j = idx[e.to];
          if (j === i + 1) off = 0;
          else if (j > i) off = 0.22 * d + 10;      // forward skip: curve below
          else off = -(0.38 * d + 30);              // backward: curve below, deeper
        } else off = edges.has(e.to + ">" + e.from) ? 40 : 0;
        const ps = add(p, mul(nrm, shift)), qs = add(q, mul(nrm, shift));
        const Rs = Math.sqrt(R * R - shift * shift);
        const mid = { x: (ps.x + qs.x) / 2, y: (ps.y + qs.y) / 2 };
        const c = add(mid, mul(nrm, off));
        const s = add(ps, mul(unit(c.x - ps.x, c.y - ps.y), Rs));
        const t = add(qs, mul(unit(c.x - qs.x, c.y - qs.y), Rs + 1));
        path = `M${f(s.x)},${f(s.y)} Q${f(c.x)},${f(c.y)} ${f(t.x)},${f(t.y)}`;
        const bm = { x: 0.25 * s.x + 0.5 * c.x + 0.25 * t.x, y: 0.25 * s.y + 0.5 * c.y + 0.25 * t.y };
        if (off !== 0) dir = unit(nrm.x * off, nrm.y * off);
        else if (lay) dir = nrm.x * (mid.x - cx) + nrm.y * (mid.y - cy) >= 0 ? nrm : mul(nrm, -1);   // label on the outside
        else dir = nrm.y > 0 || (nrm.y === 0 && nrm.x < 0) ? mul(nrm, -1) : nrm;
        anchor = add(bm, mul(dir, lay && Math.abs(dir.x) < 0.8 ? 16 : 8));
      }
      const key = esc(e.from + ">" + e.to);
      edgeSvg += `<g data-e="${key}"><path d="${path}" class="edge-hit"/>` +
        `<path d="${path}" class="edge${on ? " on" : ""}" marker-end="url(#${on ? "arr-on" : "arr"})"/></g>`;
      labelSvgs += `<g data-e="${key}">${labelSvg(anchor, dir, labels)}</g>`;
    });

    let nodeSvg = "";
    if (pos[cfg.start]) {
      const p = pos[cfg.start];
      nodeSvg += `<path d="M${f(p.x - R - 46)},${f(p.y)} L${f(p.x - R - 1)},${f(p.y)}" class="edge" marker-end="url(#arr)"/>`;
      nodeSvg += `<text x="${f(p.x - R - 46)}" y="${f(p.y - 8)}" class="start-lbl">start</text>`;
    }
    states.forEach(s => {
      const p = pos[s];
      const on = sim && s === sim.state;
      const isHalt = halts.has(s);
      const fs = s.length > 3 ? 12 : 15;
      const sel = s === arrowFrom || (popup && popup.kind === "state" && popup.s === s);
      nodeSvg += `<g class="node${on ? " on" : ""}${sel ? " sel" : ""}" data-s="${esc(s)}"><circle cx="${f(p.x)}" cy="${f(p.y)}" r="${R}"/>` +
        (isHalt ? `<circle class="inner" cx="${f(p.x)}" cy="${f(p.y)}" r="${R - 5}"/>` : "") +
        `<text x="${f(p.x)}" y="${f(p.y)}" style="font-size:${fs}px">${esc(s)}</text></g>`;
    });

    svg.innerHTML = out + edgeSvg + nodeSvg + labelSvgs;
    if (!dragging) fitDiagram();
  }

  function fitDiagram() {
    // Crop the empty space above and below the drawing (keep the full width).
    const svg = $("diagram");
    try {
      const b = svg.getBBox();
      if (!b.height) return;
      const top = Math.max(0, b.y - 14), h = Math.max(150, b.height + 28);
      svg.setAttribute("viewBox", `0 ${top.toFixed(0)} 760 ${h.toFixed(0)}`);
    } catch (e) { svg.setAttribute("viewBox", "0 0 760 320"); }
  }

  // ---------------- Diagram builder ----------------
  const isLocked = () => !!(sim && sim.started);
  const clampPos = p => ({ x: Math.max(85, Math.min(715, p.x)), y: Math.max(45, Math.min(640, p.y)) });

  function placeMissing(states) {
    // Give each state that has no fixed position the first free spot on a grid.
    const placed = states.filter(s => cfg.layout[s]).map(s => cfg.layout[s]);
    states.forEach(s => {
      if (cfg.layout[s]) return;
      let spot = null;
      for (let y = 100; y <= 640 && !spot; y += 120)
        for (let x = 130; x <= 690 && !spot; x += 140)
          if (placed.every(p => Math.hypot(p.x - x, p.y - y) > 110)) spot = { x, y };
      cfg.layout[s] = spot || { x: 130 + 40 * placed.length % 560, y: 640 };
      placed.push(cfg.layout[s]);
    });
  }

  function freezeLayout() {
    // Keep states where they are on screen from now on, so they can be moved freely.
    if (cfg.layout) return;
    cfg.layout = {};
    Object.entries(lastPos).forEach(([s, p]) => { cfg.layout[s] = { x: p.x, y: p.y }; });
  }

  function svgPoint(e) {
    const svg = $("diagram");
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }

  function setBuilderHint(msg, warn) {
    const el = $("builder-hint");
    el.className = "builder-hint" + (warn ? " warn" : "");
    if (msg) { el.innerHTML = msg; return; }
    if (isLocked()) {
      el.innerHTML = "The machine has started. You can still drag states around. Press <b>Reset</b> to change the machine.";
      return;
    }
    el.innerHTML = {
      move: "Drag a state to move it. Click a state to rename it, make it the start or a halting state, or delete it. Click an arrow or its label to change its rules.",
      state: "Click an empty space to add a new state. You can still drag states to move them.",
      arrow: arrowFrom
        ? `Now click the state the arrow goes to. Click <b>${esc(arrowFrom)}</b> again for an arrow that loops back to it. Press Esc to cancel.`
        : "Drag from one state to another to add an arrow, or click one state and then another. Click a state twice for an arrow that loops back to it."
    }[tool];
  }

  function setTool(t) {
    tool = t;
    cancelArrow();
    closePopup();
    document.querySelectorAll(".builder-bar .tool").forEach(b => {
      const on = b.dataset.tool === t;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on);
    });
    $("diagram").classList.remove("tool-move", "tool-state", "tool-arrow");
    $("diagram").classList.add("tool-" + t);
    setBuilderHint();
    renderDiagram();
  }

  function syncSettings() {
    $("start-state").value = cfg.start;
    $("halt-states").value = cfg.halt;
  }

  function machineChanged() {
    // A change made on the diagram: update the table and start afresh.
    syncSettings();
    buildTable();
    configChanged();
    renderPopup();
  }

  function nextStateName() {
    const used = new Set(stateList());
    let k = 0;
    while (used.has("S" + k)) k++;
    return "S" + k;
  }

  function addStateAt(p) {
    freezeLayout();
    const name = nextStateName();
    cfg.layout[name] = clampPos(p);
    cfg.extra.push(name);
    if (!nameOK(cfg.start)) cfg.start = name;
    machineChanged();
    setBuilderHint(`Added <b>${esc(name)}</b>. Click it to rename it or to make it a halting state.`);
  }

  function makeArrow(from, to, e) {
    const used = cfg.rules.filter(r => r.state === from).map(r => r.read);
    const read = CYCLE.find(c => !used.includes(c));
    if (!read) {
      setBuilderHint(`${esc(from)} already has a rule for B, 0 and 1, so it can't have another arrow. Click one of its arrows to change it.`, true);
      return;
    }
    freezeLayout();
    cfg.rules.push({ state: from, read, write: read, move: "R", next: to });
    machineChanged();
    openPopup({ kind: "edge", from, to }, e);
  }

  // Arrow drawing: a dashed line from the first state to the pointer
  function drawRubber(from, p) {
    const svg = $("diagram");
    let el = $("rubber");
    if (!el) {
      el = document.createElementNS("http://www.w3.org/2000/svg", "path");
      el.id = "rubber";
      el.setAttribute("class", "rubber");
      svg.appendChild(el);
    }
    const a = lastPos[from];
    if (a) el.setAttribute("d", `M${f(a.x)},${f(a.y)} L${f(p.x)},${f(p.y)}`);
  }

  function cancelArrow() {
    arrowFrom = null;
    const el = $("rubber");
    if (el) el.remove();
  }

  // ---- Pop-up editors ----
  function openPopup(p, e) {
    popup = p;
    const box = $("popup"), card = $("diagram-card").getBoundingClientRect();
    box.hidden = false;
    renderPopup();
    const w = box.offsetWidth, h = box.offsetHeight;
    let x = e.clientX - card.left + 14, y = e.clientY - card.top + 14;
    if (x + w > card.width - 8) x = Math.max(8, e.clientX - card.left - w - 14);
    if (y + h > card.height - 8) y = Math.max(8, card.height - h - 8);
    box.style.left = x + "px";
    box.style.top = y + "px";
    renderDiagram();
    const first = box.querySelector("input, select");
    if (first) first.focus();
  }

  function closePopup() {
    popup = null;
    $("popup").hidden = true;
  }

  function renderPopup() {
    if (!popup) return;
    const box = $("popup");
    const states = stateList();
    if (popup.kind === "state") {
      const s = popup.s;
      if (!states.includes(s)) { closePopup(); return; }
      const isStart = cfg.start === s, isHalt = haltSet().has(s);
      box.innerHTML = `
        <div class="pop-head"><b>State ${esc(s)}</b><button type="button" class="pop-x" data-act="close" aria-label="Close">&#10005;</button></div>
        <div class="pop-row"><label>Name <input type="text" id="pop-name" value="${esc(s)}" maxlength="6" autocomplete="off" spellcheck="false"></label>
          <button type="button" class="small" data-act="rename">Rename</button></div>
        <div class="pop-row"><label><input type="checkbox" data-act="start"${isStart ? " checked" : ""}> Start state</label></div>
        <div class="pop-row"><label><input type="checkbox" data-act="halt"${isHalt ? " checked" : ""}> Halting state (double circle)</label></div>
        <p class="pop-msg" id="pop-msg"></p>
        <div class="pop-actions"><button type="button" class="small" data-act="del-state">Delete state</button>
          <button type="button" class="small primary" data-act="close">Done</button></div>`;
    } else {
      const { from, to } = popup;
      const rules = cfg.rules.filter(r => r.state === from && r.next === to);
      if (!rules.length) { closePopup(); return; }
      const opt = (vals, cur) => vals.map(v => `<option value="${v}"${v === cur ? " selected" : ""}>${v}</option>`).join("");
      box.innerHTML = `
        <div class="pop-head"><b>${from === to ? `Loop on ${esc(from)}` : `Arrow ${esc(from)} &rarr; ${esc(to)}`}</b>
          <button type="button" class="pop-x" data-act="close" aria-label="Close">&#10005;</button></div>
        ${rules.map(r => {
          const i = cfg.rules.indexOf(r);
          return `<div class="rule-row" data-i="${i}">
            <label>Read<select data-f="read">${opt(CYCLE, r.read)}</select></label>
            <label>Write<select data-f="write">${opt(CYCLE, r.write)}</select></label>
            <label>Move<select data-f="move">${opt(["L", "R"], r.move)}</select></label>
            <button type="button" class="del" data-act="del-rule" aria-label="Delete rule ${i + 1}">&#10005;</button>
          </div>`;
        }).join("")}
        <p class="pop-note">Each rule on this arrow is shown on the diagram as (read, write, move). It is rule ${rules.map(r => cfg.rules.indexOf(r) + 1).join(", ")} in the table.</p>
        <p class="pop-msg" id="pop-msg"></p>
        <div class="pop-actions"><button type="button" class="small" data-act="add-rule">+ Add a rule to this arrow</button>
          <button type="button" class="small primary" data-act="close">Done</button></div>`;
    }
  }

  function popMsg(html) { const el = $("pop-msg"); if (el) el.innerHTML = html; }

  function renameState(oldN, raw) {
    const n = raw.trim().toUpperCase();
    if (n === oldN) return;
    if (!nameOK(n)) { popMsg("Use up to 6 letters or numbers, such as S4."); return; }
    if (stateList().includes(n)) { popMsg(`There is already a state called ${esc(n)}.`); return; }
    cfg.rules.forEach(r => { if (r.state === oldN) r.state = n; if (r.next === oldN) r.next = n; });
    if (cfg.start === oldN) cfg.start = n;
    cfg.halt = [...haltSet()].map(h => (h === oldN ? n : h)).join(", ");
    cfg.extra = cfg.extra.map(x => (x === oldN ? n : x));
    if (cfg.layout && cfg.layout[oldN]) { cfg.layout[n] = cfg.layout[oldN]; delete cfg.layout[oldN]; }
    popup.s = n;
    machineChanged();
  }

  function deleteState(s) {
    const count = cfg.rules.filter(r => r.state === s || r.next === s).length;
    if (count && !confirm(`Delete ${s} and the ${count} rule${count === 1 ? "" : "s"} on its arrows?`)) return;
    cfg.rules = cfg.rules.filter(r => r.state !== s && r.next !== s);
    if (cfg.start === s) cfg.start = "";
    cfg.halt = [...haltSet()].filter(h => h !== s).join(", ");
    cfg.extra = cfg.extra.filter(x => x !== s);
    if (cfg.layout) delete cfg.layout[s];
    closePopup();
    machineChanged();
  }

  $("popup").addEventListener("click", e => {
    const b = e.target.closest("[data-act]");
    if (!b || isLocked()) return;
    const act = b.dataset.act;
    if (act === "close") { closePopup(); renderDiagram(); return; }
    if (act === "rename") renameState(popup.s, $("pop-name").value);
    else if (act === "del-state") deleteState(popup.s);
    else if (act === "del-rule") {
      cfg.rules.splice(+b.closest(".rule-row").dataset.i, 1);
      machineChanged();
      if (!popup) renderDiagram();
    } else if (act === "add-rule") {
      const used = cfg.rules.filter(r => r.state === popup.from).map(r => r.read);
      const read = CYCLE.find(c => !used.includes(c));
      if (!read) { popMsg(`${esc(popup.from)} already has a rule for B, 0 and 1.`); return; }
      cfg.rules.push({ state: popup.from, read, write: read, move: "R", next: popup.to });
      machineChanged();
    }
  });
  $("popup").addEventListener("change", e => {
    if (isLocked() || !popup) return;
    const t = e.target, act = t.dataset.act;
    if (act === "start") { cfg.start = t.checked ? popup.s : (cfg.start === popup.s ? "" : cfg.start); machineChanged(); }
    else if (act === "halt") {
      const h = haltSet();
      if (t.checked) h.add(popup.s); else h.delete(popup.s);
      cfg.halt = [...h].join(", ");
      machineChanged();
    } else if (t.dataset.f) {
      cfg.rules[+t.closest(".rule-row").dataset.i][t.dataset.f] = t.value;
      machineChanged();
    }
  });
  $("popup").addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.id === "pop-name") { e.preventDefault(); renameState(popup.s, e.target.value); }
  });

  // ---- Pointer gestures on the diagram ----
  $("diagram").addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    const svg = $("diagram"), p = svgPoint(e);
    const nodeEl = e.target.closest("[data-s]"), edgeEl = e.target.closest("[data-e]");
    const s = nodeEl && nodeEl.dataset.s;
    const locked = isLocked();

    if (tool === "arrow" && !locked) {
      e.preventDefault();
      if (arrowFrom) {                     // second click of click-click
        const from = arrowFrom;
        cancelArrow();
        setBuilderHint();
        renderDiagram();
        if (s) makeArrow(from, s, e);
        return;
      }
      if (s) {
        closePopup();
        drag = { kind: "arrow", from: s, x0: e.clientX, y0: e.clientY, moved: false };
        try { svg.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
        drawRubber(s, p);
      }
      return;
    }

    if (s) {
      e.preventDefault();
      const at = lastPos[s];
      drag = { kind: "move", s, x0: e.clientX, y0: e.clientY, moved: false, dx: p.x - at.x, dy: p.y - at.y };
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
      return;
    }
    if (locked) return;
    if (edgeEl) {
      const [from, to] = edgeEl.dataset.e.split(">");
      openPopup({ kind: "edge", from, to }, e);
      return;
    }
    if (tool === "state") { closePopup(); addStateAt(p); return; }
    if (popup) { closePopup(); renderDiagram(); }
  });

  $("diagram").addEventListener("pointermove", e => {
    const p = svgPoint(e);
    if (!drag) { if (arrowFrom) drawRubber(arrowFrom, p); return; }
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 4) drag.moved = true;
    if (!drag.moved) return;
    if (drag.kind === "move") {
      freezeLayout();
      dragging = true;
      $("diagram").classList.add("dragging");
      cfg.layout[drag.s] = clampPos({ x: p.x - drag.dx, y: p.y - drag.dy });
      renderDiagram();
    } else drawRubber(drag.from, p);
  });

  function endDrag(e, cancelled) {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.kind === "move") {
      if (dragging) {
        dragging = false;
        $("diagram").classList.remove("dragging");
        renderDiagram();
      } else if (!cancelled && !isLocked()) openPopup({ kind: "state", s: d.s }, e);
      return;
    }
    // Adding an arrow
    if (cancelled) { cancelArrow(); return; }
    if (!d.moved) {                         // a click: wait for the second state
      arrowFrom = d.from;
      setBuilderHint();
      renderDiagram();
      drawRubber(d.from, svgPoint(e));
      return;
    }
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const target = el && el.closest("#diagram [data-s]");
    cancelArrow();
    if (target) makeArrow(d.from, target.dataset.s, e);
    else renderDiagram();
  }
  $("diagram").addEventListener("pointerup", e => endDrag(e, false));
  $("diagram").addEventListener("pointercancel", e => endDrag(e, true));

  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (arrowFrom) { cancelArrow(); setBuilderHint(); renderDiagram(); }
    if (popup) { closePopup(); renderDiagram(); }
  });

  document.querySelectorAll(".builder-bar .tool").forEach(b => b.addEventListener("click", () => setTool(b.dataset.tool)));
  $("btn-auto-layout").addEventListener("click", () => {
    cfg.layout = null;
    closePopup();
    renderDiagram();
  });

  // ---------------- Transition table ----------------
  function buildTable() {
    const body = $("tt-body");
    if (!cfg.rules.length) {
      body.innerHTML = `<tr class="empty-row"><td colspan="7">No rules yet. Press <b>+ Add rule</b> to add one.</td></tr>`;
    } else {
      const opt = (vals, cur) => vals.map(v => `<option value="${v}"${v === cur ? " selected" : ""}>${v === "L" ? "L (left)" : v === "R" ? "R (right)" : v}</option>`).join("");
      body.innerHTML = cfg.rules.map((r, i) => `
        <tr data-i="${i}">
          <td class="num">${i + 1}</td>
          <td><input type="text" data-f="state" value="${esc(r.state)}" list="state-names" aria-label="Rule ${i + 1} current state" autocomplete="off" spellcheck="false"></td>
          <td><select data-f="read" aria-label="Rule ${i + 1} symbol read">${opt(CYCLE, r.read)}</select></td>
          <td><select data-f="write" aria-label="Rule ${i + 1} symbol written">${opt(CYCLE, r.write)}</select></td>
          <td><select data-f="move" aria-label="Rule ${i + 1} direction to move">${opt(["L", "R"], r.move)}</select></td>
          <td><input type="text" data-f="next" value="${esc(r.next)}" list="state-names" aria-label="Rule ${i + 1} next state" autocomplete="off" spellcheck="false"></td>
          <td><button type="button" class="del" data-del="${i}" aria-label="Delete rule ${i + 1}">&#10005;</button></td>
        </tr>`).join("");
    }
    updateTableLock();
  }

  function updateTableLock() {
    const locked = sim && sim.started;
    $("table-card").classList.toggle("locked", !!locked);
    $("table-card").querySelectorAll("input, select, button").forEach(el => { el.disabled = !!locked; });
    $("diagram-card").querySelectorAll(".builder-bar button").forEach(el => { el.disabled = !!locked; });
    $("diagram").classList.toggle("locked", !!locked);
    if (locked) { closePopup(); cancelArrow(); }
    setBuilderHint();
    const activeIdx = sim && sim.rule ? cfg.rules.indexOf(sim.rule) : -1;
    $("tt-body").querySelectorAll("tr[data-i]").forEach(tr => tr.classList.toggle("active-row", +tr.dataset.i === activeIdx));
  }

  function updateDatalist() {
    $("state-names").innerHTML = stateList().filter(nameOK).map(s => `<option value="${esc(s)}">`).join("");
  }

  // ---------------- Summary ----------------
  function renderSummary() {
    const h = sim.history;
    const lo = sim.minV, hi = sim.maxV;
    const row = (snap, label, final) => {
      let cells = "";
      for (let i = lo; i <= hi; i++) {
        const s = cellOf(snap.cells, i);
        cells += `<span class="${s === "B" ? "b" : ""}${i === snap.head ? " h" : ""}">${s}</span>`;
      }
      return `<div class="srow${final ? " final" : ""}"><div class="slbl">${label} &middot; State: <b>${esc(snap.state)}</b></div><div class="mtape">${cells}</div></div>`;
    };
    const MAX = 40;
    let html = "";
    h.forEach((snap, k) => {
      if (h.length > MAX && k > 0 && k < h.length - (MAX - 1)) {
        if (k === 1) html += `<div class="gap-row">&hellip; ${h.length - MAX} earlier transitions hidden &hellip;</div>`;
        return;
      }
      const label = k === 0 ? "Start" : `After ${k}`;
      html += row(snap, label, sim.halted && k === h.length - 1);
    });
    $("summary").innerHTML = html;
    $("summary").scrollTop = $("summary").scrollHeight;
  }

  // ---------------- Panel ----------------
  function say(html, cls = "") {
    const el = $("explain");
    el.innerHTML = html;
    el.className = "explain" + (cls ? " " + cls : "");
  }

  function log(phase, html) {
    const li = document.createElement("li");
    if (phase === "cyc" || phase === "end") { li.className = phase; li.innerHTML = html; }
    else li.innerHTML = `<span class="ph">${phase}</span>${html}`;
    const ol = $("log");
    ol.appendChild(li);
    while (ol.children.length > 600) ol.removeChild(ol.firstChild);
    ol.scrollTop = ol.scrollHeight;
  }

  function renderPanel() {
    PHASES.forEach(p => $("ph-" + p).classList.toggle("on", sim.lastPhase === p));
    $("st-state").textContent = sim.state;
    $("st-head").textContent = sim.head;
    $("st-steps").textContent = sim.steps;
    const blocked = sim.halted || hasErrors;
    $("btn-step").disabled = blocked;
    $("btn-trans").disabled = blocked;
    $("btn-run").disabled = blocked && !running;
    $("btn-run").textContent = running ? "Pause" : "Run";
  }

  function render() {
    renderTape();
    renderDiagram();
    updateTableLock();
    renderSummary();
    renderPanel();
  }

  function sayStart() {
    if (hasErrors) {
      say("Fix the problems shown under the state transition table, then the machine can run.", "error");
      return;
    }
    say(`The machine is in its start state, <b>${esc(sim.state)}</b>, and the head is on cell ${sim.head}. ` +
      `Press <b>Step</b> to go through each part of a transition (Read, Write, Move, Update), or <b>Step transition</b> to do a whole transition at once.`);
  }

  // ---------------- The machine ----------------
  function haltNow(kind, html) {
    sim.halted = true;
    sim.haltKind = kind;
    html += kind === "halt"
      ? " Press <b>Reset</b> to run it again, or <b>Reload example</b> to go back to the original machine."
      : " Press <b>Reset</b>, add or fix a rule, then run it again.";
    say(html, kind === "halt" ? "done" : "error");
    log("end", kind === "halt"
      ? `Halted in ${esc(sim.state)}. Output: ${outputString()}`
      : `Stopped: no rule for (${esc(sim.state)}, ${sim.readSym})`);
  }

  function stepPhase() {
    if (sim.halted || hasErrors) return;
    if (!sim.started) {
      sim.started = true;
      updateTableLock();
    }
    const halts = haltSet();

    if (sim.phase === 0) {
      // ---- Read ----
      sim.lastPhase = "read";
      if (halts.has(sim.state)) {
        haltNow("halt", `<b>${esc(sim.state)}</b> is a halting state, so the machine halts before doing anything. Output: <b>${outputString()}</b>.`);
        return;
      }
      const sym = cellOf(sim.tape, sim.head);
      sim.readSym = sym;
      const rule = cfg.rules.find(r => r.state === sim.state && r.read === sym);
      log("cyc", `Transition ${sim.steps + 1}`);
      if (!rule) {
        sim.rule = null;
        log("Read", `${sym} in cell ${sim.head}. No rule for (${esc(sim.state)}, ${sym}).`);
        haltNow("stuck",
          `<b>Read.</b> The head reads ${symWord(sym)} in cell ${sim.head}. The machine is in state <b>${esc(sim.state)}</b>, ` +
          `but there is no rule for state ${esc(sim.state)} reading ${sym}. The controller has nothing to do, so the machine stops. ` +
          `${esc(sim.state)} is not a halting state, so the machine did not finish properly.`);
        return;
      }
      sim.rule = rule;
      sim.phase = 1;
      const n = cfg.rules.indexOf(rule) + 1;
      say(`<b>Read.</b> The head reads ${symWord(sym)} in cell ${sim.head}. The machine is in state <b>${esc(sim.state)}</b>, ` +
        `so the controller looks for the rule for <i>state ${esc(sim.state)}, reading ${sym}</i>. ` +
        `It finds rule ${n}: <b>(${rule.read}, ${rule.write}, ${rule.move})</b> &rarr; ${esc(rule.next)}.`);
      log("Read", `${sym} in cell ${sim.head}, state ${esc(sim.state)} &rarr; rule ${n}`);
    } else if (sim.phase === 1) {
      // ---- Write ----
      sim.lastPhase = "write";
      const old = cellOf(sim.tape, sim.head), w = sim.rule.write;
      if (w === "B") sim.tape.delete(sim.head); else sim.tape.set(sim.head, w);
      sim.flashIdx = sim.head;
      sim.phase = 2;
      if (old === w) {
        say(`<b>Write.</b> The rule says write ${symWord(w)}. Cell ${sim.head} already holds ${w}, so it stays the same. ` +
          `(The machine always writes, even when the symbol does not change.)`);
        log("Write", `${w} in cell ${sim.head} (no change)`);
      } else {
        say(`<b>Write.</b> The rule says write ${symWord(w)}, so the ${old} in cell ${sim.head} is replaced with ${w}.`);
        log("Write", `${w} in cell ${sim.head} (was ${old})`);
      }
    } else if (sim.phase === 2) {
      // ---- Move ----
      sim.lastPhase = "move";
      const from = sim.head;
      sim.head += sim.rule.move === "L" ? -1 : 1;
      sim.minV = Math.min(sim.minV, sim.head);
      sim.maxV = Math.max(sim.maxV, sim.head);
      keepHeadVisible();
      sim.phase = 3;
      say(`<b>Move.</b> The rule says <b>${sim.rule.move}</b>, so the head moves one cell to the ${dirWord(sim.rule.move)}, from cell ${from} to cell ${sim.head}.`);
      log("Move", `${dirWord(sim.rule.move)} to cell ${sim.head}`);
    } else {
      // ---- Update ----
      sim.lastPhase = "update";
      const prev = sim.state, next = sim.rule.next;
      sim.state = next;
      sim.steps++;
      sim.phase = 0;
      sim.history.push({ state: sim.state, head: sim.head, cells: new Map(sim.tape) });
      let html = prev === next
        ? `<b>Update.</b> The next state is ${esc(next)}, so the machine stays in state <b>${esc(next)}</b>.`
        : `<b>Update.</b> The machine changes from state ${esc(prev)} to state <b>${esc(next)}</b>.`;
      log("Update", prev === next ? `stay in ${esc(next)}` : `${esc(prev)} &rarr; ${esc(next)}`);
      if (halts.has(next)) {
        haltNow("halt", html + ` ${esc(next)} is a halting state (the double circle), so the machine halts after ${sim.steps} transition${sim.steps === 1 ? "" : "s"}. ` +
          `The output is what is left on the tape: <b>${outputString()}</b>.`);
        return;
      }
      say(html + ` Transition ${sim.steps} is complete.`);
      if (running && sim.steps >= limitAt) {
        limitAt += STEP_LIMIT;
        stopRun();
        say(`The machine has made ${sim.steps} transitions and still hasn't halted. It might be in a loop that never ends. ` +
          `Press <b>Run</b> to let it carry on, or <b>Reset</b> to start again.`, "error");
      }
    }
  }

  function stepOnce() {
    stopRun();
    stepPhase();
    render();
  }

  function stepTransition() {
    stopRun();
    if (sim.halted || hasErrors) return;
    do { stepPhase(); } while (sim.phase !== 0 && !sim.halted);
    render();
  }

  function tick() {
    if (!running) return;
    stepPhase();
    render();
    if (sim.halted) { stopRun(); return; }
    if (running) timer = setTimeout(tick, SPEEDS[$("speed").value - 1]);
  }

  function startRun() {
    if (sim.halted || hasErrors) return;
    running = true;
    renderPanel();
    tick();
  }

  function stopRun() {
    running = false;
    clearTimeout(timer);
    timer = null;
    if (sim) renderPanel();
  }

  // ---------------- Reset and changes ----------------
  function configChanged() {
    // The set-up changed before the machine started: start afresh with it.
    edited = true;
    stopRun();
    sim = newSim();
    limitAt = STEP_LIMIT;
    $("log").innerHTML = "";
    renderValidation();
    updateDatalist();
    render();
    sayStart();
  }

  function reset() {
    stopRun();
    sim = newSim();
    limitAt = STEP_LIMIT;
    centreView();
    $("log").innerHTML = "";
    renderValidation();
    updateDatalist();
    render();
    sayStart();
  }

  function loadExample(key) {
    const ex = EXAMPLES[key];
    cfg = {
      tape: ex.tape, head: ex.head, start: ex.start, halt: ex.halt, extra: [],
      layout: ex.layout ? JSON.parse(JSON.stringify(ex.layout)) : null,
      rules: ex.rules.map(([state, read, write, move, next]) => ({ state, read, write, move, next }))
    };
    $("prog-desc").textContent = ex.desc;
    closePopup();
    cancelArrow();
    $("start-state").value = cfg.start;
    $("halt-states").value = cfg.halt;
    syncTapeInputs();
    sim = null;
    edited = false;
    buildTable();
    reset();
  }

  // ---------------- Wiring ----------------
  for (const [key, ex] of Object.entries(EXAMPLES)) {
    const o = document.createElement("option");
    o.value = key;
    o.textContent = ex.name;
    $("example").appendChild(o);
  }
  $("example").addEventListener("change", e => loadExample(e.target.value));
  $("btn-step").addEventListener("click", stepOnce);
  $("btn-trans").addEventListener("click", stepTransition);
  $("btn-run").addEventListener("click", () => (running ? stopRun() : startRun()));
  $("btn-reset").addEventListener("click", reset);
  $("btn-reload").addEventListener("click", () => {
    if (edited && !confirm("Reload the example? Your changes to the tape and rules will be lost.")) return;
    loadExample($("example").value);
  });

  // Tape: click cells and head slots
  $("tape").addEventListener("click", e => {
    const b = e.target.closest("button.tcell");
    if (!b || sim.started) return;
    const i = editCell(+b.dataset.i);
    focusCell(i);
  });
  $("tape").addEventListener("keydown", e => {
    const b = e.target.closest("button.tcell");
    if (!b || sim.started) return;
    let i = +b.dataset.i;
    const k = e.key.toUpperCase();
    if (k === "0" || k === "1" || k === "B") {
      e.preventDefault();
      i = editCell(i, k);
      focusCell(i + 1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      focusCell(i + (e.key === "ArrowLeft" ? -1 : 1));
    } else if (k === "H") {
      e.preventDefault();
      placeHead(i);
      focusCell(cfg.head);
    }
  });
  function focusCell(i) {
    if (i < viewStart) { viewStart = i; renderTape(); }
    if (i >= viewStart + VIEW) { viewStart = i - VIEW + 1; renderTape(); }
    const el = $("tape").querySelector(`button.tcell[data-i="${i}"]`);
    if (el) el.focus();
  }
  $("head-row").addEventListener("click", e => {
    const b = e.target.closest("button.slot");
    if (!b || sim.started) return;
    placeHead(+b.dataset.i);
  });
  $("pan-left").addEventListener("click", () => { viewStart -= 3; renderTape(); });
  $("pan-right").addEventListener("click", () => { viewStart += 3; renderTape(); });

  $("tape-input").addEventListener("input", e => {
    const raw = e.target.value.toUpperCase();
    const clean = raw.replace(/[^01B]/g, "");
    cfg.tape = clean;
    if (raw !== clean) e.target.value = clean;
    configChanged();
  });
  $("head-input").addEventListener("change", e => {
    const v = parseInt(e.target.value, 10);
    if (Number.isNaN(v)) { e.target.value = cfg.head; return; }
    placeHead(v);
    centreView();
    renderTape();
  });
  $("btn-clear-tape").addEventListener("click", () => {
    cfg.tape = "";
    cfg.head = 0;
    syncTapeInputs();
    centreView();
    configChanged();
  });

  // Machine settings and table
  $("start-state").addEventListener("input", e => { cfg.start = e.target.value.trim().toUpperCase(); configChanged(); });
  $("halt-states").addEventListener("input", e => { cfg.halt = e.target.value.toUpperCase(); configChanged(); });
  [$("start-state"), $("halt-states")].forEach(el => el.addEventListener("change", () => { el.value = el.value.trim().toUpperCase(); }));

  $("tt-body").addEventListener("input", e => {
    const tr = e.target.closest("tr[data-i]");
    if (!tr) return;
    const r = cfg.rules[+tr.dataset.i], field = e.target.dataset.f;
    r[field] = (field === "state" || field === "next") ? e.target.value.trim().toUpperCase() : e.target.value;
    configChanged();
  });
  $("tt-body").addEventListener("change", e => {
    if (e.target.matches("input[type=text]")) e.target.value = e.target.value.trim().toUpperCase();
  });
  $("tt-body").addEventListener("click", e => {
    const b = e.target.closest("button[data-del]");
    if (!b) return;
    cfg.rules.splice(+b.dataset.del, 1);
    buildTable();
    configChanged();
  });
  $("btn-add-rule").addEventListener("click", () => {
    // Suggest a rule for a state that still has a symbol without a rule
    const last = cfg.rules[cfg.rules.length - 1];
    const halts = haltSet();
    const unused = st => CYCLE.filter(s => !cfg.rules.some(r => r.state === st && r.read === s));
    const options = (last ? [last.state, last.next] : [cfg.start || "S0"]).filter(st => st && !halts.has(st));
    const st = options.find(o => unused(o).length) || options[0] || "S0";
    const read = unused(st)[0] || "B";
    cfg.rules.push({ state: st, read, write: read, move: "R", next: st });
    buildTable();
    configChanged();
    const inputs = $("tt-body").querySelectorAll("tr:last-child input");
    if (inputs[0]) inputs[0].focus();
  });

  loadExample("increment");
})();

// Resistor Colour Code Simulator: content/engineering/resistor-colour-code.html

// Exam questions 1 and 2: check the answers
(() => {
  const $ = id => document.getElementById(id);
  const NAMES = ["Black", "Brown", "Red", "Orange", "Yellow", "Green", "Blue", "Violet", "Grey", "White", "Gold", "Silver"];
  const ROLES = ["Band 1", "Band 2", "Band 3 (multiplier)", "Band 4 (tolerance)"];
  $("q2-grid").innerHTML = ROLES.map((r, i) =>
    `<label>${r}<select id="q2b${i}"><option value="">Choose...</option>${NAMES.map(n => `<option>${n}</option>`).join("")}</select></label>`
  ).join("");

  const show = (fb, text, ok) => { fb.textContent = text; fb.className = "feedback " + (ok ? "right" : "wrong"); };

  $("q1-check").addEventListener("click", () => {
    const v = $("q1v").value, t = $("q1t").value, fb = $("q1-feedback");
    if (!v || !t) return show(fb, "Choose an answer for both (a) and (b).", false);
    if (v === "330" && t === "5") return show(fb, "Correct! Orange (3), orange (3), then brown (×10, or add 1 zero): 330 Ω. Gold is ±5%.", true);
    if (v === "33") return show(fb, "Nearly: 33 is only the two digits. Brown is the multiplier band: ×10, or add 1 zero. So 33 becomes 330." + (t === "5" ? "" : " Check the tolerance too."), false);
    const right = (v === "330") + (t === "5");
    show(fb, `${right} out of 2 correct. The first two bands are the digits, the third is the multiplier and the fourth is the tolerance. Try it in the simulator.`, false);
  });

  $("q2-check").addEventListener("click", () => {
    const ans = ["Brown", "Black", "Orange", "Silver"];
    const got = ans.map((_, i) => $("q2b" + i).value);
    const fb = $("q2-feedback");
    if (got.some(g => !g)) return show(fb, "Choose a colour for all four bands.", false);
    const right = got.filter((g, i) => g === ans[i]).length;
    if (right === 4) return show(fb, "Correct! 10 kΩ = 10,000 Ω = 10 × 1,000. Brown (1), black (0), orange (×1,000, or add 3 zeros), silver (±10%).", true);
    if (got[0] === "Brown" && got[1] === "Black" && got[2] === "Red")
      return show(fb, "Nearly: brown, black, red is 10 × 100 = 1,000 Ω (1 kΩ). 10,000 Ω needs one more zero after the 10." + (got[3] === "Silver" ? "" : " Check the tolerance too."), false);
    if (right === 3 && got[3] === "Gold") return show(fb, "Nearly: gold is ±5%. Which colour is ±10%?", false);
    show(fb, `${right} out of 4 correct. Write 10 kΩ in ohms first, then find the digits and count the zeros. Check it in the simulator with Value → colours.`, false);
  });
})();

(() => {
  "use strict";

  // ---------------- Colour code ----------------
  // digit: value as a digit band; mult: power of ten as a multiplier band; tol: ± percent as a tolerance band
  const C = {
    black:  { name: "Black",   fill: "#1b1b1b", sw: "#1b1b1b", digit: 0, mult: 0 },
    brown:  { name: "Brown",   fill: "#7a4519", sw: "#7a4519", digit: 1, mult: 1, tol: 1 },
    red:    { name: "Red",     fill: "#d32f2f", sw: "#d32f2f", digit: 2, mult: 2, tol: 2 },
    orange: { name: "Orange",  fill: "#f57c00", sw: "#f57c00", digit: 3, mult: 3 },
    yellow: { name: "Yellow",  fill: "#fdd835", sw: "#fdd835", digit: 4, mult: 4 },
    green:  { name: "Green",   fill: "#2e7d32", sw: "#2e7d32", digit: 5, mult: 5, tol: 0.5 },
    blue:   { name: "Blue",    fill: "#1565c0", sw: "#1565c0", digit: 6, mult: 6, tol: 0.25 },
    violet: { name: "Violet",  fill: "#7b1fa2", sw: "#7b1fa2", digit: 7, mult: 7, tol: 0.1 },
    grey:   { name: "Grey",    fill: "#8d8d8d", sw: "#8d8d8d", digit: 8, mult: 8, tol: 0.05 },
    white:  { name: "White",   fill: "#fafafa", sw: "#fafafa", digit: 9, mult: 9 },
    gold:   { name: "Gold",    fill: "url(#g-gold)", sw: "linear-gradient(135deg,#f6dc7c,#a8841c)", mult: -1, tol: 5 },
    silver: { name: "Silver",  fill: "url(#g-silver)", sw: "linear-gradient(135deg,#f5f5f5,#8f8f8f)", mult: -2, tol: 10 },
    none:   { name: "No band", fill: "none", sw: "", tol: 20 }
  };
  const ORDER = Object.keys(C);
  const DIGIT_KEY = ORDER.filter(k => C[k].digit !== undefined);   // index = digit
  const MULT_KEY = {};
  ORDER.forEach(k => { if (C[k].mult !== undefined) MULT_KEY[C[k].mult] = k; });
  const TOL_KEYS = ["gold", "silver", "brown", "red", "green", "blue", "violet", "grey", "none"];

  // Preferred values (standard resistor sizes)
  const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
  const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91];
  const E96 = [100, 102, 105, 107, 110, 113, 115, 118, 121, 124, 127, 130, 133, 137, 140, 143, 147, 150, 154, 158,
    162, 165, 169, 174, 178, 182, 187, 191, 196, 200, 205, 210, 215, 221, 226, 232, 237, 243, 249, 255, 261, 267,
    274, 280, 287, 294, 301, 309, 316, 324, 332, 340, 348, 357, 365, 374, 383, 392, 402, 412, 422, 432, 442, 453,
    464, 475, 487, 499, 511, 523, 536, 549, 562, 576, 590, 604, 619, 634, 649, 665, 681, 698, 715, 732, 750, 768,
    787, 806, 825, 845, 866, 887, 909, 931, 953, 976];
  const SERIES3 = [...new Set([...E24.map(x => x * 10), ...E96])].sort((a, b) => a - b);

  // ---------------- Examples ----------------
  const EXAMPLES = {
    r220:  { name: "220 Ω ±5% (LED resistor)", desc: "A resistor often used to protect an LED. Two red bands, then a brown multiplier.", n: 2, digits: ["red", "red"], mult: "brown", tol: "gold" },
    r1k:   { name: "1 kΩ ±5%", desc: "One of the most common resistors in school kits.", n: 2, digits: ["brown", "black"], mult: "red", tol: "gold" },
    r4k7:  { name: "4.7 kΩ ±5%", desc: "An E12 value. Notice how a value with a decimal point is shown.", n: 2, digits: ["yellow", "violet"], mult: "red", tol: "gold" },
    r10k:  { name: "10 kΩ ±5%", desc: "Compare it with 1 kΩ: only one band changes.", n: 2, digits: ["brown", "black"], mult: "orange", tol: "gold" },
    r100k: { name: "100 kΩ ±10%", desc: "A silver tolerance band means ±10%.", n: 2, digits: ["brown", "black"], mult: "yellow", tol: "silver" },
    r1m:   { name: "1 MΩ ±5%", desc: "A mega-ohm: one million ohms.", n: 2, digits: ["brown", "black"], mult: "green", tol: "gold" },
    r2r2:  { name: "2.2 Ω ±5% (gold multiplier)", desc: "A gold multiplier band means ×0.1, which makes a value smaller than 10 Ω.", n: 2, digits: ["red", "red"], mult: "gold", tol: "gold" },
    p4k75: { name: "4.75 kΩ ±1% (5-band precision)", desc: "A precision resistor with three digit bands, so it can show three digits.", n: 3, digits: ["yellow", "violet", "green"], mult: "brown", tol: "brown" },
    p1k:   { name: "1 kΩ ±1% (5-band precision)", desc: "The same 1 kΩ as before, shown with three digit bands and a ±1% brown tolerance band.", n: 3, digits: ["brown", "black", "black"], mult: "brown", tol: "brown" },
    blank: { name: "Blank resistor (choose your own)", desc: "Every band is empty. Choose the colours yourself, or switch to Value → colours and type a value.", n: null, digits: [null, null, null], mult: null, tol: null }
  };

  // ---------------- Constants ----------------
  const SPEEDS = [2600, 1800, 1200, 700, 350];   // ms, for the 1–5 slider
  const BODY = "M180,48 H205 Q235,48 235,66 H445 Q445,48 475,48 H500 Q540,48 540,100 Q540,152 500,152 H475 Q445,152 445,134 H235 Q235,152 205,152 H180 Q140,152 140,100 Q140,48 180,48 Z";
  const BAND_X = { 2: [185, 268, 345, 492], 3: [182, 252, 314, 376, 492] };
  const WORDS = { 2: "two", 3: "three" };

  // ---------------- Helpers ----------------
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clean = x => parseFloat(x.toPrecision(12));
  const numStr = x => clean(x).toLocaleString("en-IE", { maximumFractionDigits: 4 });
  const lc = k => C[k].name.toLowerCase();
  const pow10 = m => m >= 0 ? 10 ** m : 1 / 10 ** (-m);
  const times = (D, m) => clean(m >= 0 ? D * 10 ** m : D / 10 ** (-m));

  function unitOf(ohms) {
    if (ohms >= 1e9) return [1e9, "GΩ", "G"];
    if (ohms >= 1e6) return [1e6, "MΩ", "M"];
    if (ohms >= 1e3) return [1e3, "kΩ", "K"];
    return [1, "Ω", "R"];
  }
  const fmtOhms = ohms => { const [s, u] = unitOf(ohms); return numStr(ohms / s) + " " + u; };
  // Circuit-diagram code: 4K7, 220R, 1M0, R47
  function codeOf(ohms) {
    const [s, , L] = unitOf(ohms);
    let t = String(clean(ohms / s));
    if (t.includes(".")) t = t.replace(".", L);
    else t = t.length === 1 ? t + L + "0" : t + L;
    return t.replace(/^0(?=[RKMG])/, "");
  }
  const multLong = e => e >= 0 ? "×" + numStr(10 ** e) : e === -1 ? "×0.1" : "×0.01";
  const multShort = e => e >= 0 ? "×" + ["1", "10", "100", "1k", "10k", "100k", "1M", "10M", "100M", "1G"][e] : multLong(e);
  const tolStr = k => "±" + C[k].tol + "%";
  // The multiplier band can be taught as a multiplier (×100) or as a number of zeros (2)
  const multCell = e => !cfg.zeros ? multShort(e) : e >= 0 ? String(e) : e === -1 ? "÷10" : "÷100";
  const multVal = e => !cfg.zeros ? multLong(e) : e >= 0 ? `${e} zero${e === 1 ? "" : "s"}` : e === -1 ? "÷10" : "÷100";
  const multTitle = () => cfg.zeros ? "Zeros" : "Multiplier";
  const multHead = () => cfg.zeros ? "Number of zeros" : "Multiplier";
  const zeroStr = e => `${e} zero${e === 1 ? "" : "s"}`;
  const role = b => b < cfg.n ? "digit" : b === cfg.n ? "mult" : "tol";
  const roleName = b => b < cfg.n ? `digit ${b + 1}` : b === cfg.n ? (cfg.zeros ? "number of zeros" : "multiplier") : "tolerance";
  const validFor = (k, r) => r === "digit" ? C[k].digit !== undefined : r === "mult" ? C[k].mult !== undefined : C[k].tol !== undefined;
  function listWords(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }

  // Express a value with n digit bands: D (n digits) × 10^m
  function encode(ohms, n) {
    const e10 = parseInt(ohms.toExponential().split("e")[1], 10);
    const m = e10 - (n - 1);
    const D = Math.round(m >= 0 ? ohms / 10 ** m : ohms * 10 ** (-m));
    if (Math.abs(times(D, m) - ohms) > ohms * 1e-9) return { ok: false, why: "digits", m };
    if (m < -2) return { ok: false, why: "small" };
    if (m > 9) return { ok: false, why: "big" };
    return { ok: true, D, m, digits: String(D).split("").map(d => DIGIT_KEY[+d]), mult: MULT_KEY[m] };
  }

  // Nearest standard size, comparing on a log scale
  function nearest(ohms, n) {
    const list = n === 2 ? E24 : SERIES3;
    const m = parseInt(ohms.toExponential().split("e")[1], 10) - (n - 1);
    const M = ohms / pow10(m);
    let best = list[0], bd = Infinity;
    [...list, list[0] * 10].forEach(c => { const d = Math.abs(Math.log(c / M)); if (d < bd) { bd = d; best = c; } });
    return times(best, m);
  }
  function seriesOf(D, n) {
    if (n === 2) return E12.includes(D) ? "E12" : E24.includes(D) ? "E24" : null;
    return E24.includes(D / 10) ? (E12.includes(D / 10) ? "E12" : "E24") : E96.includes(D) ? "E96" : null;
  }

  // ---------------- State ----------------
  let cfg;   // the set-up the student edits
  let sim = { pos: 0, running: false, timer: null };   // the running state: how many steps are done
  let loadedKey = "r4k7";
  let loadedSnap = "";
  let lastReadout = "";

  const snap = () => JSON.stringify([cfg.n, cfg.digits, cfg.mult, cfg.tol, cfg.val, cfg.unit, cfg.mtol]);

  function setValueFrom(ohms) {
    const s = Math.min(unitOf(ohms)[0], 1e6);
    cfg.val = String(clean(ohms / s));
    cfg.unit = s;
  }

  // ---------------- Model ----------------
  function analyse() {
    const n = cfg.n, errs = [], warns = [];
    let digits, mult, tol;
    if (cfg.mode === "read") {
      digits = cfg.digits.slice(0, n); mult = cfg.mult; tol = cfg.tol;
      const missing = [];
      digits.forEach((k, i) => { if (!k) missing.push(`band ${i + 1}`); });
      if (!mult) missing.push(`band ${n + 1}`);
      if (!tol) missing.push(`band ${n + 2}`);
      if (missing.length) {
        errs.push(`Choose a colour for ${listWords(missing)}. Click a band on the resistor, then click a colour.`);
        return { ok: false, errs, warns, n, digits, mult, tol };
      }
      if (digits[0] === "black")
        warns.push("Band 1 is black (0). Real resistors don't start with 0, so check you are reading from the right end. The tolerance band is set apart from the others, on the right.");
    } else {
      tol = cfg.mtol;
      const raw = cfg.val.trim();
      if (!raw) errs.push("Type a resistance, such as 4.7, then choose the unit (Ω, kΩ or MΩ).");
      else if (/^\d*[RKMrkm]\d*$/.test(raw) && /\d/.test(raw))
        errs.push(`<b>${esc(raw)}</b> looks like a circuit-diagram code. For example, 4K7 means 4.7 kΩ: type <b>4.7</b> and choose <b>kΩ</b>.`);
      else if (!/^(\d+\.?\d*|\.\d+)$/.test(raw))
        errs.push("Type the number only, such as 4.7 or 220, and choose the unit from the list beside it.");
      else if (parseFloat(raw) <= 0) errs.push("A resistor's value must be more than 0 Ω.");
      else {
        const ohms = clean(parseFloat(raw) * cfg.unit);
        const enc = encode(ohms, n);
        if (!enc.ok) {
          if (enc.why === "digits") {
            const near = nearest(ohms, n);
            const can3 = n === 2 && encode(ohms, 3).ok;
            errs.push(`${esc(fmtOhms(ohms))} needs more than ${WORDS[n]} digits, but with <b>${n === 2 ? 3 : 4} colours</b> there are only ${WORDS[n]} digit bands. ` +
              (can3 ? `Switch to <b>4 colours</b>, or round it. ` : `Round it to ${WORDS[n]} digits. `) +
              `The nearest standard size is <b>${fmtOhms(near)}</b>.`);
          } else if (enc.why === "small") {
            errs.push(`${esc(fmtOhms(ohms))} is too small for the colour code. The colour code can't go lower than silver (${multVal(-2)}), so the smallest value is <b>${n === 2 ? "0.1 Ω" : "1 Ω"}</b>.`);
          } else {
            errs.push(`${esc(fmtOhms(ohms))} is too big for the colour code. The colour code can't go higher than white (${multVal(9)}).`);
          }
        } else { digits = enc.digits; mult = enc.mult; }
      }
      if (errs.length) return { ok: false, errs, warns, n, digits: null, mult: null, tol };
    }
    const dv = digits.map(k => C[k].digit);
    const D = parseInt(dv.join(""), 10);
    const e = C[mult].mult;
    const ohms = times(D, e);
    const t = C[tol].tol;
    const dev = clean(ohms * t / 100);
    const series = digits[0] === "black" ? null : seriesOf(D, n);
    if (!series && digits[0] !== "black" && ohms > 0) {
      warns.push(`${fmtOhms(ohms)} is not a standard (preferred) size, so you can't easily buy it. The nearest standard size is <b>${fmtOhms(nearest(ohms, n))}</b>.`);
    }
    if (ohms === 0) warns.push("Black, black gives 0 Ω: that is just a wire. Choose a non-zero digit.");
    return { ok: true, errs, warns, n, digits, mult, tol, dv, D, e, ohms, t, dev, lo: clean(ohms - dev), hi: clean(ohms + dev), series };
  }

  // Each step: label (phase indicator), band (index or null), row/col (table cell), target, text, short, work
  function buildPhases(a) {
    if (!a.ok) return [];
    const n = a.n, P = [];
    const Dstr = a.dv.join("");
    const D = a.D, e = a.e, ohms = a.ohms;
    const tName = C[a.tol].name;
    const range = `<b>${numStr(a.lo)} Ω</b> to <b>${numStr(a.hi)} Ω</b>`;

    if (cfg.mode === "read") {
      let so = "";
      a.digits.forEach((k, i) => {
        so += a.dv[i];
        P.push({
          label: `Band ${i + 1}`, band: i, row: k, col: "digit",
          text: `Band ${i + 1} is <b>${lc(k)}</b>. In the colour code, ${lc(k)} stands for the digit <b>${a.dv[i]}</b>. ` +
            (i === 0 ? "This is the first digit of the value." : `Write it after the digit${i > 1 ? "s" : ""} before it: <b>${so}</b>.`),
          short: `${C[k].name} = ${a.dv[i]}`,
          work: `Band ${i + 1}: <b>${C[k].name}</b> = ${a.dv[i]} <span class="mono">→ ${so}</span>`
        });
      });
      const mN = C[a.mult].name;
      let mt;
      if (cfg.zeros) {
        if (e > 0) mt = `Band ${n + 1} tells you the <b>number of zeros</b>. It is <b>${lc(a.mult)}</b>, which stands for <b>${e}</b>. Write ${zeroStr(e)} after the digits: <b>${D} → ${numStr(ohms)} Ω</b>.`;
        else if (e === 0) mt = `Band ${n + 1} tells you the <b>number of zeros</b>. It is <b>black</b>, which stands for <b>0</b>, so add no zeros: the value is <b>${D} Ω</b>.`;
        else mt = `Band ${n + 1} is <b>${lc(a.mult)}</b>. Gold and silver don't add zeros: gold means <b>divide by 10</b> and silver means <b>divide by 100</b>. So <b>${D} ${multVal(e)} = ${numStr(ohms)} Ω</b>.`;
      } else mt = `Band ${n + 1} is the <b>multiplier</b>. It is <b>${lc(a.mult)}</b>, which means <b>${multLong(e)}</b>. `;
      if (cfg.zeros) { /* already written */ }
      else if (e > 0) mt += `Multiply the digits by it: <b>${D} ${multLong(e)} = ${numStr(ohms)} Ω</b>. A quick way: ${lc(a.mult)} is ${e}, so add <b>${e} zero${e > 1 ? "s" : ""}</b> after ${D}.`;
      else if (e === 0) mt += `Multiplying by 1 changes nothing, so the value is <b>${D} Ω</b>. Black is 0, so add no zeros.`;
      else mt += `Multiplying by ${multLong(e).slice(1)} is the same as dividing by ${e === -1 ? "10" : "100"}: <b>${D} ${multLong(e)} = ${numStr(ohms)} Ω</b>.`;
      P.push({
        label: multTitle(), band: n, row: a.mult, col: "mult", text: mt,
        short: `${mN} = ${multVal(e)} → ${numStr(ohms)} Ω`,
        work: `Band ${n + 1}: <b>${mN}</b> = ${multVal(e)} <span class="mono">→ ` +
          (cfg.zeros && e >= 0 ? `${D}<b>${"0".repeat(e)}</b> Ω` : `${D} ${multVal(e)} = ${numStr(ohms)} Ω`) + `</span>`
      });
      const tt = (a.tol === "none"
        ? `There is <b>no tolerance band</b>. No band means <b>±20%</b>. `
        : `The last band, set apart from the others, is the <b>tolerance</b>. It is <b>${lc(a.tol)}</b>, which means <b>±${a.t}%</b>. `) +
        `${a.t}% of ${numStr(ohms)} Ω is ${numStr(a.dev)} Ω, so the real resistance can be anywhere from ${range}.`;
      P.push({
        label: "Tolerance", band: n + 1, row: a.tol, col: "tol", text: tt,
        short: `${tName} = ±${a.t}%`,
        work: `Band ${n + 2}: <b>${tName}</b> = ±${a.t}% <span class="mono">→ ${numStr(a.lo)} Ω to ${numStr(a.hi)} Ω</span>`
      });
      let vt = `So the resistance is <b>${numStr(ohms)} Ω</b>`;
      if (ohms >= 1000) vt += `. Big values use a prefix: 1 kΩ = 1,000 Ω and 1 MΩ = 1,000,000 Ω. So this resistor is <b>${fmtOhms(ohms)} ±${a.t}%</b>`;
      else vt += `, written <b>${fmtOhms(ohms)} ±${a.t}%</b>`;
      vt += `. On circuit diagrams it is often printed as <b>${codeOf(ohms)}</b>.`;
      if (a.series) vt += ` It is a standard size in the <b>${a.series}</b> series.`;
      P.push({
        label: "Value", band: null, target: "readout", text: vt,
        short: `${fmtOhms(ohms)} ±${a.t}%`,
        work: `Answer: <b>${fmtOhms(ohms)} ±${a.t}%</b>` + (ohms >= 1000 ? ` <span class="mono">(${numStr(ohms)} Ω)</span>` : "")
      });
    } else {
      const uName = cfg.unit === 1 ? "Ω" : cfg.unit === 1000 ? "kΩ" : "MΩ";
      const v = esc(cfg.val.trim());
      let ot = cfg.unit === 1
        ? `The value is already in ohms: <b>${numStr(ohms)} Ω</b>. `
        : `First write the value in ohms. 1 ${uName} = ${numStr(cfg.unit)} Ω, so <b>${v} ${uName} = ${v} × ${numStr(cfg.unit)} = ${numStr(ohms)} Ω</b>. `;
      ot += `With <b>${n === 2 ? 3 : 4} colours</b> there are ${WORDS[n]} digit bands, so the digits are <b>${Dstr}</b>. ${cfg.zeros ? "The next band says how many zeros come after them." : "The multiplier band does the rest."}`;
      P.push({
        label: "Ohms", band: null, target: "value", text: ot,
        short: `${v} ${uName} = ${numStr(ohms)} Ω`,
        work: (cfg.unit === 1 ? "" : `${v} ${uName} = `) + `<span class="mono">${numStr(ohms)} Ω</span>, digits <b class="mono">${Dstr}</b>`
      });
      a.digits.forEach((k, i) => {
        P.push({
          label: `Band ${i + 1}`, band: i, row: k, col: "digit",
          text: `Digit ${i + 1} is <b>${a.dv[i]}</b>. In the colour code, ${a.dv[i]} is <b>${lc(k)}</b>, so band ${i + 1} is ${lc(k)}.`,
          short: `${a.dv[i]} = ${C[k].name}`,
          work: `Digit ${a.dv[i]} → band ${i + 1} is <b>${C[k].name}</b>`
        });
      });
      let mt;
      if (cfg.zeros) {
        if (e > 0) mt = `Now count the <b>zeros</b>. ${numStr(ohms)} is ${Dstr} with <b>${zeroStr(e)}</b> after it. In the colour code, ${e} is <b>${lc(a.mult)}</b>, so band ${n + 1} is ${lc(a.mult)}.`;
        else if (e === 0) mt = `Now count the <b>zeros</b>. ${numStr(ohms)} is just ${Dstr}, with no zeros after it. In the colour code, 0 is <b>black</b>, so band ${n + 1} is black.`;
        else mt = `Now the <b>zeros</b> band. ${numStr(ohms)} is smaller than ${Dstr}, so instead of adding zeros we divide by ${e === -1 ? "10" : "100"}: ${Dstr} ${multVal(e)} = ${numStr(ohms)}. Divide by 10 is <b>gold</b> and divide by 100 is <b>silver</b>, so band ${n + 1} is ${lc(a.mult)}.`;
      }
      else if (e > 0) mt = `Now the <b>multiplier</b>. ${numStr(ohms)} is ${Dstr} with <b>${e} zero${e > 1 ? "s" : ""}</b> after it, so ${numStr(ohms)} = ${Dstr} ${multLong(e)}. In the colour code, ${multLong(e)} is <b>${lc(a.mult)}</b>, so band ${n + 1} is ${lc(a.mult)}.`;
      else if (e === 0) mt = `Now the <b>multiplier</b>. ${numStr(ohms)} is just ${Dstr}, with no zeros after it, so the multiplier is ×1. In the colour code, ×1 is <b>black</b>, so band ${n + 1} is black.`;
      else mt = `Now the <b>multiplier</b>. ${numStr(ohms)} is smaller than ${Dstr}, so we divide by ${e === -1 ? "10" : "100"}: ${Dstr} ${multLong(e)} = ${numStr(ohms)}. In the colour code, ${multLong(e)} is <b>${lc(a.mult)}</b>, so band ${n + 1} is ${lc(a.mult)}.`;
      P.push({
        label: multTitle(), band: n, row: a.mult, col: "mult", text: mt,
        short: `${multVal(e)} = ${C[a.mult].name}`,
        work: (cfg.zeros && e >= 0
          ? `<span class="mono">${Dstr}<b>${"0".repeat(e)}</b></span>: ${zeroStr(e)}`
          : `<span class="mono">${Dstr} ${multVal(e)} = ${numStr(ohms)}</span>`) + ` → band ${n + 1} is <b>${C[a.mult].name}</b>`
      });
      const tt = a.tol === "none"
        ? `You chose <b>±20%</b>. A ±20% resistor has <b>no tolerance band</b>, so the space on the right is left empty.`
        : `You chose <b>±${a.t}%</b>. In the colour code, ±${a.t}% is <b>${lc(a.tol)}</b>, so the last band is ${lc(a.tol)}. It is set apart from the others so you know which end to read from.`;
      P.push({
        label: "Tolerance", band: n + 1, row: a.tol, col: "tol", text: tt,
        short: `±${a.t}% = ${tName}`,
        work: `±${a.t}% → ${a.tol === "none" ? "<b>no tolerance band</b>" : `band ${n + 2} is <b>${tName}</b>`}`
      });
    }
    return P;
  }

  const bandNames = a => [...a.digits, a.mult, a.tol].map(k => C[k].name);

  // ---------------- Rendering ----------------
  function render() {
    const a = analyse();
    const P = buildPhases(a);
    const cur = sim.pos > 0 ? P[sim.pos - 1] : null;
    const finished = P.length > 0 && sim.pos >= P.length;
    const locked = sim.pos > 0;
    renderControls();
    renderResistor(a, P, cur, finished, locked);
    renderReadout(a, P, cur, finished);
    renderEditor(a, cur, locked);
    renderMsgs(a);
    renderTable(cur, locked);
    renderWork(a, P);
    renderPhases(a, P, finished);
    renderButtons(a, finished);
    $("res-card").classList.toggle("locked", locked);
  }

  function renderControls() {
    document.querySelectorAll("[data-mode]").forEach(b => {
      const on = b.dataset.mode === cfg.mode;
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
    });
    document.querySelectorAll("[data-z]").forEach(b => {
      const on = (b.dataset.z === "1") === cfg.zeros;
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
    });
    document.querySelectorAll("[data-n]").forEach(b => {
      const on = +b.dataset.n === cfg.n;
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
    });
    $("ex-desc").textContent = EXAMPLES[loadedKey].desc;
    $("res-hint").innerHTML = cfg.mode === "read"
      ? "Click a band on the resistor (or Tab to it and press Enter), then click a colour below or a colour in the table. The band you are changing is marked with a dashed outline and ▼."
      : "Type a value, then choose its unit and tolerance. The colour bands are worked out for you. Tick <b>Hide the answer</b> to work them out yourself first.";
    $("table-hint").innerHTML = cfg.mode === "read"
      ? "Click a colour in the table to use it for the band you are changing. The shaded column is the one that band uses."
      : `Find each digit in the <b>Digit</b> column, the ${cfg.zeros ? "number of zeros" : "multiplier"} in the <b>${multHead()}</b> column and the tolerance in the <b>Tolerance</b> column.`;
  }

  // Which bands are shown in Value → colours mode when the answer is hidden
  function revealed(P, finished) {
    if (cfg.mode === "read" || !cfg.hide || finished) return () => true;
    const done = new Set(P.slice(0, sim.pos).map(p => p.band));
    return b => done.has(b);
  }

  function renderResistor(a, P, cur, finished, locked) {
    const n = cfg.n, xs = BAND_X[n];
    const keys = cfg.mode === "read"
      ? [...cfg.digits.slice(0, n), cfg.mult, cfg.tol]
      : a.ok ? [...a.digits, a.mult, a.tol] : [...Array(n + 1).fill(null), cfg.mtol];
    const show = revealed(P, finished);
    const editable = cfg.mode === "read" && !locked;
    let s = `<defs>
      <clipPath id="body-clip"><path d="${BODY}"/></clipPath>
      <linearGradient id="g-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#efd9ad"/><stop offset="0.55" stop-color="#dcc08a"/><stop offset="1" stop-color="#b89558"/></linearGradient>
      <linearGradient id="g-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dc7c"/><stop offset="0.5" stop-color="#c9a227"/><stop offset="1" stop-color="#8f6f12"/></linearGradient>
      <linearGradient id="g-silver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f5f5f5"/><stop offset="0.5" stop-color="#bdbdbd"/><stop offset="1" stop-color="#858585"/></linearGradient>
      <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#fff"/><line x1="0" y1="0" x2="0" y2="8" stroke="#c4ccd4" stroke-width="3"/></pattern>
    </defs>
    <line x1="4" y1="100" x2="676" y2="100" stroke="#8f969e" stroke-width="7" stroke-linecap="round"/>
    <path d="${BODY}" fill="url(#g-body)"/>
    <g clip-path="url(#body-clip)">`;
    const marks = [];
    keys.forEach((k, b) => {
      const x = xs[b] - 12;
      if (!k || !show(b)) {
        s += `<rect x="${x}" y="40" width="24" height="120" fill="url(#hatch)" stroke="#5b6875" stroke-width="1.5" stroke-dasharray="4 3"/>`;
        marks.push(`<text class="q-mark" x="${xs[b]}" y="107" text-anchor="middle">?</text>`);
      } else if (k === "none") {
        s += `<rect x="${x}" y="40" width="24" height="120" fill="none" stroke="#8a6d3b" stroke-width="1.5" stroke-dasharray="5 4"/>`;
      } else {
        s += `<rect x="${x}" y="40" width="24" height="120" fill="${C[k].fill}" stroke="#1d2733" stroke-opacity="0.6" stroke-width="1.5"/>`;
      }
    });
    s += `</g><path d="${BODY}" fill="none" stroke="#8a6d3b" stroke-width="2"/>` + marks.join("");

    keys.forEach((k, b) => {
      const c = xs[b];
      if (editable && b === cfg.sel) {
        s += `<rect class="sel" x="${c - 17}" y="36" width="34" height="128" rx="4"/><text class="sel-mark" x="${c}" y="30" text-anchor="middle">▼</text>`;
      }
      if (cur && cur.band === b) {
        s += `<rect class="hl-glow pulse" x="${c - 17}" y="36" width="34" height="128" rx="4"/><rect class="hl" x="${c - 17}" y="36" width="34" height="128" rx="4"/>`;
      }
    });

    keys.forEach((k, b) => {
      const c = xs[b];
      const nm = !k || !show(b) ? "?" : C[k].name;
      const rl = b < n ? `Digit ${b + 1}` : b === n ? multTitle() : "Tolerance";
      const labels = `<text class="lbl-name" x="${c}" y="182" text-anchor="middle">${nm}</text><text class="lbl-role" x="${c}" y="200" text-anchor="middle">${rl}</text>`;
      if (cfg.mode === "read") {
        const aria = `Band ${b + 1}, ${roleName(b)}: ${nm === "?" ? "no colour chosen" : nm}.` + (editable ? " Press Enter to change it." : "");
        s += `<g class="bhit" data-b="${b}" tabindex="${editable ? 0 : -1}" role="button" aria-label="${aria}"${editable ? "" : ' aria-disabled="true"'}>
          <rect class="hitbox" x="${c - 26}" y="22" width="52" height="186" rx="5"/>${labels}</g>`;
      } else {
        s += `<g aria-hidden="true">${labels}</g>`;
      }
    });
    const svg = $("res-svg");
    svg.innerHTML = s;
    svg.classList.toggle("locked", !editable);
  }

  function renderReadout(a, P, cur, finished) {
    const ro = $("readout"), main = $("ro-main"), sub = $("ro-sub");
    let mainText, subText;
    if (cfg.mode === "read") {
      $("ro-label").textContent = "Resistance";
      main.classList.remove("names");
      if (!a.ok) { mainText = "? Ω"; subText = "Choose a colour for every band."; }
      else if (cfg.hide && !finished) { mainText = "? Ω"; subText = "Hidden: press <b>Step</b> to work it out."; }
      else {
        mainText = `${fmtOhms(a.ohms)} ±${a.t}%`;
        subText = (a.ohms >= 1000 ? `= ${numStr(a.ohms)} Ω · ` : "") + `real value between ${numStr(a.lo)} Ω and ${numStr(a.hi)} Ω`;
      }
    } else {
      $("ro-label").textContent = "Colour bands";
      main.classList.add("names");
      if (!a.ok) { mainText = "?"; subText = "Type a value the colour code can show."; }
      else {
        const show = revealed(P, finished);
        mainText = bandNames(a).map((nm, b) => show(b) ? nm : "?").join(", ");
        subText = `${fmtOhms(a.ohms)} ±${a.t}%` + (a.ohms >= 1000 ? ` = ${numStr(a.ohms)} Ω` : "");
      }
    }
    main.textContent = mainText;
    sub.innerHTML = subText;
    ro.classList.toggle("active", !!(cur && cur.target === "readout"));
    if (mainText !== lastReadout) {
      ro.classList.remove("flash"); void ro.offsetWidth; ro.classList.add("flash");
      lastReadout = mainText;
    }
  }

  function renderEditor(a, cur, locked) {
    const read = cfg.mode === "read";
    $("palette-box").hidden = !read;
    $("form-box").hidden = read;
    $("val").disabled = $("unit").disabled = $("mtol").disabled = locked;
    $("val").classList.toggle("bad", !read && !a.ok && cfg.val.trim() !== "");
    $("val-field").classList.toggle("active", !!(cur && cur.target === "value"));
    if (!read) return;
    const b = cfg.sel, r = role(b);
    const now = b < cfg.n ? cfg.digits[b] : b === cfg.n ? cfg.mult : cfg.tol;
    $("pal-title").innerHTML = locked
      ? "Press <b>Reset</b> to change the colours."
      : `Choose a colour for <b>band ${b + 1}</b> (${roleName(b)}):`;
    $("palette").innerHTML = ORDER.filter(k => validFor(k, r)).map(k => {
      const v = r === "digit" ? C[k].digit : r === "mult" ? multCell(C[k].mult) : tolStr(k);
      const sw = k === "none" ? `<span class="sw none"></span>` : `<span class="sw" style="background:${C[k].sw}"></span>`;
      return `<button type="button" data-k="${k}" aria-pressed="${k === now}"${locked ? " disabled" : ""}>${sw}<span>${C[k].name}</span><span class="pv">${v}</span></button>`;
    }).join("");
  }

  function renderMsgs(a) {
    $("msgs").innerHTML = a.errs.map(m => `<li class="err">${m}</li>`).join("") +
      a.warns.map(m => `<li class="warn">${m}</li>`).join("");
  }

  function renderTable(cur, locked) {
    const read = cfg.mode === "read";
    const selCol = read && !locked ? role(cfg.sel) : null;
    const onCol = cur && cur.col ? cur.col : selCol;
    const tag = c => (selCol === c && !cur) ? `<span class="col-tag">▼ band ${cfg.sel + 1}</span>` : "";
    const cls = c => onCol === c ? ' class="col-on"' : "";
    let h = `<thead><tr><th scope="col">Colour</th><th scope="col"${cls("digit")}>Digit${tag("digit")}</th><th scope="col"${cls("mult")}>${multHead()}${tag("mult")}</th><th scope="col"${cls("tol")}>Tolerance${tag("tol")}</th></tr></thead><tbody>`;
    ORDER.forEach(k => {
      const c = C[k];
      const sw = k === "none" ? `<span class="sw none"></span>` : `<span class="sw" style="background:${c.sw}"></span>`;
      const cell = (col, val) => {
        const act = cur && cur.row === k && cur.col === col;
        const classes = [onCol === col ? "col-on" : "", val === undefined ? "na" : "", act ? "active" : ""].filter(Boolean).join(" ");
        return `<td${classes ? ` class="${classes}"` : ""}>${val === undefined ? "–" : val}</td>`;
      };
      h += `<tr><td><button type="button" class="crow" data-k="${k}"${read && !locked ? "" : " disabled"} aria-label="${c.name}${read && !locked ? `: use for band ${cfg.sel + 1}` : ""}">${sw}${c.name}</button></td>` +
        cell("digit", c.digit) +
        cell("mult", c.mult === undefined ? undefined : multCell(c.mult)) +
        cell("tol", c.tol === undefined ? undefined : "±" + c.tol + "%") + "</tr>";
    });
    $("ctable").innerHTML = h + "</tbody>";
  }

  function renderWork(a, P) {
    const w = $("work");
    if (!a.ok) {
      w.innerHTML = `<li class="empty">${cfg.mode === "read" ? "Choose a colour for every band to see the working." : "Type a value the colour code can show to see the working."}</li>`;
      return;
    }
    if (sim.pos === 0) {
      w.innerHTML = cfg.hide
        ? `<li class="empty">Hidden. Press <b>Step</b> to build up the working one line at a time.</li>`
        : P.map(p => `<li>${p.work}</li>`).join("");
      return;
    }
    w.innerHTML = P.slice(0, sim.pos).map((p, i) => `<li${i === sim.pos - 1 ? ' class="on"' : ""}>${p.work}</li>`).join("");
  }

  function renderPhases(a, P, finished) {
    const n = cfg.n;
    const labels = P.length ? P.map(p => p.label)
      : cfg.mode === "read"
        ? [...Array(n)].map((_, i) => `Band ${i + 1}`).concat([multTitle(), "Tolerance", "Value"])
        : ["Ohms", ...[...Array(n)].map((_, i) => `Band ${i + 1}`), multTitle(), "Tolerance"];
    $("phases").innerHTML = labels.map((l, i) => {
      const st = i < sim.pos - 1 ? "done" : i === sim.pos - 1 ? "on" : "";
      return (i ? `<span class="parrow" aria-hidden="true">→</span>` : "") +
        `<span class="pbox ${st}"${st === "on" ? ' aria-current="step"' : ""}>${l}</span>`;
    }).join("");
  }

  function renderButtons(a, finished) {
    const can = a.ok && !finished;
    $("btn-step").disabled = !can || sim.running;
    $("btn-all").disabled = !can || sim.running;
    $("btn-run").disabled = !can && !sim.running;
    $("btn-run").textContent = sim.running ? "Pause" : "Run";
    $("btn-reset").disabled = sim.pos === 0 && !sim.running;
  }

  // ---------------- Explanation and log ----------------
  function explain(html, cls = "") {
    const e = $("explain");
    e.innerHTML = html;
    e.className = "explain" + (cls ? " " + cls : "");
  }
  function explainIdle() {
    const a = analyse();
    if (!a.ok && cfg.mode === "read") {
      explain("Choose a colour for each band: click a band on the resistor, then click a colour. Then press <b>Step</b> to work out the value.");
    } else if (!a.ok && !cfg.val.trim()) {
      explain("Type a resistance, choose its unit and tolerance, then press <b>Step</b> to work out the colour bands.");
    } else if (!a.ok) {
      explain("The colour code can't show this value: see the red message under the resistor. Change the value, then press <b>Step</b>.", "error");
    } else if (cfg.mode === "read") {
      explain(`Click a band on the resistor, then choose its colour. Press <b>Step</b> to work out the value one band at a time.${cfg.hide ? " The answer is hidden, so predict it first!" : ""}`);
    } else {
      explain(`Type a resistance and choose a tolerance. Press <b>Step</b> to work out the colour bands one at a time.${cfg.hide ? " The bands are hidden, so predict them first!" : ""}`);
    }
  }
  function log(html, cls = "") {
    const ol = $("log");
    const li = document.createElement("li");
    if (cls) li.className = cls;
    li.innerHTML = html;
    ol.appendChild(li);
    while (ol.children.length > 300) ol.removeChild(ol.firstChild);
    ol.scrollTop = ol.scrollHeight;
  }

  // ---------------- Run control ----------------
  function step() {
    const a = analyse();
    if (!a.ok) { explainIdle(); render(); return false; }
    const P = buildPhases(a);
    if (sim.pos >= P.length) return false;
    if (sim.pos === 0) {
      log(cfg.mode === "read"
        ? `Reading: ${esc(bandNames(a).join(", "))}`
        : `Making: ${esc(fmtOhms(a.ohms))} ±${a.t}%`, "cyc");
    }
    const ph = P[sim.pos];
    sim.pos++;
    log(`<span class="ph">${ph.label}</span>${ph.short}`);
    const last = sim.pos === P.length;
    if (last) {
      const res = `${fmtOhms(a.ohms)} ±${a.t}%`;
      const names = bandNames(a).map(x => x.toLowerCase());
      const fin = cfg.mode === "read"
        ? `<br><br><b>Finished:</b> ${esc(names.join(", "))} is <b>${res}</b>. Press <b>Reset</b> to step through it again. To try another resistor, press <b>Reset</b> and change the bands.`
        : `<br><br><b>Finished:</b> ${res} has the bands <b>${esc(names.join(", "))}</b>. Press <b>Reset</b> to step through it again, or press <b>Reset</b> and type a new value.`;
      explain(ph.text + fin, "done");
      log(cfg.mode === "read" ? `Result: ${res}` : `Bands: ${esc(bandNames(a).join(", "))}`, "end");
    } else {
      explain(ph.text);
    }
    render();
    return !last;
  }

  function stepAll() { stop(); while (step()) { /* keep going */ } }

  function run() {
    if (sim.running) { stop(); render(); return; }
    sim.running = true;
    render();
    tick();
  }
  function tick() {
    if (!sim.running) return;
    const more = step();
    if (!more) { stop(); render(); return; }
    sim.timer = setTimeout(tick, SPEEDS[$("speed").value - 1]);
  }
  function stop() {
    sim.running = false;
    clearTimeout(sim.timer);
    sim.timer = null;
  }
  function reset() {
    stop();
    sim.pos = 0;
    $("log").innerHTML = "";
    explainIdle();
    render();
  }

  // ---------------- Set-up changes ----------------
  function syncForm() {
    $("val").value = cfg.val;
    $("unit").value = String(cfg.unit);
    $("mtol").value = cfg.mtol;
    $("hide").checked = cfg.hide;
  }

  function loadExample(key) {
    const ex = EXAMPLES[key];
    const keep = cfg ? { mode: cfg.mode, hide: cfg.hide, n: cfg.n, zeros: cfg.zeros } : { mode: "read", hide: false, n: 2, zeros: false };
    const n = ex.n || keep.n;
    cfg = { mode: keep.mode, hide: keep.hide, zeros: keep.zeros, n, sel: 0, digits: [...ex.digits, null, null, null].slice(0, 3), mult: ex.mult, tol: ex.tol, val: "", unit: 1000, mtol: ex.tol || "gold" };
    if (ex.mult) setValueFrom(times(parseInt(ex.digits.map(k => C[k].digit).join(""), 10), C[ex.mult].mult));
    loadedKey = key;
    $("example").value = key;
    loadedSnap = snap();
    syncForm();
    reset();
  }

  function setMode(m) {
    if (m === cfg.mode) return;
    const a = analyse();
    if (a.ok) {
      if (m === "make") { setValueFrom(a.ohms); cfg.mtol = a.tol; }
      else { cfg.digits = [...a.digits, null, null, null].slice(0, 3); cfg.mult = a.mult; cfg.tol = a.tol; }
    }
    cfg.mode = m;
    cfg.sel = 0;
    syncForm();
    reset();
    if (a.ok) explain(m === "make"
      ? `Now type a value to see its colour bands. The resistor you had, <b>${fmtOhms(a.ohms)} ±${a.t}%</b>, has been carried over.`
      : `Now click the bands to change them. The resistor you had, <b>${fmtOhms(a.ohms)} ±${a.t}%</b>, has been carried over.`);
  }

  function setCount(n) {
    if (n === cfg.n) return;
    const a = analyse();
    let msg = "";
    if (cfg.mode === "read" && a.ok) {
      const enc = encode(a.ohms, n);
      if (enc.ok) {
        cfg.digits = [...enc.digits, null, null, null].slice(0, 3);
        cfg.mult = enc.mult;
        msg = `The same <b>${fmtOhms(a.ohms)}</b> resistor with ${n === 2 ? 3 : 4} colours is <b>${[...enc.digits, enc.mult].map(lc).join(", ")}</b>, then the tolerance band.` +
          (n === 3 ? " There is an extra digit band, so one less zero is added after the digits." : " There is one less digit band, so one more zero is added after the digits.");
        if (n === 3 && ["gold", "silver"].includes(cfg.tol)) msg += " Precision 5-band resistors usually have a brown (±1%) or red (±2%) tolerance band.";
      } else {
        cfg.digits = [null, null, null];
        cfg.mult = null;
        msg = `<b>${fmtOhms(a.ohms)}</b> can't be shown with ${n === 2 ? "3" : "4"} colours, because it ${n === 2 ? "needs " : ""}${n === 2 ? "three digits" : "is too small for 4 colours"}. The colour bands have been cleared: choose new ones.`;
      }
    } else if (cfg.mode === "read") {
      cfg.digits = cfg.digits.map((k, i) => i < Math.min(n, cfg.n) ? k : null);
    }
    cfg.n = n;
    cfg.sel = 0;
    reset();
    if (msg) explain(msg);
  }

  function setBand(b, k) {
    if (b < cfg.n) cfg.digits[b] = k;
    else if (b === cfg.n) cfg.mult = k;
    else cfg.tol = k;
  }

  function whyNot(k, b) {
    const r = role(b), nm = C[k].name;
    let why;
    if (r === "digit") why = k === "none"
      ? "Every digit band needs a colour."
      : `${nm} has no digit value. Gold and silver are only used for the ${cfg.zeros ? "number of zeros" : "multiplier"} band and the tolerance band, so they never come first. If you see gold or silver at one end, that end is the right-hand end.`;
    else if (r === "mult") why = `The ${roleName(b)} band always needs a colour.`;
    else why = `${nm} is not used for tolerance. 4-band resistors usually have gold (±5%) or silver (±10%). 5-band precision resistors usually have brown (±1%) or red (±2%).`;
    return `<b>${nm}</b> can't be used for band ${b + 1} (${roleName(b)}). ${why}`;
  }

  function chooseColour(k) {
    if (sim.pos > 0 || cfg.mode !== "read") return;
    const b = cfg.sel;
    if (!validFor(k, role(b))) { explain(whyNot(k, b), "error"); return; }
    setBand(b, k);
    const v = role(b) === "digit" ? `the digit <b>${C[k].digit}</b>` : role(b) === "mult" ? `<b>${multVal(C[k].mult)}</b>` : `<b>${tolStr(k)}</b>`;
    const from = b;
    if (cfg.sel < cfg.n + 1) cfg.sel++;
    render();
    explain(`Band ${from + 1} (${roleName(from)}) is now <b>${lc(k)}</b>, which means ${v}. ${analyse().ok ? "Press <b>Step</b> to work out the value one band at a time." : `Now choose band ${cfg.sel + 1}.`}`);
  }

  // ---------------- Wiring ----------------
  const sel = $("example");
  sel.innerHTML = Object.entries(EXAMPLES).map(([k, ex]) => `<option value="${k}">${esc(ex.name)}</option>`).join("");
  $("mtol").innerHTML = TOL_KEYS.map(k => `<option value="${k}">${tolStr(k)}</option>`).join("");

  sel.addEventListener("change", () => loadExample(sel.value));
  $("btn-step").addEventListener("click", () => { stop(); step(); });
  $("btn-all").addEventListener("click", stepAll);
  $("btn-run").addEventListener("click", run);
  $("btn-reset").addEventListener("click", reset);
  $("btn-reload").addEventListener("click", () => {
    if (snap() !== loadedSnap && !confirm("Put the resistor back to how the example started? Your changes will be lost.")) return;
    loadExample(loadedKey);
  });
  $("hide").addEventListener("change", e => { cfg.hide = e.target.checked; if (sim.pos === 0) explainIdle(); render(); });
  document.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => { stop(); setMode(b.dataset.mode); }));
  document.querySelectorAll("[data-n]").forEach(b => b.addEventListener("click", () => { stop(); setCount(+b.dataset.n); }));
  // Changing how the band is described doesn't change the resistor, so the run carries on
  document.querySelectorAll("[data-z]").forEach(b => b.addEventListener("click", () => {
    cfg.zeros = b.dataset.z === "1";
    render();
    if (sim.pos === 0) explain(cfg.zeros
      ? "The multiplier band is now shown as the <b>number of zeros</b> to write after the digits. Red means add 2 zeros, which is the same as ×100."
      : "The multiplier band is now shown as a <b>multiplier</b>. Red means ×100, which is the same as adding 2 zeros.");
    else {
      const ph = buildPhases(analyse())[sim.pos - 1];
      if (ph) explain(ph.text, $("explain").className.includes("done") ? "done" : "");
    }
  }));

  $("val").addEventListener("input", e => { cfg.val = e.target.value; render(); explainIdle(); });
  $("unit").addEventListener("change", e => { cfg.unit = +e.target.value; render(); explainIdle(); });
  $("mtol").addEventListener("change", e => { cfg.mtol = e.target.value; render(); explainIdle(); });
  $("val").addEventListener("keydown", e => { if (e.key === "Enter" && !$("btn-step").disabled) { stop(); step(); } });

  // Bands on the resistor
  const svg = $("res-svg");
  function pickBand(b, focus) {
    if (cfg.mode !== "read" || sim.pos > 0) return;
    cfg.sel = b;
    render();
    explain(`Band ${b + 1} is the <b>${roleName(b)}</b> band. Choose its colour below, or click a colour in the table.`);
    if (focus) svg.querySelector(`[data-b="${b}"]`)?.focus();
  }
  svg.addEventListener("click", e => {
    const g = e.target.closest(".bhit");
    if (g) pickBand(+g.dataset.b, false);
  });
  svg.addEventListener("keydown", e => {
    const g = e.target.closest(".bhit");
    if (!g) return;
    const b = +g.dataset.b;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickBand(b, true); }
    else if (e.key === "ArrowRight" && b < cfg.n + 1) { e.preventDefault(); pickBand(b + 1, true); }
    else if (e.key === "ArrowLeft" && b > 0) { e.preventDefault(); pickBand(b - 1, true); }
  });

  // Palette and table: event delegation
  $("palette").addEventListener("click", e => {
    const btn = e.target.closest("button[data-k]");
    if (!btn) return;
    chooseColour(btn.dataset.k);
    const again = $("palette").querySelector('button[aria-pressed="true"]') || $("palette").querySelector("button");
    again?.focus();
  });
  $("ctable").addEventListener("click", e => {
    const btn = e.target.closest("button[data-k]");
    if (btn) chooseColour(btn.dataset.k);
  });

  loadExample("r4k7");
})();

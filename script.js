
(function () {
  // Navigation between Calculator, Unit Converter, and History pages (PC + Mobile)
  const pages = {
    calculator: document.getElementById("page-calculator"),
    converter: document.getElementById("page-converter"),
    history: document.getElementById("page-history")
  };
  let activePage = "calculator";

  function switchPage(name) {
    activePage = name;
    Object.entries(pages).forEach(([k, el]) => { el.hidden = k !== name; });
    document.querySelectorAll(".nav-pill, .mobile-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.page === name);
    });
    if (name === "history") renderHistoryPage();
  }

  document.querySelectorAll(".nav-pill, .mobile-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchPage(btn.dataset.page));
  });

  // Shared Toast
  const toastEl = document.getElementById("toast");
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => { toastEl.hidden = true; }, 1800);
  }

  // Calculator State & Elements
  const mainDisplay = document.getElementById("mainDisplay");
  const exprHistoryLabel = document.getElementById("exprHistoryLabel");
  const livePreviewBadge = document.getElementById("livePreviewBadge");
  const errorBanner = document.getElementById("errorBanner");
  const errorText = document.getElementById("errorText");
  const errorClearBtn = document.getElementById("errorClearBtn");
  const sideTapeList = document.getElementById("sideTapeList");
  const clearTapeBtn = document.getElementById("clearTapeBtn");
  const copyActiveBtn = document.getElementById("copyActiveBtn");
  const ansChip = document.getElementById("ansChip");
  const memoryChip = document.getElementById("memoryChip");
  const memoryChipText = document.getElementById("memoryChipText");
  const memoryChipClear = document.getElementById("memoryChipClear");
  const angleToggleBtn = document.getElementById("angleToggleBtn");
  const sciDrawer = document.getElementById("sci-drawer");
  const tabStandard = document.getElementById("tab-standard");
  const tabScientific = document.getElementById("tab-scientific");
  const tabTape = document.getElementById("tab-tape");
  const tabTools = document.getElementById("tab-tools");
  const panelTape = document.getElementById("panel-tape");
  const panelTools = document.getElementById("panel-tools");
  const secondFnBtn = document.getElementById("secondFnBtn");

  let expression = "";
  let lastAnswer = 260.4;
  let memoryValue = null;
  let isDegree = true;
  let justEvaluated = false;
  let isSecondFn = false;

  let tape = [
    { expr: "240 × 1.085", result: "260.4", time: "2m ago", starred: true },
    { expr: "1,450 − 320", result: "1,130", time: "14m ago", starred: false },
    { expr: "4,800 ÷ 12", result: "400", time: "1h ago", starred: true }
  ];

  // Safe recursive-descent math parser
  function evaluateExpression(rawExpr) {
    if (!rawExpr || !rawExpr.trim()) return null;
    let s = rawExpr.replace(/,/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/π/g, String(Math.PI));
    while (/[+\-*/^(]$/.test(s)) s = s.slice(0, -1);
    if (!s) return null;
    let open = (s.match(/\(/g) || []).length, close = (s.match(/\)/g) || []).length;
    while (open > close) { s += ")"; close++; }

    const tokens = [];
    for (let i = 0; i < s.length;) {
      const ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9.]/.test(ch)) {
        let n = "";
        while (i < s.length && /[0-9.]/.test(s[i])) n += s[i++];
        tokens.push({ type: "num", value: parseFloat(n) });
        continue;
      }
      if (/[a-zA-Z]/.test(ch)) {
        let id = "";
        while (i < s.length && /[a-zA-Z]/.test(s[i])) id += s[i++];
        tokens.push({ type: "id", value: id.toLowerCase() });
        continue;
      }
      if ("+-*/^()%!".includes(ch)) { tokens.push({ type: "op", value: ch }); i++; continue; }
      throw new Error("Invalid character");
    }

    let pos = 0;
    const peek = () => tokens[pos], consume = () => tokens[pos++];
    function fact(n) {
      if (n < 0 || !Number.isInteger(n) || n > 170) throw new Error("Invalid factorial");
      let r = 1; for (let k = 2; k <= n; k++) r *= k; return r;
    }
    function parseExpr() {
      let l = parseTerm();
      while (peek() && peek().type === "op" && (peek().value === "+" || peek().value === "-")) {
        l = consume().value === "+" ? l + parseTerm() : l - parseTerm();
      }
      return l;
    }
    function parseTerm() {
      let l = parsePower();
      while (peek() && peek().type === "op" && (peek().value === "*" || peek().value === "/")) {
        const op = consume().value, r = parsePower();
        if (op === "/") { if (r === 0) throw new Error("Cannot divide by zero"); l /= r; } else l *= r;
      }
      return l;
    }
    function parsePower() {
      let b = parseUnary();
      if (peek() && peek().type === "op" && peek().value === "^") { consume(); b = Math.pow(b, parsePower()); }
      return b;
    }
    function parseUnary() {
      if (peek() && peek().type === "op" && (peek().value === "-" || peek().value === "+")) {
        return consume().value === "-" ? -parseUnary() : parseUnary();
      }
      let v = parsePrimary();
      while (peek() && peek().type === "op" && (peek().value === "%" || peek().value === "!")) {
        v = consume().value === "%" ? v / 100 : fact(v);
      }
      return v;
    }
    function parsePrimary() {
      const t = peek();
      if (!t) throw new Error("Incomplete");
      if (t.type === "num") { consume(); return t.value; }
      if (t.type === "id") {
        consume();
        if (t.value === "e") return Math.E;
        if (peek() && peek().value === "(") {
          consume();
          const a = parseExpr();
          if (!peek() || peek().value !== ")") throw new Error("Missing )");
          consume();
          const rad = isDegree ? (a * Math.PI) / 180 : a;
          if (t.value === "sin") return Math.sin(rad);
          if (t.value === "cos") return Math.cos(rad);
          if (t.value === "tan") return Math.tan(rad);
          if (t.value === "asin") return isDegree ? (Math.asin(a) * 180) / Math.PI : Math.asin(a);
          if (t.value === "acos") return isDegree ? (Math.acos(a) * 180) / Math.PI : Math.acos(a);
          if (t.value === "atan") return isDegree ? (Math.atan(a) * 180) / Math.PI : Math.atan(a);
          if (t.value === "sqrt") return Math.sqrt(a);
          if (t.value === "cbrt") return Math.cbrt(a);
          if (t.value === "abs") return Math.abs(a);
          if (t.value === "log") return Math.log10(a);
          if (t.value === "ln") return Math.log(a);
        }
        throw new Error("Syntax error");
      }
      if (t.type === "op" && t.value === "(") {
        consume();
        const v = parseExpr();
        if (!peek() || peek().value !== ")") throw new Error("Missing )");
        consume();
        return v;
      }
      throw new Error("Syntax error");
    }
    const res = parseExpr();
    if (!Number.isFinite(res)) throw new Error("Result undefined");
    return res;
  }

  function fmt(n) {
    const r = Math.round(n * 1e10) / 1e10;
    const p = String(r).split(".");
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return p.join(".");
  }

  function updateDisplay() {
    errorBanner.hidden = true;
    mainDisplay.textContent = expression || "0";
    if (!expression) { livePreviewBadge.textContent = ""; return; }
    try {
      const p = evaluateExpression(expression);
      livePreviewBadge.textContent = p !== null && String(p) !== expression ? "= " + fmt(p) : "";
    } catch { livePreviewBadge.textContent = ""; }
  }

  function appendToken(tok) {
    if (justEvaluated) {
      if (!"+−×÷^%".includes(tok)) expression = "";
      justEvaluated = false;
    }
    expression += tok;
    updateDisplay();
  }

  function evaluateFinal() {
    if (!expression) return;
    try {
      const v = evaluateExpression(expression);
      const f = fmt(v);
      exprHistoryLabel.textContent = expression + " =";
      tape.unshift({ expr: expression, result: f, time: "Just now", starred: false });
      expression = f.replace(/,/g, "");
      mainDisplay.textContent = f;
      livePreviewBadge.textContent = "";
      lastAnswer = v;
      justEvaluated = true;
      renderSideTape();
    } catch (err) {
      errorText.textContent = err.message || "Error";
      errorBanner.hidden = false;
    }
  }

  function clearAll() {
    expression = "";
    exprHistoryLabel.textContent = "Ready";
    livePreviewBadge.textContent = "";
    errorBanner.hidden = true;
    justEvaluated = false;
    mainDisplay.textContent = "0";
  }

  function renderSideTape() {
    if (!tape.length) {
      sideTapeList.innerHTML = `<div class="tape-row">No calculations yet.</div>`;
      return;
    }
    sideTapeList.innerHTML = tape.slice(0, 8).map((item, idx) => `
      <div class="tape-row" data-idx="${idx}">
        <div class="tape-row-head"><span class="tape-expr">${item.expr}</span><span>${item.time}</span></div>
        <div class="tape-result">= ${item.result}</div>
      </div>
    `).join("");
    sideTapeList.querySelectorAll(".tape-row").forEach((row) => {
      row.addEventListener("click", () => {
        const item = tape[Number(row.dataset.idx)];
        if (!item) return;
        expression = item.result.replace(/,/g, "");
        exprHistoryLabel.textContent = item.expr + " =";
        justEvaluated = true;
        updateDisplay();
        mainDisplay.textContent = item.result;
      });
    });
  }

  document.querySelectorAll(".calc-key").forEach((b) => {
    b.addEventListener("click", () => {
      const a = b.dataset.action;
      const val = isSecondFn && b.dataset.valAlt ? b.dataset.valAlt : b.dataset.val;
      const fn = isSecondFn && b.dataset.fnAlt ? b.dataset.fnAlt : b.dataset.fn;
      if (a === "clear") clearAll();
      else if (a === "backspace") { expression = expression.slice(0, -1); updateDisplay(); }
      else if (a === "negate") { expression = expression.startsWith("-") ? expression.slice(1) : "-" + expression; updateDisplay(); }
      else if (a === "equals") evaluateFinal();
      else if (fn) appendToken(fn);
      else if (val !== undefined) appendToken(val);
    });
  });

  document.querySelectorAll(".quick-mod").forEach((b) => {
    b.addEventListener("click", () => {
      expression = (expression || String(lastAnswer)) + " " + b.dataset.quick;
      evaluateFinal();
    });
  });

  document.querySelectorAll(".mem-key").forEach((b) => {
    b.addEventListener("click", () => {
      const op = b.dataset.mem;
      let val = lastAnswer || 0;
      try { val = evaluateExpression(expression) ?? val; } catch {}
      if (op === "mc") memoryValue = null;
      else if (op === "mr" && memoryValue !== null) appendToken(String(memoryValue));
      else if (op === "m+") memoryValue = (memoryValue ?? 0) + val;
      else if (op === "m-") memoryValue = (memoryValue ?? 0) - val;
      memoryChip.hidden = memoryValue === null;
      if (memoryValue !== null) memoryChipText.textContent = "M: " + fmt(memoryValue);
    });
  });

  memoryChipClear.addEventListener("click", () => { memoryValue = null; memoryChip.hidden = true; });
  ansChip.addEventListener("click", () => appendToken(String(lastAnswer)));
  errorClearBtn.addEventListener("click", clearAll);
  clearTapeBtn.addEventListener("click", () => { tape = []; renderSideTape(); });

  secondFnBtn.addEventListener("click", () => {
    isSecondFn = !isSecondFn;
    secondFnBtn.classList.toggle("active", isSecondFn);
    document.querySelectorAll(".sci-shift").forEach((b) => {
      b.textContent = isSecondFn ? b.dataset.labelAlt : b.dataset.label;
    });
  });

  tabStandard.addEventListener("click", () => {
    tabStandard.classList.add("active"); tabScientific.classList.remove("active");
    sciDrawer.hidden = true; angleToggleBtn.hidden = true;
  });
  tabScientific.addEventListener("click", () => {
    tabScientific.classList.add("active"); tabStandard.classList.remove("active");
    sciDrawer.hidden = false; angleToggleBtn.hidden = false;
  });
  angleToggleBtn.addEventListener("click", () => {
    isDegree = !isDegree; angleToggleBtn.textContent = isDegree ? "DEG" : "RAD";
  });

  tabTape.addEventListener("click", () => {
    tabTape.classList.add("active"); tabTools.classList.remove("active");
    panelTape.hidden = false; panelTools.hidden = true;
  });
  tabTools.addEventListener("click", () => {
    tabTools.classList.add("active"); tabTape.classList.remove("active");
    panelTools.hidden = false; panelTape.hidden = true;
  });

  // Unit Converter Page
  const UNITS = {
    length: { label: "Length", items: { mm: { name: "Millimeter", factor: 0.001 }, cm: { name: "Centimeter", factor: 0.01 }, m: { name: "Meter", factor: 1 }, km: { name: "Kilometer", factor: 1000 }, mi: { name: "Mile", factor: 1609.344 } }, defaults: ["km", "mi"] },
    mass: { label: "Mass", items: { g: { name: "Gram", factor: 0.001 }, kg: { name: "Kilogram", factor: 1 }, oz: { name: "Ounce", factor: 0.0283495 }, lb: { name: "Pound", factor: 0.453592 } }, defaults: ["kg", "lb"] },
    temperature: { label: "Temperature", items: { c: { name: "Celsius" }, f: { name: "Fahrenheit" }, k: { name: "Kelvin" } }, defaults: ["c", "f"] },
    data: { label: "Data", items: { kb: { name: "KB", factor: 1 / 1024 }, mb: { name: "MB", factor: 1 }, gb: { name: "GB", factor: 1024 }, tb: { name: "TB", factor: 1048576 } }, defaults: ["gb", "mb"] }
  };
  let activeCategory = "length";
  const categoryBar = document.getElementById("categoryBar");
  const fromUnitEl = document.getElementById("fromUnit");
  const toUnitEl = document.getElementById("toUnit");
  const fromValueEl = document.getElementById("fromValue");
  const toValueEl = document.getElementById("toValue");
  const formulaReadout = document.getElementById("formulaReadout");
  const swapUnitsBtn = document.getElementById("swapUnitsBtn");
  const matrixList = document.getElementById("matrixList");

  function convertVal(val, from, to, cat) {
    if (!Number.isFinite(val)) return 0;
    if (cat === "temperature") {
      let c = from === "f" ? (val - 32) * (5 / 9) : from === "k" ? val - 273.15 : val;
      return to === "f" ? c * (9 / 5) + 32 : to === "k" ? c + 273.15 : c;
    }
    const items = UNITS[cat].items;
    return (val * items[from].factor) / items[to].factor;
  }

  function renderCategories() {
    categoryBar.innerHTML = Object.entries(UNITS).map(([k, c]) => `
      <button type="button" data-cat="${k}" class="cat-btn ${k === activeCategory ? "active" : ""}">${c.label}</button>
    `).join("");
    categoryBar.querySelectorAll(".cat-btn").forEach((b) => {
      b.addEventListener("click", () => {
        activeCategory = b.dataset.cat;
        populateSelects(); renderCategories(); updateConvForward();
      });
    });
  }

  function populateSelects() {
    const cfg = UNITS[activeCategory];
    const html = Object.entries(cfg.items).map(([k, u]) => `<option value="${k}">${u.name} (${k})</option>`).join("");
    fromUnitEl.innerHTML = html; toUnitEl.innerHTML = html;
    fromUnitEl.value = cfg.defaults[0]; toUnitEl.value = cfg.defaults[1];
  }

  function updateConvForward() {
    const val = parseFloat(fromValueEl.value);
    const from = fromUnitEl.value, to = toUnitEl.value;
    toValueEl.value = Number.isFinite(val) ? String(Math.round(convertVal(val, from, to, activeCategory) * 1e6) / 1e6) : "";
    formulaReadout.textContent = `1 ${from} = ${Math.round(convertVal(1, from, to, activeCategory) * 1e6) / 1e6} ${to}`;
    matrixList.innerHTML = Object.entries(UNITS[activeCategory].items).map(([k, u]) => {
      const v = Math.round(convertVal(Number.isFinite(val) ? val : 0, from, k, activeCategory) * 1e6) / 1e6;
      return `<div class="matrix-row" data-copy="${v}"><span>${u.name}</span><strong class="tape-expr">${v}</strong></div>`;
    }).join("");
    matrixList.querySelectorAll(".matrix-row").forEach((r) => {
      r.addEventListener("click", () => {
        navigator.clipboard?.writeText(r.dataset.copy).catch(() => {});
        showToast("Copied " + r.dataset.copy);
      });
    });
  }

  fromValueEl.addEventListener("input", updateConvForward);
  fromUnitEl.addEventListener("change", updateConvForward);
  toUnitEl.addEventListener("change", updateConvForward);
  swapUnitsBtn.addEventListener("click", () => {
    const t = fromUnitEl.value; fromUnitEl.value = toUnitEl.value; toUnitEl.value = t; updateConvForward();
  });

  // History Page
  const historyList = document.getElementById("historyList");
  const historySearch = document.getElementById("historySearch");
  const filterStarredBtn = document.getElementById("filterStarredBtn");
  const clearHistoryPageBtn = document.getElementById("clearHistoryPageBtn");
  const statTotal = document.getElementById("statTotal");
  const statStarred = document.getElementById("statStarred");
  const statStarredSum = document.getElementById("statStarredSum");
  let showStarredOnly = false;

  function renderHistoryPage() {
    const q = historySearch.value.trim().toLowerCase();
    const filtered = tape.map((item, idx) => ({ item, idx })).filter(({ item }) => {
      if (showStarredOnly && !item.starred) return false;
      if (q && !item.expr.toLowerCase().includes(q) && !item.result.toLowerCase().includes(q)) return false;
      return true;
    });
    statTotal.textContent = String(tape.length);
    const starred = tape.filter((e) => e.starred);
    statStarred.textContent = String(starred.length);
    const sum = starred.reduce((a, e) => a + (parseFloat(String(e.result).replace(/,/g, "")) || 0), 0);
    statStarredSum.textContent = String(Math.round(sum * 1e6) / 1e6);

    if (!filtered.length) {
      historyList.innerHTML = `<div class="tape-row">No matching history entries.</div>`;
      return;
    }
    historyList.innerHTML = filtered.map(({ item, idx }) => `
      <div class="tape-row" data-idx="${idx}">
        <div class="tape-row-head">
          <span class="tape-expr">${item.expr}</span>
          <div>
            <span>${item.time}</span>
            <button type="button" class="star-btn ${item.starred ? "starred" : ""}" data-star="${idx}">${item.starred ? "★" : "☆"}</button>
          </div>
        </div>
        <div class="tape-result">= ${item.result}</div>
      </div>
    `).join("");

    historyList.querySelectorAll(".star-btn").forEach((b) => {
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        const i = Number(b.dataset.star);
        tape[i].starred = !tape[i].starred;
        renderHistoryPage(); renderSideTape();
      });
    });

    historyList.querySelectorAll(".tape-row").forEach((row) => {
      row.addEventListener("click", () => {
        const item = tape[Number(row.dataset.idx)];
        if (!item) return;
        expression = item.result.replace(/,/g, "");
        exprHistoryLabel.textContent = item.expr + " =";
        justEvaluated = true;
        switchPage("calculator");
        updateDisplay();
        mainDisplay.textContent = item.result;
      });
    });
  }

  historySearch.addEventListener("input", renderHistoryPage);
  filterStarredBtn.addEventListener("click", () => {
    showStarredOnly = !showStarredOnly;
    filterStarredBtn.classList.toggle("active", showStarredOnly);
    renderHistoryPage();
  });
  clearHistoryPageBtn.addEventListener("click", () => {
    tape = []; renderHistoryPage(); renderSideTape();
  });

  copyActiveBtn.addEventListener("click", () => {
    const val = activePage === "converter" ? (toValueEl.value || "0") : (mainDisplay.textContent || "0");
    navigator.clipboard?.writeText(val).catch(() => {});
    showToast("Copied " + val);
  });

  document.addEventListener("keydown", (e) => {
    if (activePage !== "calculator" || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const k = e.key;
    if (/^[0-9.]$/.test(k)) { e.preventDefault(); appendToken(k); }
    else if (k === "+") { e.preventDefault(); appendToken("+"); }
    else if (k === "-") { e.preventDefault(); appendToken("−"); }
    else if (k === "*") { e.preventDefault(); appendToken("×"); }
    else if (k === "/") { e.preventDefault(); appendToken("÷"); }
    else if (k === "%") { e.preventDefault(); appendToken("%"); }
    else if (k === "(" || k === ")") { e.preventDefault(); appendToken(k); }
    else if (k === "Enter" || k === "=") { e.preventDefault(); evaluateFinal(); }
    else if (k === "Backspace") { e.preventDefault(); expression = expression.slice(0, -1); updateDisplay(); }
    else if (k === "Escape" || k === "Delete") { e.preventDefault(); clearAll(); }
    else if (k.toLowerCase() === "c") { e.preventDefault(); copyActiveBtn.click(); }
  });

  renderSideTape();
  populateSelects();
  renderCategories();
  updateConvForward();
  updateDisplay();
})();


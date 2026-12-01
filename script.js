# `script.js`

Save this file in your project folder alongside `index.html` and `style.css`.

```javascript
(function () {
  const mainDisplay = document.getElementById("mainDisplay");
  const exprHistoryLabel = document.getElementById("exprHistoryLabel");
  const livePreviewBadge = document.getElementById("livePreviewBadge");
  const errorBanner = document.getElementById("errorBanner");
  const errorText = document.getElementById("errorText");
  const errorClearBtn = document.getElementById("errorClearBtn");
  const tapeList = document.getElementById("tapeList");
  const tapeCount = document.getElementById("tapeCount");
  const clearTapeBtn = document.getElementById("clearTapeBtn");
  const copyResultBtn = document.getElementById("copyResultBtn");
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
  const historySearch = document.getElementById("historySearch");
  const filterStarredBtn = document.getElementById("filterStarredBtn");
  const secondFnBtn = document.getElementById("secondFnBtn");
  const toastEl = document.getElementById("toast");

  let expression = "";
  let lastAnswer = 260.4;
  let memoryValue = null;
  let isDegree = true;
  let justEvaluated = false;
  let showStarredOnly = false;
  let isSecondFn = false;

  let tape = [
    { expr: "240 × 1.085", result: "260.4", time: "2m ago", starred: true },
    { expr: "1,450 − 320", result: "1,130", time: "14m ago", starred: false },
    { expr: "4,800 ÷ 12", result: "400", time: "1h ago", starred: false }
  ];

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      toastEl.hidden = true;
    }, 2000);
  }

  // Safe recursive-descent math parser (no eval)
  function evaluateExpression(rawExpr) {
    if (!rawExpr || !rawExpr.trim()) return null;

    let s = rawExpr
      .replace(/,/g, "")
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/−/g, "-")
      .replace(/π/g, String(Math.PI));

    while (/[+\-*/^(]$/.test(s)) s = s.slice(0, -1);
    if (!s) return null;

    let openCount = (s.match(/\(/g) || []).length;
    let closeCount = (s.match(/\)/g) || []).length;
    while (openCount > closeCount) {
      s += ")";
      closeCount++;
    }

    const tokens = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) {
        i++;
        continue;
      }
      if (/[0-9.]/.test(ch)) {
        let num = "";
        while (i < s.length && /[0-9.]/.test(s[i])) num += s[i++];
        if ((num.match(/\./g) || []).length > 1) throw new Error("Invalid number");
        tokens.push({ type: "num", value: parseFloat(num) });
        continue;
      }
      if (/[a-zA-Z]/.test(ch)) {
        let id = "";
        while (i < s.length && /[a-zA-Z]/.test(s[i])) id += s[i++];
        tokens.push({ type: "id", value: id.toLowerCase() });
        continue;
      }
      if ("+-*/^()%!".includes(ch)) {
        tokens.push({ type: "op", value: ch });
        i++;
        continue;
      }
      throw new Error("Invalid character");
    }

    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    function factorial(n) {
      if (n < 0 || !Number.isInteger(n) || n > 170) throw new Error("Invalid factorial");
      let r = 1;
      for (let k = 2; k <= n; k++) r *= k;
      return r;
    }

    function parseExpr() {
      let left = parseTerm();
      while (peek() && peek().type === "op" && (peek().value === "+" || peek().value === "-")) {
        const op = consume().value;
        const right = parseTerm();
        left = op === "+" ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parsePower();
      while (peek() && peek().type === "op" && (peek().value === "*" || peek().value === "/")) {
        const op = consume().value;
        const right = parsePower();
        if (op === "/") {
          if (right === 0) throw new Error("Cannot divide by zero");
          left = left / right;
        } else {
          left = left * right;
        }
      }
      return left;
    }

    function parsePower() {
      let base = parseUnary();
      if (peek() && peek().type === "op" && peek().value === "^") {
        consume();
        base = Math.pow(base, parsePower());
      }
      return base;
    }

    function parseUnary() {
      if (peek() && peek().type === "op" && (peek().value === "-" || peek().value === "+")) {
        const op = consume().value;
        const val = parseUnary();
        return op === "-" ? -val : val;
      }
      return parsePostfix();
    }

    function parsePostfix() {
      let val = parsePrimary();
      while (peek() && peek().type === "op" && (peek().value === "%" || peek().value === "!")) {
        const op = consume().value;
        val = op === "%" ? val / 100 : factorial(val);
      }
      return val;
    }

    function parsePrimary() {
      const t = peek();
      if (!t) throw new Error("Incomplete expression");
      if (t.type === "num") {
        consume();
        return t.value;
      }
      if (t.type === "id") {
        consume();
        if (t.value === "e") return Math.E;
        if (peek() && peek().type === "op" && peek().value === "(") {
          consume();
          const arg = parseExpr();
          if (!peek() || peek().value !== ")") throw new Error("Missing )");
          consume();
          const rad = isDegree ? (arg * Math.PI) / 180 : arg;
          if (t.value === "sin") return Math.sin(rad);
          if (t.value === "cos") return Math.cos(rad);
          if (t.value === "tan") return Math.tan(rad);
          if (t.value === "asin") return isDegree ? (Math.asin(arg) * 180) / Math.PI : Math.asin(arg);
          if (t.value === "acos") return isDegree ? (Math.acos(arg) * 180) / Math.PI : Math.acos(arg);
          if (t.value === "atan") return isDegree ? (Math.atan(arg) * 180) / Math.PI : Math.atan(arg);
          if (t.value === "sqrt") return Math.sqrt(arg);
          if (t.value === "cbrt") return Math.cbrt(arg);
          if (t.value === "abs") return Math.abs(arg);
          if (t.value === "log") return Math.log10(arg);
          if (t.value === "ln") return Math.log(arg);
        }
        throw new Error("Unknown function");
      }
      if (t.type === "op" && t.value === "(") {
        consume();
        const val = parseExpr();
        if (!peek() || peek().value !== ")") throw new Error("Missing )");
        consume();
        return val;
      }
      throw new Error("Syntax error");
    }

    const res = parseExpr();
    if (pos < tokens.length || !Number.isFinite(res)) throw new Error("Syntax error");
    return res;
  }

  function formatNumber(num) {
    const rounded = Math.round(num * 1e10) / 1e10;
    const parts = String(rounded).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }

  function updateDisplay() {
    errorBanner.hidden = true;
    mainDisplay.textContent = expression || "0";
    if (!expression) {
      livePreviewBadge.textContent = "";
      return;
    }
    try {
      const preview = evaluateExpression(expression);
      livePreviewBadge.textContent =
        preview !== null && String(preview) !== expression.replace(/,/g, "")
          ? "= " + formatNumber(preview)
          : "";
    } catch {
      livePreviewBadge.textContent = "";
    }
  }

  function appendToken(token) {
    const isOp = "+−×÷^%".includes(token);
    if (justEvaluated) {
      if (!isOp) expression = "";
      justEvaluated = false;
    }
    const last = expression.slice(-1);
    if ("+−×÷^".includes(token) && "+−×÷^".includes(last)) {
      expression = expression.slice(0, -1) + token;
      updateDisplay();
      return;
    }
    if (token === "." && /\.\d*$/.test(expression)) return;
    expression += token;
    updateDisplay();
  }

  function evaluateFinal() {
    if (!expression) return;
    try {
      const val = evaluateExpression(expression);
      if (val === null) return;
      const formatted = formatNumber(val);
      exprHistoryLabel.textContent = expression + " =";
      tape.unshift({ expr: expression, result: formatted, time: "Just now", starred: false });
      expression = formatted.replace(/,/g, "");
      mainDisplay.textContent = formatted;
      livePreviewBadge.textContent = "";
      lastAnswer = val;
      justEvaluated = true;
      renderTape();
    } catch (err) {
      errorText.textContent = err.message || "Invalid expression";
      errorBanner.hidden = false;
      livePreviewBadge.textContent = "";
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

  function backspace() {
    if (justEvaluated) return clearAll();
    expression = expression.slice(0, -1);
    updateDisplay();
  }

  function negateCurrent() {
    if (!expression) expression = "-";
    else expression = expression.startsWith("-") ? expression.slice(1) : "-" + expression;
    updateDisplay();
  }

  function renderTape() {
    const q = historySearch.value.trim().toLowerCase();
    const filtered = tape
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => {
        if (showStarredOnly && !item.starred) return false;
        if (q && !item.expr.toLowerCase().includes(q) && !item.result.toLowerCase().includes(q)) return false;
        return true;
      });

    tapeCount.textContent = `${filtered.length} ${filtered.length === 1 ? "entry" : "entries"}`;
    if (!filtered.length) {
      tapeList.innerHTML = `<div class="tape-row">No matching history entries.</div>`;
      return;
    }

    tapeList.innerHTML = filtered
      .map(
        ({ item, idx }) => `
      <div class="tape-row" data-tape-idx="${idx}" tabindex="0" role="button">
        <div class="tape-row-head">
          <span class="tape-expr">${item.expr}</span>
          <div>
            <span>${item.time}</span>
            <button type="button" class="star-btn ${item.starred ? "starred" : ""}" data-star-idx="${idx}" aria-label="Star entry">${item.starred ? "★" : "☆"}</button>
          </div>
        </div>
        <div class="tape-result">= ${item.result}</div>
      </div>
    `
      )
      .join("");

    tapeList.querySelectorAll(".star-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const i = Number(btn.dataset.starIdx);
        tape[i].starred = !tape[i].starred;
        renderTape();
      });
    });

    tapeList.querySelectorAll(".tape-row").forEach((row) => {
      row.addEventListener("click", () => {
        const item = tape[Number(row.dataset.tapeIdx)];
        expression = item.result.replace(/,/g, "");
        exprHistoryLabel.textContent = item.expr + " =";
        justEvaluated = true;
        updateDisplay();
        mainDisplay.textContent = item.result;
        showToast("Inserted " + item.result);
      });
    });
  }

  document.querySelectorAll(".calc-key").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.action;
      const val = isSecondFn && btn.dataset.valAlt ? btn.dataset.valAlt : btn.dataset.val;
      const fn = isSecondFn && btn.dataset.fnAlt ? btn.dataset.fnAlt : btn.dataset.fn;
      if (action === "clear") clearAll();
      else if (action === "backspace") backspace();
      else if (action === "negate") negateCurrent();
      else if (action === "equals") evaluateFinal();
      else if (fn) appendToken(fn);
      else if (val !== undefined) appendToken(val);
    });
  });

  document.querySelectorAll(".quick-mod").forEach((btn) => {
    btn.addEventListener("click", () => {
      expression = (expression || String(lastAnswer)) + " " + btn.dataset.quick;
      evaluateFinal();
    });
  });

  document.querySelectorAll(".mem-key").forEach((btn) => {
    btn.addEventListener("click", () => {
      const op = btn.dataset.mem;
      let val = lastAnswer || 0;
      try {
        val = evaluateExpression(expression) ?? val;
      } catch {}
      if (op === "mc") memoryValue = null;
      else if (op === "mr" && memoryValue !== null) appendToken(String(memoryValue));
      else if (op === "m+") memoryValue = (memoryValue ?? 0) + val;
      else if (op === "m-") memoryValue = (memoryValue ?? 0) - val;

      memoryChip.hidden = memoryValue === null;
      if (memoryValue !== null) memoryChipText.textContent = "M: " + formatNumber(memoryValue);
    });
  });

  memoryChipClear.addEventListener("click", () => {
    memoryValue = null;
    memoryChip.hidden = true;
  });

  ansChip.addEventListener("click", () => appendToken(String(lastAnswer)));
  errorClearBtn.addEventListener("click", clearAll);
  clearTapeBtn.addEventListener("click", () => {
    tape = [];
    renderTape();
  });

  copyResultBtn.addEventListener("click", () => {
    const text = mainDisplay.textContent || "0";
    navigator.clipboard?.writeText(text).catch(() => {});
    showToast("Copied " + text);
  });

  historySearch.addEventListener("input", renderTape);
  filterStarredBtn.addEventListener("click", () => {
    showStarredOnly = !showStarredOnly;
    filterStarredBtn.classList.toggle("active", showStarredOnly);
    renderTape();
  });

  secondFnBtn.addEventListener("click", () => {
    isSecondFn = !isSecondFn;
    secondFnBtn.classList.toggle("active", isSecondFn);
    document.querySelectorAll(".sci-shift").forEach((b) => {
      b.textContent = isSecondFn ? b.dataset.labelAlt : b.dataset.label;
    });
  });

  function setCalcMode(isSci) {
    tabStandard.classList.toggle("active", !isSci);
    tabScientific.classList.toggle("active", isSci);
    sciDrawer.hidden = !isSci;
    angleToggleBtn.hidden = !isSci;
  }

  tabStandard.addEventListener("click", () => setCalcMode(false));
  tabScientific.addEventListener("click", () => setCalcMode(true));

  angleToggleBtn.addEventListener("click", () => {
    isDegree = !isDegree;
    angleToggleBtn.textContent = isDegree ? "DEG" : "RAD";
  });

  tabTape.addEventListener("click", () => {
    tabTape.classList.add("active");
    tabTools.classList.remove("active");
    panelTape.hidden = false;
    panelTools.hidden = true;
  });

  tabTools.addEventListener("click", () => {
    tabTools.classList.add("active");
    tabTape.classList.remove("active");
    panelTools.hidden = false;
    panelTape.hidden = true;
  });

  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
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
    else if (k === "Backspace") { e.preventDefault(); backspace(); }
    else if (k === "Escape" || k === "Delete") { e.preventDefault(); clearAll(); }
    else if (k.toLowerCase() === "c") { e.preventDefault(); copyResultBtn.click(); }
  });

  setCalcMode(true);
  renderTape();
  updateDisplay();
})();
```

(function () {
  "use strict";

  var STORAGE_KEY = "calcease-history";
  var MAX_HISTORY = 10;
  var OPS = ["+", "−", "×", "÷"];

  var expr = "";            // what the person has typed
  var justEvaluated = false; // true right after pressing =
  var lastExpr = "";        // the sum behind the last result
  var history = [];

  var $ = function (id) { return document.getElementById(id); };
  var subLine = $("subLine");
  var mainLine = $("mainLine");
  var calcStatus = $("calcStatus");
  var historyList = $("historyList");
  var historyEmpty = $("historyEmpty");
  var clearHistoryBtn = $("clearHistory");

  // ---------- Safe expression evaluator (no eval) ----------
  function evaluate(input) {
    var tokens = input.match(/\d+\.?\d*|\.\d+|[+−×÷%]/g) || [];
    if (tokens.join("") !== input) throw new Error("That sum isn't valid.");
    var pos = 0;

    function peek() { return tokens[pos]; }
    function next() { return tokens[pos++]; }

    function factor() {
      var t = next();
      if (t === undefined) throw new Error("Add a number after the operator.");
      if (t === "−") return -factor();
      if (!/^[\d.]/.test(t)) throw new Error("That sum isn't valid.");
      var v = parseFloat(t);
      while (peek() === "%") { next(); v = v / 100; }
      return v;
    }
    function term() {
      var v = factor();
      while (peek() === "×" || peek() === "÷") {
        var op = next();
        var r = factor();
        if (op === "÷" && r === 0) throw new Error("Can't divide by zero.");
        v = op === "×" ? v * r : v / r;
      }
      return v;
    }
    function sum() {
      var v = term();
      while (peek() === "+" || peek() === "−") {
        var op = next();
        var r = term();
        v = op === "+" ? v + r : v - r;
      }
      return v;
    }

    var result = sum();
    if (pos < tokens.length) throw new Error("That sum isn't valid.");
    if (!isFinite(result)) throw new Error("The result is too large to show.");
    return String(Number(result.toPrecision(12)));
  }

  // ---------- Display ----------
  function setStatus(msg, type) {
    calcStatus.textContent = msg;
    calcStatus.className = "calc-status " + (type || "");
  }

  function render() {
    mainLine.classList.remove("is-error");
    if (justEvaluated) {
      subLine.textContent = lastExpr + " =";
      mainLine.textContent = expr;
      return;
    }
    mainLine.textContent = expr || "0";
    var preview = "";
    if (/[+−×÷%]/.test(expr)) {
      try { preview = "= " + evaluate(expr); } catch (e) { preview = ""; }
    }
    subLine.textContent = preview || "\u00a0";
  }

  // ---------- Input handling ----------
  function lastChar() { return expr.charAt(expr.length - 1); }
  function endsWithOp() { return OPS.indexOf(lastChar()) !== -1; }

  function pressDigit(d) {
    if (justEvaluated) { expr = ""; justEvaluated = false; }
    if (lastChar() === "%") return;
    var m = expr.match(/(\d*\.?\d*)$/);
    if (m && m[1] === "0") { expr = expr.slice(0, -1); }
    expr += d;
  }

  function pressDot() {
    if (justEvaluated) { expr = ""; justEvaluated = false; }
    if (lastChar() === "%") return;
    var m = expr.match(/(\d*\.?\d*)$/);
    if (m && m[1].indexOf(".") !== -1) return;
    if (expr === "" || endsWithOp()) expr += "0";
    expr += ".";
  }

  function pressOp(op) {
    if (justEvaluated) { justEvaluated = false; }
    if (expr === "") { if (op === "−") expr = "−"; return; }
    if (expr === "−") return;
    if (endsWithOp()) { expr = expr.slice(0, -1) + op; return; }
    expr += op;
  }

  function pressPercent() {
    if (justEvaluated) { justEvaluated = false; }
    if (/[\d%]$/.test(expr)) expr += "%";
  }

  function clearAll() {
    expr = ""; justEvaluated = false; lastExpr = "";
    setStatus("Cleared.", "ok");
    render();
  }

  function backspace() {
    if (justEvaluated) { clearAll(); return; }
    expr = expr.slice(0, -1);
    setStatus("");
    render();
  }

  function equals() {
    if (!expr || justEvaluated) return;
    if (endsWithOp() && expr !== "−") {
      showError("Add a number after the operator, then press =.");
      return;
    }
    if (!/[+−×÷%]/.test(expr)) { setStatus("Type a sum first, like 12 × 8.", "bad"); return; }
    try {
      var result = evaluate(expr);
      lastExpr = expr;
      expr = result;
      justEvaluated = true;
      addHistory(lastExpr, result);
      setStatus("Result: " + result, "ok");
      render();
    } catch (e) {
      showError(e.message);
    }
  }

  function showError(msg) {
    setStatus(msg, "bad");
    mainLine.classList.add("is-error");
    mainLine.textContent = msg;
  }

  function handleKey(key) {
    setStatus("");
    if (/^\d$/.test(key)) pressDigit(key);
    else if (key === ".") pressDot();
    else if (key === "%") pressPercent();
    else if (OPS.indexOf(key) !== -1) pressOp(key);
    render();
  }

  // ---------- History ----------
  function loadHistory() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      history = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(history)) history = [];
    } catch (e) { history = []; }
  }
  function saveHistory() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(history)); } catch (e) { /* ignore */ }
  }
  function addHistory(e, r) {
    history.unshift({ expr: e, result: r });
    history = history.slice(0, MAX_HISTORY);
    saveHistory();
    renderHistory();
  }
  function renderHistory() {
    historyList.innerHTML = "";
    var has = history.length > 0;
    historyEmpty.hidden = has;
    clearHistoryBtn.hidden = !has;
    history.forEach(function (item) {
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "history-item";
      btn.setAttribute("aria-label", item.expr + " equals " + item.result + ". Use this result.");
      var a = document.createElement("span");
      a.className = "h-expr"; a.textContent = item.expr;
      var b = document.createElement("span");
      b.className = "h-res"; b.textContent = "= " + item.result;
      btn.appendChild(a); btn.appendChild(b);
      btn.addEventListener("click", function () {
        expr = item.result; justEvaluated = false; lastExpr = "";
        setStatus("Loaded " + item.result + " into the calculator.", "ok");
        render();
      });
      li.appendChild(btn);
      historyList.appendChild(li);
    });
  }

  // ---------- Events ----------
  $("keys").addEventListener("click", function (e) {
    var btn = e.target.closest("button");
    if (!btn) return;
    var action = btn.getAttribute("data-action");
    if (action === "clear") clearAll();
    else if (action === "back") backspace();
    else if (action === "equals") equals();
    else if (btn.hasAttribute("data-key")) handleKey(btn.getAttribute("data-key"));
  });

  document.addEventListener("keydown", function (e) {
    var t = e.target;
    var tag = t && t.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    var k = e.key;
    var map = { "-": "−", "*": "×", "x": "×", "X": "×", "/": "÷" };
    if (/^\d$/.test(k) || k === "." || k === "+" || k === "%") { e.preventDefault(); handleKey(k); }
    else if (map[k]) { e.preventDefault(); handleKey(map[k]); }
    else if (k === "=" ) { e.preventDefault(); equals(); }
    else if (k === "Enter" && tag !== "BUTTON" && tag !== "A") { e.preventDefault(); equals(); }
    else if (k === "Backspace") { e.preventDefault(); backspace(); }
    else if (k === "Escape") {
      if (mainNav.classList.contains("open")) { closeNav(); navToggle.focus(); }
      else clearAll();
    }
  });

  $("copyBtn").addEventListener("click", function () {
    if (!justEvaluated) { setStatus("Nothing to copy yet. Press = to get a result first.", "bad"); return; }
    var text = expr;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { setStatus("Copied " + text + " to your clipboard.", "ok"); },
        function () { setStatus("Couldn't copy. Select the result and copy it manually.", "bad"); }
      );
    } else {
      setStatus("Copying isn't supported in this browser.", "bad");
    }
  });

  clearHistoryBtn.addEventListener("click", function () {
    history = []; saveHistory(); renderHistory();
    setStatus("History cleared.", "ok");
  });

  $("tryExample").addEventListener("click", function () {
    expr = "48÷6+2"; justEvaluated = false;
    equals();
  });

  // ---------- Percentage helper ----------
  var pctForm = $("percentForm");
  var pctEl = $("pct");
  var baseEl = $("base");
  var pctStatus = $("percentStatus");
  var sendBtn = $("sendToCalc");
  var pctResult = "";

  function fieldError(input, msg) {
    var err = $(input.id + "Error");
    err.textContent = msg; err.hidden = !msg;
    if (msg) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
  }
  function formStatus(msg, type) { pctStatus.textContent = msg; pctStatus.className = "form-status " + (type || ""); }

  pctForm.addEventListener("submit", function (e) {
    e.preventDefault();
    sendBtn.hidden = true;
    var bad = null;
    fieldError(pctEl, ""); fieldError(baseEl, "");
    if (pctEl.value.trim() === "" || isNaN(Number(pctEl.value))) { fieldError(pctEl, "Enter a percent, for example 15."); bad = bad || pctEl; }
    if (baseEl.value.trim() === "" || isNaN(Number(baseEl.value))) { fieldError(baseEl, "Enter a number, for example 80."); bad = bad || baseEl; }
    if (bad) { formStatus("Couldn't work it out. Fix the highlighted fields.", "bad"); bad.focus(); return; }

    var p = Number(pctEl.value), b = Number(baseEl.value);
    pctResult = String(Number(((p / 100) * b).toPrecision(12)));
    formStatus(p + "% of " + b + " is " + pctResult + ".", "ok");
    sendBtn.hidden = false;
  });
  [pctEl, baseEl].forEach(function (el) { el.addEventListener("input", function () { fieldError(el, ""); }); });

  sendBtn.addEventListener("click", function () {
    expr = pctResult.replace("-", "−"); justEvaluated = false; lastExpr = "";
    setStatus("Loaded " + pctResult + " into the calculator.", "ok");
    render();
    var calc = $("calculator");
    calc.scrollIntoView();
    calc.focus();
  });

  // ---------- Mobile nav ----------
  var navToggle = $("navToggle");
  var mainNav = $("mainNav");
  function closeNav() { mainNav.classList.remove("open"); navToggle.setAttribute("aria-expanded", "false"); }
  navToggle.addEventListener("click", function () {
    var open = mainNav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(open));
  });
  mainNav.addEventListener("click", function (e) { if (e.target.tagName === "A") closeNav(); });

  // ---------- Start ----------
  loadHistory();
  renderHistory();
  render();
})();

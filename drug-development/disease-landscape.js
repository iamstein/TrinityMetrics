/* Disease Landscape: a scatter of prevalence against 5-year mortality, a
   collapsible tree of the same diseases, and a details panel with the
   sources. Data comes from disease-data.js (window.DISEASE_LANDSCAPE).

   The scatter shows every disease that has both figures. The tree shows all
   of them, including the ones with only a mortality figure and the cancer
   stages, so it doubles as the table view of the chart. Selecting a disease
   in either one selects it in the other. */
(function () {
  "use strict";

  var D = window.DISEASE_LANDSCAPE;
  var root = document.getElementById("dl-app");
  if (!D || !root) { return; }

  var POP = D.population;
  var SVGNS = "http://www.w3.org/2000/svg";
  var CATS = {
    cancer: { label: "Cancer", color: "var(--dl-series-1)" },
    autoimmune: { label: "Autoimmune", color: "var(--dl-series-2)" },
    other: { label: "Other chronic disease", color: "var(--dl-other)" }
  };

  // ---- prepare the tree -----------------------------------------------

  var nodes = [], byId = {}, nextId = 0;
  (function walk(n, parent, depth, cat) {
    n.id = "n" + (nextId++);
    n.parent = parent;
    n.depth = depth;
    n.cat = n.cat || cat;
    n.order = nodes.length;
    nodes.push(n);
    byId[n.id] = n;
    (n.children || []).forEach(function (c) { walk(c, n, depth + 1, n.cat); });
  })(D.tree, null, 0, null);

  function lo(v) { return Array.isArray(v) ? v[0] : v; }
  function hi(v) { return Array.isArray(v) ? v[1] : v; }
  function prevMid(n) {
    var v = n.prev;
    return Array.isArray(v) ? Math.sqrt(v[0] * v[1]) : v;
  }
  function mortMid(n) {
    if (n.mortMid != null) { return n.mortMid; }
    var v = n.mort;
    return Array.isArray(v) ? (v[0] + v[1]) / 2 : v;
  }
  // A dot needs both figures, and the middle of its prevalence range must be
  // on the axis, which starts at 10,000.
  function plotted(n) { return !n.children && n.prev != null && n.mort != null && prevMid(n) >= X0; }

  // A search matches a disease by its name or short name, or by the name of
  // any group it sits in, so "lymphoma" or "SARD" finds the whole group.
  function norm(t) { return String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function matches(n) {
    var q = norm(state.query).trim();
    if (!q) { return true; }
    for (var p = n; p && p.depth > 0; p = p.parent) {
      if (norm(p.name).indexOf(q) >= 0 || (p.short && norm(p.short).indexOf(q) >= 0)) { return true; }
    }
    return false;
  }
  function searching() { return !!state.query.trim(); }

  // ---- formatting -----------------------------------------------------

  function sig2(x) {
    if (x >= 1e6) { return (Math.round(x / 1e5) / 10).toFixed(1).replace(/\.0$/, "") + " million"; }
    var p = Math.pow(10, Math.floor(Math.log10(x)) - 1);
    return Math.round(Math.round(x / p) * p).toLocaleString("en-US");
  }
  function pct(x) {
    var p = 100 * x / POP;
    return (p >= 1 ? p.toFixed(2) : String(Number(p.toPrecision(2)))) + "%";
  }
  function fmtPrev(n) {
    if (n.prev == null) { return "–"; }
    if (Array.isArray(n.prev)) { return sig2(n.prev[0]) + "–" + sig2(n.prev[1]); }
    return n.prev.toLocaleString("en-US");
  }
  function fmtPct(n) {
    if (n.prev == null) { return "–"; }
    if (Array.isArray(n.prev)) { return pct(n.prev[0]).replace("%", "") + "–" + pct(n.prev[1]); }
    return pct(n.prev);
  }
  function fmtMort(n) {
    if (n.mort == null) { return "–"; }
    if (Array.isArray(n.mort)) {
      return (n.mortMid != null ? n.mortMid + "% (" + n.mort[0] + "–" + n.mort[1] + ")" : n.mort[0] + "–" + n.mort[1] + "%");
    }
    return n.mort + "%";
  }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function measureText(m) {
    if (m === "relative") { return "Not all-cause: 100 minus 5-year relative survival, which counts only the deaths the cancer adds"; }
    if (m === "gbd") {
      return "Not all-cause: derived from GBD's deaths a year attributed to the disease, divided by the people living with it, " +
        "over 5 years at a constant rate. Counts deaths from the disease only, among everyone who has it, long-term survivors included";
    }
    if (m === "derived") {
      return "All-cause: derived from a published death rate or median survival from any cause, assuming a constant rate";
    }
    return "All-cause: 5-year mortality in a patient cohort, counting deaths from every cause, not only the disease";
  }

  // ---- state ----------------------------------------------------------

  var state = {
    selected: null,
    hidden: {},
    sort: "grouped",
    query: "",
    open: {},
    excess: false
  };
  // The excess view swaps each entry's mortality for the part the disease
  // adds (see disease-data.js); entries with no way to work it out lose
  // their dot in that view.
  nodes.forEach(function (n) { if (!n.children) { n.measured = { mort: n.mort, mid: n.mortMid }; } });
  function applyMeasure() {
    nodes.forEach(function (n) {
      if (n.children) { return; }
      var e = state.excess && n.excess ? n.excess : null;
      n.mort = e ? e.mort : n.measured.mort;
      n.mortMid = e ? e.mid : n.measured.mid;
    });
  }
  function excessText(n) {
    var e = n.excess;
    if (!e || e.basis === "same") { return null; }
    if (e.basis === "none") { return "Not worked out: the source gives no matched controls and no age."; }
    return (Array.isArray(e.mort) ? e.mort[0] + "–" + e.mort[1] : e.mort) + "%: the figure above less " + e.minus + "%, " +
      (e.basis === "control" ? "the 5-year mortality of matched people without it in the same study" :
        "US deaths over five years from age " + e.age + " in the 2022 US life table, since the study had no matched controls") +
      ". Below zero is shown as 0.";
  }
  nodes.forEach(function (n) { if (n.children && n.depth <= 2) { state.open[n.id] = true; } });

  // ---- the scatter ----------------------------------------------------

  // The chart is drawn at the width it is shown, so text keeps its size on
  // a phone; it is redrawn when that width changes.
  var W = 760, H = 440, M = { l: 50, r: 14, t: 14, b: 50 };
  function fitSize() {
    var w = Math.round(svg.getBoundingClientRect().width) || 760;
    W = Math.max(320, Math.min(1100, w));
    H = Math.round(W < 600 ? W * 0.95 : W * 0.56);
  }
  var X0 = 1e4, X1 = 1e8;
  function sx(v) { return M.l + (Math.log10(v) - Math.log10(X0)) / (Math.log10(X1) - Math.log10(X0)) * (W - M.l - M.r); }
  function sy(v) { return M.t + (1 - v / 100) * (H - M.t - M.b); }

  var svg = root.querySelector(".dl-chart svg");
  var tip = root.querySelector(".dl-tip");
  var legend = root.querySelector(".dl-legend");

  function el(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) { e.setAttribute(k, attrs[k]); }
    if (parent) { parent.appendChild(e); }
    return e;
  }

  function drawChart() {
    fitSize();
    while (svg.firstChild) { svg.removeChild(svg.firstChild); }
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var grid = el("g", { "class": "dl-grid" }, svg);
    [0, 20, 40, 60, 80, 100].forEach(function (v) {
      el("line", { x1: M.l, x2: W - M.r, y1: sy(v), y2: sy(v) }, grid);
      var t = el("text", { x: M.l - 8, y: sy(v) + 4, "text-anchor": "end", "class": "dl-tick" }, grid);
      t.textContent = v + "%";
    });
    [[1e4, "10k"], [3e4, "30k"], [1e5, "100k"], [3e5, "300k"], [1e6, "1M"], [3e6, "3M"], [1e7, "10M"], [3e7, "30M"], [1e8, "100M"]].forEach(function (p) {
      el("line", { x1: sx(p[0]), x2: sx(p[0]), y1: M.t, y2: H - M.b, "class": "dl-vgrid" }, grid);
      var t = el("text", { x: sx(p[0]), y: H - M.b + 18, "text-anchor": "middle", "class": "dl-tick" }, grid);
      t.textContent = p[1];
    });
    var xl = el("text", { x: (M.l + W - M.r) / 2, y: H - 8, "text-anchor": "middle", "class": "dl-axis-label" }, svg);
    xl.textContent = "People living with the disease in the US (log scale)";
    var yl = el("text", { x: 14, y: (M.t + H - M.b) / 2, "text-anchor": "middle", "class": "dl-axis-label",
      transform: "rotate(-90 14 " + (M.t + H - M.b) / 2 + ")" }, svg);
    yl.textContent = state.excess ? "5-year excess mortality" : "5-year mortality";

    var shown = nodes.filter(function (n) { return plotted(n) && !state.hidden[n.cat] && !(n.met && state.hidden.met); });
    var marks = el("g", {}, svg);
    // Search matches and the selected disease draw last, on top.
    function top(n) { return (n === state.selected ? 2 : 0) + (searching() && matches(n) ? 1 : 0) - (n.cat === "other" ? 1 : 0); }
    shown.sort(function (a, b) { return top(a) - top(b); });
    shown.forEach(function (n) {
      var hitQ = searching() && matches(n), missQ = searching() && !matches(n);
      var g = el("g", { "class": "dl-pt" + (n === state.selected ? " is-selected" : "") + (hitQ ? " is-match" : "") + (missQ ? " is-faded" : ""), "data-id": n.id,
        tabindex: "0", role: "button", "aria-label": n.name + ": " + fmtPrev(n) + " people, " + fmtMort(n) + " 5-year mortality" }, marks);
      g.style.setProperty("--c", CATS[n.cat].color);
      var x = sx(prevMid(n)), y = sy(mortMid(n));
      if (Array.isArray(n.prev)) {
        el("line", { x1: sx(Math.max(X0, n.prev[0])), x2: sx(Math.min(X1, n.prev[1])), y1: y, y2: y, "class": "dl-range" }, g);
      }
      if (Array.isArray(n.mort)) {
        el("line", { x1: x, x2: x, y1: sy(n.mort[0]), y2: sy(n.mort[1]), "class": "dl-range" }, g);
      }
      el("circle", { cx: x, cy: y, r: 14, "class": "dl-hit" }, g);
      el("circle", { cx: x, cy: y, r: n === state.selected || hitQ ? 7 : 5, "class": "dl-dot" + (n.met ? " is-met" : "") }, g);
    });

    // Every dot gets a label, using its short name. Each label tries
    // positions round its dot, close in first and then further out with a
    // leader line, and takes the first that collides with nothing; if none
    // is free it takes the one that overlaps least.
    var order = shown.filter(function (n) { return !searching() || matches(n) || n === state.selected; })
      .sort(function (a, b) { return (b === state.selected) - (a === state.selected) || crowd(b) - crowd(a); });
    function crowd(n) {
      var x = sx(prevMid(n)), y = sy(mortMid(n)), c = 0;
      shown.forEach(function (o) {
        var dx = sx(prevMid(o)) - x, dy = sy(mortMid(o)) - y;
        if (dx * dx + dy * dy < 3600) { c += 1; }
      });
      return c;
    }
    var boxes = [];
    shown.forEach(function (n) {
      var x = sx(prevMid(n)), y = sy(mortMid(n));
      boxes.push({ x0: x - 6, x1: x + 6, y0: y - 6, y1: y + 6 });
      if (Array.isArray(n.prev)) { boxes.push({ x0: sx(Math.max(X0, n.prev[0])), x1: sx(Math.min(X1, n.prev[1])), y0: y - 2, y1: y + 2 }); }
      if (Array.isArray(n.mort)) { boxes.push({ x0: x - 2, x1: x + 2, y0: sy(n.mort[1]), y1: sy(n.mort[0]) }); }
    });
    function overlap(b) {
      var a = 0;
      boxes.forEach(function (o) {
        var w = Math.min(b.x1, o.x1) - Math.max(b.x0, o.x0), h = Math.min(b.y1, o.y1) - Math.max(b.y0, o.y0);
        if (w > 0 && h > 0) { a += w * h; }
      });
      return a;
    }
    var fs = W < 600 ? 11 : 12.5;
    var labels = el("g", { "class": "dl-labels" }, svg);
    var DIRS = [[1, 0], [-1, 0], [0.7, -0.7], [-0.7, -0.7], [0.7, 0.7], [-0.7, 0.7], [0, -1], [0, 1]];
    order.forEach(function (n) {
      var x = sx(prevMid(n)), y = sy(mortMid(n));
      var text = n.short || n.name;
      var w = text.length * fs * 0.55 + 4, h = fs + 3;
      var best = null;
      [9, 20, 34, 50, 70].some(function (r) {
        return DIRS.some(function (d) {
          var cx = x + d[0] * r, cy = y + d[1] * r;
          var anchor = d[0] > 0.1 ? "start" : d[0] < -0.1 ? "end" : "middle";
          var bx0 = anchor === "start" ? cx : anchor === "end" ? cx - w : cx - w / 2;
          var by0 = d[1] < -0.1 ? cy - h : d[1] > 0.1 ? cy : cy - h / 2;
          var b = { x0: bx0, x1: bx0 + w, y0: by0, y1: by0 + h };
          if (b.x0 < M.l + 2 || b.x1 > W - M.r || b.y0 < M.t || b.y1 > H - M.b) { return false; }
          var o = overlap(b);
          var cand = { b: b, o: o, r: r, anchor: anchor, cx: cx, cy: cy };
          if (!best || o < best.o) { best = cand; }
          return o === 0;
        });
      });
      if (!best) { return; }
      boxes.push(best.b);
      var tx = best.anchor === "start" ? best.b.x0 + 2 : best.anchor === "end" ? best.b.x1 - 2 : (best.b.x0 + best.b.x1) / 2;
      var ty = best.b.y1 - 4;
      if (best.r > 9) {
        var lx = Math.max(best.b.x0, Math.min(best.b.x1, x)), ly = Math.max(best.b.y0, Math.min(best.b.y1, y));
        el("line", { x1: x, y1: y, x2: lx, y2: ly, "class": "dl-leader" }, labels);
      }
      var t = el("text", { x: tx, y: ty, "text-anchor": best.anchor, "class": "dl-label" + (n === state.selected ? " is-selected" : ""),
        "font-size": fs }, labels);
      t.textContent = text;
    });
  }

  function showTip(n, evt) {
    tip.innerHTML = "<strong>" + esc(n.name) + "</strong><br>" +
      esc(fmtPrev(n)) + " people (" + esc(fmtPct(n)) + " of the US)<br>" +
      "5-year mortality " + esc(fmtMort(n)) +
      '<br><span class="dl-tip-note">' + (state.excess ? "Excess over people the same age" : n.measure === "relative" ? "Relative survival" :
        n.measure === "gbd" ? "GBD, deaths from the disease" : n.measure === "derived" ? "Derived from a death rate, all causes" :
        "All-cause, patient cohort") + "</span>";
    tip.hidden = false;
    var box = root.querySelector(".dl-chart").getBoundingClientRect();
    var x = evt.clientX - box.left, y = evt.clientY - box.top;
    var left = Math.min(box.width - tip.offsetWidth - 4, x + 14);
    if (left < x && x - tip.offsetWidth - 14 > 0) { left = x - tip.offsetWidth - 14; }
    tip.style.left = Math.max(4, left) + "px";
    tip.style.top = Math.max(4, y - tip.offsetHeight - 10) + "px";
  }

  svg.addEventListener("pointermove", function (e) {
    var g = e.target.closest && e.target.closest(".dl-pt");
    if (g) { showTip(byId[g.getAttribute("data-id")], e); } else { tip.hidden = true; }
  });
  svg.addEventListener("pointerleave", function () { tip.hidden = true; });
  svg.addEventListener("click", function (e) {
    var g = e.target.closest && e.target.closest(".dl-pt");
    select(g ? byId[g.getAttribute("data-id")] : null);
  });
  svg.addEventListener("keydown", function (e) {
    var g = e.target.closest && e.target.closest(".dl-pt");
    if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); select(byId[g.getAttribute("data-id")]); }
  });

  function drawLegend() {
    legend.innerHTML = "";
    Object.keys(CATS).filter(function (k) { return nodes.some(function (n) { return n.cat === k && !n.children; }); }).forEach(function (k) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "dl-key";
      b.setAttribute("aria-pressed", state.hidden[k] ? "false" : "true");
      b.innerHTML = '<span class="dl-swatch" style="background:' + CATS[k].color + '"></span>' + esc(CATS[k].label);
      b.addEventListener("click", function () {
        state.hidden[k] = !state.hidden[k];
        drawLegend();
        drawChart();
      });
      legend.appendChild(b);
    });
    // Metastatic and stage IV entries share their cancer's colour and are
    // drawn as rings; one button shows or hides all of them.
    if (nodes.some(function (n) { return n.met; })) {
      var m = document.createElement("button");
      m.type = "button";
      m.className = "dl-key";
      m.setAttribute("aria-pressed", state.hidden.met ? "false" : "true");
      m.innerHTML = '<span class="dl-swatch is-met"></span>Metastatic or stage IV';
      m.addEventListener("click", function () {
        state.hidden.met = !state.hidden.met;
        drawLegend();
        drawChart();
      });
      legend.appendChild(m);
    }
  }

  // ---- the tree -------------------------------------------------------

  var treeEl = root.querySelector(".dl-tree");
  var sortEl = root.querySelector(".dl-sort");

  function leaves() { return nodes.filter(function (n) { return !n.children; }); }
  function sortList(list) {
    var by = {
      alpha: function (a, b) { return a.name.localeCompare(b.name); },
      people: function (a, b) { return prevKey(b) - prevKey(a) || a.name.localeCompare(b.name); },
      mort: function (a, b) { return mortKey(b) - mortKey(a) || a.name.localeCompare(b.name); }
    }[state.sort];
    return by ? list.slice().sort(by) : list;
  }
  function mortKey(n) { return n.mort == null ? -1 : mortMid(n); }
  function prevKey(n) { return n.prev == null ? -1 : prevMid(n); }

  function bar(mort, mid, cat) {
    if (mort == null) { return '<span class="dl-none">no figure yet</span>'; }
    var a = lo(mort), b = hi(mort), m = mid;
    var html = '<span class="dl-bar"><span class="dl-bar-fill" style="width:' + m + "%;background:" +
      CATS[cat].color + '"></span>';
    if (a !== b) {
      html += '<span class="dl-bar-range" style="left:' + a + "%;width:" + (b - a) + '%"></span>';
    }
    return html + "</span>";
  }

  function stageRows(n, depth, rows) {
    if (!(n.stages && n.stages.length && state.open[n.id])) { return; }
    n.stages.forEach(function (st) {
      var m = Math.round((100 - st[2]) * 10) / 10;
      rows.push('<div class="dl-row is-stage" style="--depth:' + depth + '">' +
        '<span class="dl-name">' + esc(st[0]) + ' <span class="dl-sub">' + st[1] + "% of new cases</span></span>" +
        '<span class="dl-num"></span><span class="dl-num dl-pctcol"></span>' +
        '<span class="dl-mort">' + bar(m, m, n.cat) + '<span class="dl-mval">' + m + "%</span></span></div>");
    });
  }

  // "Grouped" shows the tree. The other orders, and any search, show a flat
  // list of diseases with the group each belongs to, so the order is the
  // order asked for across the whole list.
  function drawTree() {
    var rows = [];
    var flat = state.sort !== "grouped" || searching();
    if (flat) {
      var list = sortList(leaves().filter(matches));
      list.forEach(function (n) {
        rows.push(rowHtml(n, true));
        stageRows(n, 2, rows);
      });
      countEl.textContent = searching() ? list.length + (list.length === 1 ? " match" : " matches") : "";
      if (!list.length) { rows.push('<p class="dl-empty">Nothing matches “' + esc(state.query.trim()) + '”.</p>'); }
    } else {
      countEl.textContent = "";
      (function add(n) {
        if (n.depth > 0) { rows.push(rowHtml(n, false)); }
        var open = n.depth === 0 || state.open[n.id];
        if (n.children && open) { n.children.forEach(add); }
        stageRows(n, n.depth + 1, rows);
      })(D.tree);
    }
    treeEl.innerHTML = '<div class="dl-row is-head"><span class="dl-name">Disease</span>' +
      '<span class="dl-num">People in the US</span><span class="dl-num dl-pctcol">Share of US</span>' +
      '<span class="dl-mort">5-year mortality</span></div>' + rows.join("");
  }

  function rowHtml(n, flat) {
    var hasKids = !!(n.children || (n.stages && n.stages.length));
    var open = !!state.open[n.id];
    var toggle = hasKids ?
      '<button type="button" class="dl-toggle" data-toggle="' + n.id + '" aria-expanded="' + open + '" aria-label="' +
      (open ? "Collapse " : "Expand ") + esc(n.name) + '">' + (open ? "▾" : "▸") + "</button>" :
      '<span class="dl-toggle-space"></span>';
    if (n.children) {
      return '<div class="dl-row is-group" style="--depth:' + n.depth + '">' +
        '<span class="dl-name">' + toggle + "<strong>" + esc(n.name) + "</strong></span></div>";
    }
    var sel = n === state.selected ? " is-selected" : "";
    var group = flat && n.parent ? ' <span class="dl-group">' + esc(n.parent.name) + "</span>" : "";
    return '<div class="dl-row is-leaf' + sel + '" style="--depth:' + (flat ? 1 : n.depth) + '" data-id="' + n.id + '" tabindex="0">' +
      '<span class="dl-name">' + toggle + '<span class="dl-nm">' + esc(n.name) + group + "</span></span>" +
      '<span class="dl-num">' + esc(fmtPrev(n)) + "</span>" +
      '<span class="dl-num dl-pctcol">' + esc(fmtPct(n)) + "</span>" +
      '<span class="dl-mort">' + (n.noDeaths ? '<span class="dl-none">no deaths attributed in GBD</span>' :
        bar(n.mort, n.mort == null ? 0 : mortMid(n), n.cat)) +
      '<span class="dl-mval">' + esc(fmtMort(n)) + "</span></span></div>";
  }

  treeEl.addEventListener("click", function (e) {
    var t = e.target.closest("[data-toggle]");
    if (t) {
      var id = t.getAttribute("data-toggle");
      state.open[id] = !state.open[id];
      drawTree();
      var again = treeEl.querySelector('[data-toggle="' + id + '"]');
      if (again) { again.focus({ preventScroll: true }); }
      return;
    }
    var row = e.target.closest(".dl-row.is-leaf");
    if (row) { select(byId[row.getAttribute("data-id")]); }
  });
  treeEl.addEventListener("keydown", function (e) {
    var row = e.target.closest(".dl-row.is-leaf");
    if (row && e.target === row && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      select(byId[row.getAttribute("data-id")]);
    }
  });
  sortEl.addEventListener("change", function () { state.sort = sortEl.value; drawTree(); });
  var measureEl = root.querySelector("#dl-measure");
  if (measureEl) {
    measureEl.addEventListener("change", function () {
      state.excess = measureEl.value === "excess";
      applyMeasure(); drawChart(); drawTree(); drawDetail();
    });
  }

  var searchEl = root.querySelector(".dl-search");
  var countEl = root.querySelector(".dl-count");
  searchEl.addEventListener("input", function () {
    state.query = searchEl.value;
    drawChart();
    drawTree();
  });

  // ---- references -----------------------------------------------------

  // One numbered list of every source on the page, alphabetical, each with
  // the diseases whose figures it supports.
  // Sources are merged by link, so a paper cited for two of its tables is
  // one reference; the table stays in the details panel.
  var refIndex = {};
  (function () {
    var refs = {}, order = [];
    function plain(c) { return c.replace(/(\s(?:Table|Figure|Fig\.)\s*\w+[.,]?)+\s*$/, "").trim(); }
    nodes.forEach(function (n) {
      (n.sources || []).forEach(function (s) {
        var r = refs[s.url];
        if (!r) { r = refs[s.url] = { url: s.url, cites: {}, diseases: [] }; order.push(s.url); }
        var c = plain(s.cite);
        r.cites[c] = (r.cites[c] || 0) + 1;
        if (r.diseases.indexOf(n.name) < 0) { r.diseases.push(n.name); }
      });
    });
    order.forEach(function (u) {
      var r = refs[u], best = null;
      Object.keys(r.cites).forEach(function (c) { if (!best || r.cites[c] > r.cites[best]) { best = c; } });
      r.cite = best;
    });
    order.sort(function (a, b) { return refs[a].cite.localeCompare(refs[b].cite); });
    order.forEach(function (u, i) { refIndex[u] = i + 1; });
    // The list sits further down the page than this script, so it is
    // filled in once the page has loaded.
    function fill() {
      var listEl = document.getElementById("dl-refs");
      if (!listEl) { return; }
      listEl.innerHTML = '<ol class="dl-reflist">' + order.map(function (u, i) {
        var r = refs[u];
        return '<li id="dl-ref-' + (i + 1) + '">' + esc(r.cite) + ' <a href="' + esc(u) + '">Link</a>' +
          '<br><span class="dl-sub">Used for: ' + esc(r.diseases.join("; ")) + "</span></li>";
      }).join("") + "</ol>";
    }
    if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", fill); } else { fill(); }
  })();

  // ---- details --------------------------------------------------------

  var detailEl = root.querySelector(".dl-detail");

  function drawDetail() {
    var n = state.selected;
    if (!n) {
      detailEl.innerHTML = '<p class="dl-hint">Select a disease on the chart or in the list to see its figures and sources.</p>';
      return;
    }
    var path = [];
    for (var p = n.parent; p && p.depth > 0; p = p.parent) { path.unshift(p.name); }
    var html = '<p class="dl-path">' + esc(path.join(" › ")) + "</p><h3>" + esc(n.name) + "</h3><dl>";
    html += "<dt>People living with it in the US</dt><dd>" + esc(fmtPrev(n)) +
      (n.prev != null ? " (" + esc(fmtPct(n)) + " of the population)" : "") + "</dd>";
    var shownMort = n.mort, shownMid = n.mortMid;
    n.mort = n.measured.mort; n.mortMid = n.measured.mid;
    html += "<dt>5-year mortality</dt><dd>" + esc(fmtMort(n)) +
      (n.mort != null ? '<br><span class="dl-sub">' + esc(measureText(n.measure)) + "</span>" : "") + "</dd>";
    if (n.control != null && n.mort != null) {
      html += "<dt>5-year mortality in matched people without it</dt><dd>" + n.control + "%</dd>";
    }
    if (excessText(n)) { html += "<dt>Excess over people the same age</dt><dd>" + esc(excessText(n)) + "</dd>"; }
    n.mort = shownMort; n.mortMid = shownMid;
    if (n.deaths) { html += "<dt>Deaths a year from it in the US</dt><dd>" + Math.round(n.deaths).toLocaleString("en-US") + "</dd>"; }
    if (n.age) { html += "<dt>Typical age at diagnosis</dt><dd>" + n.age + "</dd>"; }
    html += "</dl>";
    if (n.nonUS) { html += '<p class="dl-warn">Prevalence is a rate from ' + esc(n.nonUS) + ", applied to the US population.</p>"; }
    if (n.note) { html += '<p class="dl-note">' + esc(n.note) + "</p>"; }
    if (n.audit) {
      var lab = { passed: "✓ Passed", caveat: "⚠ Passed with a caveat", changed: "✎ Corrected", partly: "◐ Partly checked" }[n.audit.status];
      html += '<p class="dl-audit is-' + n.audit.status + '"><strong>' + esc(lab) + ".</strong> " + esc(n.audit.text) + "</p>";
    }
    if (n.stages && n.stages.length) {
      html += '<table class="dl-stages"><thead><tr><th>Stage at diagnosis</th><th>Share of new cases</th><th>5-year mortality</th></tr></thead><tbody>' +
        n.stages.map(function (s) {
          return "<tr><td>" + esc(s[0]) + "</td><td>" + s[1] + "%</td><td>" + (Math.round((100 - s[2]) * 10) / 10) + "%</td></tr>";
        }).join("") + "</tbody></table>";
    }
    var mark = function (ok) {
      return ok ? '<span class="dl-check is-read">✓ checked</span>' : '<span class="dl-check is-summary">⚠ to check</span>';
    };
    if (n.sources) {
      html += '<p class="dl-srchead">Sources</p><ul class="dl-sources">' + n.sources.map(function (s) {
        var what = { prevalence: "prevalence", mortality: "mortality", both: "prevalence and mortality", context: "context" }[s.supports] || "";
        var num = refIndex[s.url];
        return "<li>" + mark(s.checked) + ' <span class="dl-sub">' + esc(what) + "</span> " +
          (num ? '<a class="dl-refnum" href="#dl-ref-' + num + '">[' + num + "]</a> " : "") + esc(s.cite) +
          ' <a href="' + esc(s.url) + '">Link</a>' + (s.quote ? '<br><q class="dl-quote">' + esc(s.quote) + "</q>" : "") + "</li>";
      }).join("") + "</ul>";
    }
    detailEl.innerHTML = html;
  }

  function select(n) {
    state.selected = n === state.selected ? null : n;
    if (state.selected) {
      for (var p = state.selected.parent; p; p = p.parent) { state.open[p.id] = true; }
    }
    drawChart();
    drawTree();
    drawDetail();
  }

  drawLegend();
  drawChart();
  if (window.ResizeObserver) {
    var lastW = W;
    new ResizeObserver(function () {
      var w = Math.round(svg.getBoundingClientRect().width);
      if (w && Math.abs(w - lastW) > 4) { lastW = w; drawChart(); }
    }).observe(svg);
  }
  drawTree();
  drawDetail();
  // The counts of each check result, in the page's text.
  var counts = {};
  nodes.forEach(function (n) { if (n.audit) { counts[n.audit.status] = (counts[n.audit.status] || 0) + 1; } });
  function fillCounts() {
    [].forEach.call(document.querySelectorAll(".dl-audit-count"), function (e) {
      e.textContent = String(counts[e.getAttribute("data-status")] || 0);
    });
  }
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", fillCounts); } else { fillCounts(); }
})();

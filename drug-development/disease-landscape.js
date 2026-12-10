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
    solid: { label: "Solid tumours", color: "var(--dl-series-1)" },
    blood: { label: "Blood cancers", color: "var(--dl-series-2)" },
    ild: { label: "Interstitial lung disease", color: "var(--dl-series-3)" }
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
  function plotted(n) { return !n.children && n.prev != null && n.mort != null; }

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
    return m === "relative" ?
      "100 minus 5-year relative survival, which leaves out deaths from other causes" :
      "5-year all-cause mortality in a patient cohort, which includes deaths from other causes";
  }

  // ---- state ----------------------------------------------------------

  var state = {
    selected: null,
    hidden: {},
    sort: "listed",
    open: {}
  };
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
  var X0 = 1e4, X1 = 1e7;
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
    [[1e4, "10k"], [3e4, "30k"], [1e5, "100k"], [3e5, "300k"], [1e6, "1M"], [3e6, "3M"], [1e7, "10M"]].forEach(function (p) {
      el("line", { x1: sx(p[0]), x2: sx(p[0]), y1: M.t, y2: H - M.b, "class": "dl-vgrid" }, grid);
      var t = el("text", { x: sx(p[0]), y: H - M.b + 18, "text-anchor": "middle", "class": "dl-tick" }, grid);
      t.textContent = p[1];
    });
    var xl = el("text", { x: (M.l + W - M.r) / 2, y: H - 8, "text-anchor": "middle", "class": "dl-axis-label" }, svg);
    xl.textContent = "People living with the disease in the US (log scale)";
    var yl = el("text", { x: 14, y: (M.t + H - M.b) / 2, "text-anchor": "middle", "class": "dl-axis-label",
      transform: "rotate(-90 14 " + (M.t + H - M.b) / 2 + ")" }, svg);
    yl.textContent = "5-year mortality";

    var shown = nodes.filter(function (n) { return plotted(n) && !state.hidden[n.cat]; });
    var marks = el("g", {}, svg);
    // Selected last, so it draws on top.
    shown.sort(function (a, b) { return (a === state.selected) - (b === state.selected); });
    shown.forEach(function (n) {
      var g = el("g", { "class": "dl-pt" + (n === state.selected ? " is-selected" : ""), "data-id": n.id,
        tabindex: "0", role: "button", "aria-label": n.name + ": " + fmtPrev(n) + " people, " + fmtMort(n) + " 5-year mortality" }, marks);
      g.style.setProperty("--c", CATS[n.cat].color);
      var x = sx(prevMid(n)), y = sy(mortMid(n));
      if (Array.isArray(n.prev)) {
        el("line", { x1: sx(n.prev[0]), x2: sx(n.prev[1]), y1: y, y2: y, "class": "dl-range" }, g);
      }
      if (Array.isArray(n.mort)) {
        el("line", { x1: x, x2: x, y1: sy(n.mort[0]), y2: sy(n.mort[1]), "class": "dl-range" }, g);
      }
      el("circle", { cx: x, cy: y, r: 14, "class": "dl-hit" }, g);
      el("circle", { cx: x, cy: y, r: n === state.selected ? 7 : 5, "class": "dl-dot" }, g);
    });

    // Direct labels, placed greedily: the selected disease, then the lung
    // diseases, then by mortality, each skipped if it would collide.
    var order = shown.slice().sort(function (a, b) {
      function pri(n) { return n === state.selected ? 0 : n.cat === "ild" ? 1 : 2; }
      return pri(a) - pri(b) || mortMid(b) - mortMid(a);
    });
    // Labels also keep clear of the range lines.
    var boxes = [];
    shown.forEach(function (n) {
      var x = sx(prevMid(n)), y = sy(mortMid(n));
      boxes.push({ x0: x - 7, x1: x + 7, y0: y - 7, y1: y + 7 });
      if (Array.isArray(n.prev)) { boxes.push({ x0: sx(n.prev[0]), x1: sx(n.prev[1]), y0: y - 2, y1: y + 2 }); }
      if (Array.isArray(n.mort)) { boxes.push({ x0: x - 2, x1: x + 2, y0: sy(n.mort[1]), y1: sy(n.mort[0]) }); }
    });
    var labels = el("g", { "class": "dl-labels" }, svg);
    var limit = W < 600 ? 7 : 14;
    order.forEach(function (n) {
      if (limit <= 0) { return; }
      var x = sx(prevMid(n)), y = sy(mortMid(n));
      var w = n.name.length * 6.9 + 4, h = 15;
      var tries = [[x + 9, y + 4, "start"], [x - 9, y + 4, "end"], [x + 8, y - 10, "start"], [x - 8, y - 10, "end"],
        [x + 8, y + 21, "start"], [x - 8, y + 21, "end"]];
      for (var i = 0; i < tries.length; i++) {
        var tx = tries[i][0], ty = tries[i][1], anchor = tries[i][2];
        var bx0 = anchor === "end" ? tx - w : tx, b = { x0: bx0, x1: bx0 + w, y0: ty - h + 3, y1: ty + 3 };
        if (b.x0 < M.l || b.x1 > W - M.r || b.y0 < M.t || b.y1 > H - M.b) { continue; }
        var clash = boxes.some(function (o) { return b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0; });
        if (clash) { continue; }
        boxes.push(b);
        var t = el("text", { x: tx, y: ty, "text-anchor": anchor, "class": "dl-label" + (n === state.selected ? " is-selected" : "") }, labels);
        t.textContent = n.name;
        limit -= 1;
        break;
      }
    });
  }

  function showTip(n, evt) {
    tip.innerHTML = "<strong>" + esc(n.name) + "</strong><br>" +
      esc(fmtPrev(n)) + " people (" + esc(fmtPct(n)) + " of the US)<br>" +
      "5-year mortality " + esc(fmtMort(n)) +
      '<br><span class="dl-tip-note">' + (n.measure === "relative" ? "SEER relative survival" : "All-cause, patient cohort") + "</span>";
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
    Object.keys(CATS).forEach(function (k) {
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
  }

  // ---- the tree -------------------------------------------------------

  var treeEl = root.querySelector(".dl-tree");
  var sortEl = root.querySelector(".dl-sort");

  function sortedChildren(n) {
    var kids = n.children.slice();
    if (state.sort === "mort") {
      kids.sort(function (a, b) { return (mortKey(b) - mortKey(a)) || a.order - b.order; });
    } else if (state.sort === "prev") {
      kids.sort(function (a, b) { return (prevKey(b) - prevKey(a)) || a.order - b.order; });
    }
    return kids;
  }
  function mortKey(n) { return n.children ? -1 : n.mort == null ? -1 : mortMid(n); }
  function prevKey(n) { return n.children ? -1 : n.prev == null ? -1 : prevMid(n); }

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

  function drawTree() {
    var rows = [];
    (function add(n) {
      if (n.depth > 0) { rows.push(rowHtml(n)); }
      var open = n.depth === 0 || state.open[n.id];
      if (n.children && open) { sortedChildren(n).forEach(add); }
      if (n.stages && n.stages.length && state.open[n.id]) {
        n.stages.forEach(function (s) {
          var m = Math.round((100 - s[2]) * 10) / 10;
          rows.push('<div class="dl-row is-stage" style="--depth:' + (n.depth + 1) + '">' +
            '<span class="dl-name">' + esc(s[0]) + ' <span class="dl-sub">' + s[1] + "% of new cases</span></span>" +
            '<span class="dl-num"></span><span class="dl-num dl-pctcol"></span>' +
            '<span class="dl-mort">' + bar(m, m, n.cat) + '<span class="dl-mval">' + m + "%</span></span></div>");
        });
      }
    })(D.tree);
    treeEl.innerHTML = '<div class="dl-row is-head"><span class="dl-name">Disease</span>' +
      '<span class="dl-num">People in the US</span><span class="dl-num dl-pctcol">Share of US</span>' +
      '<span class="dl-mort">5-year mortality</span></div>' + rows.join("");
  }

  function rowHtml(n) {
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
    return '<div class="dl-row is-leaf' + sel + '" style="--depth:' + n.depth + '" data-id="' + n.id + '" tabindex="0">' +
      '<span class="dl-name">' + toggle + esc(n.name) + "</span>" +
      '<span class="dl-num">' + esc(fmtPrev(n)) + "</span>" +
      '<span class="dl-num dl-pctcol">' + esc(fmtPct(n)) + "</span>" +
      '<span class="dl-mort">' + bar(n.mort, n.mort == null ? 0 : mortMid(n), n.cat) +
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
    html += "<dt>5-year mortality</dt><dd>" + esc(fmtMort(n)) +
      (n.mort != null ? '<br><span class="dl-sub">' + esc(measureText(n.measure)) + "</span>" : "") + "</dd>";
    if (n.age) { html += "<dt>Median age at diagnosis</dt><dd>" + n.age + "</dd>"; }
    html += "</dl>";
    if (n.note) { html += "<p>" + esc(n.note) + "</p>"; }
    if (n.stages && n.stages.length) {
      html += '<table class="dl-stages"><thead><tr><th>Stage at diagnosis</th><th>Share of new cases</th><th>5-year mortality</th></tr></thead><tbody>' +
        n.stages.map(function (s) {
          return "<tr><td>" + esc(s[0]) + "</td><td>" + s[1] + "%</td><td>" + (Math.round((100 - s[2]) * 10) / 10) + "%</td></tr>";
        }).join("") + "</tbody></table>";
    }
    html += '<p class="dl-srchead">Sources</p><ul class="dl-sources">' + (n.src || []).map(function (k) {
      var s = D.sources[k];
      var url = k === "seer" && n.seer ? "https://seer.cancer.gov/statfacts/html/" + n.seer + ".html" : s.url;
      var mark = s.checked === "read" ? '<span class="dl-check is-read">✓ read</span>' :
        '<span class="dl-check is-summary">⚠ from a summary, to check</span>';
      return "<li>" + mark + " " + esc(s.cite) + ' <a href="' + esc(url) + '">Link</a></li>';
    }).join("") + "</ul>";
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
})();

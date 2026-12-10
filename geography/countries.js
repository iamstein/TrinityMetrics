/* Countries of the World: a map quiz.

   Two ways to play. "Find it" names a country and the player taps it on the
   map. "Name it" colours a country and the player picks its name from four,
   or types it. The map can show the whole world or one continent, and it
   pans and zooms with a drag, a pinch, the mouse wheel or the buttons.

   Country shapes come from world-countries.js (window.WORLD_COUNTRIES),
   built by _scripts/build-world-countries.py. Each view is an
   equirectangular map with its own centre, with longitude scaled by the
   cosine of the view's middle latitude, so each continent keeps roughly
   its shape. A polygon is moved by 360 degrees when that brings it closer
   to the view's centre, which keeps Russia's far east and the Pacific
   islands on either side of 180 degrees in one piece. */
(function () {
  "use strict";

  var DATA = window.WORLD_COUNTRIES || [];
  var app = document.getElementById("geo-app");
  var opts = document.getElementById("geo-options");
  if (!app || !DATA.length) { return; }

  var SETTINGS_KEY = "geo-countries-settings";
  var MAX_TRIES = 3;
  var SVGNS = "http://www.w3.org/2000/svg";

  // lon/lat box per view: [west, east, south, north], and the centre
  // longitude used to place polygons that cross 180 degrees.
  var VIEWS = {
    "World": { box: [-170, 190, -57, 80], lon0: 10, lat0: 25 },
    "Africa": { box: [-26, 60, -36, 38], lon0: 17, lat0: 5 },
    "Asia": { box: [25, 150, -12, 56], lon0: 90, lat0: 30 },
    "Europe": { box: [-25, 46, 34, 71], lon0: 15, lat0: 52 },
    "North America": { box: [-170, -52, 6, 72], lon0: -100, lat0: 40 },
    "South America": { box: [-93, -30, -56, 14], lon0: -60, lat0: -20 },
    "Oceania": { box: [110, 205, -48, 20], lon0: 160, lat0: -15 }
  };
  var VIEW_NAMES = ["World", "Africa", "Asia", "Europe", "North America", "South America", "Oceania"];

  // ---- settings -------------------------------------------------------

  function load() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; }
  }
  var settings = load();
  if (!VIEWS[settings.view]) { settings.view = "Europe"; }
  if (["find", "name"].indexOf(settings.mode) < 0) { settings.mode = "find"; }
  if (["choose", "type"].indexOf(settings.answer) < 0) { settings.answer = "choose"; }
  if ([10, 20, 0].indexOf(settings.size) < 0) { settings.size = 10; }
  function save() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }

  // ---- data -----------------------------------------------------------

  var byId = {};
  DATA.forEach(function (c) {
    byId[c.id] = c;
    c.polys = c.shape.split("|").map(function (poly) {
      return poly.split(";").map(function (ring) {
        var n = ring.split(",").map(Number), pts = [], x = 0, y = 0;
        for (var i = 0; i < n.length; i += 2) {
          x += n[i]; y += n[i + 1];
          pts.push([x / 100, y / 100]);
        }
        return pts;
      });
    });
    c.polyLon = c.polys.map(function (rings) {
      var s = 0;
      rings[0].forEach(function (p) { s += p[0]; });
      return s / rings[0].length;
    });
    c.keys = [c.name].concat(c.alt || []).map(norm);
  });

  function norm(s) {
    return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/&/g, " and ").replace(/\bst\b\.?/g, "saint")
      .replace(/[^a-z0-9]+/g, " ").replace(/\bthe\b/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  function inView(c, view) { return c.quiz && (view === "World" || c.cont.indexOf(view) >= 0); }

  // ---- helpers --------------------------------------------------------

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function lev(a, b) {
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) { prev[j] = j; }
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }

  // ---- the map --------------------------------------------------------

  var svg = app.querySelector(".geo-map");
  var promptEl = app.querySelector(".geo-prompt");
  var scoreEl = app.querySelector(".geo-score");
  var answerEl = app.querySelector(".geo-answer");
  var feedbackEl = app.querySelector(".geo-feedback");
  var nextBtn = app.querySelector(".geo-next");
  var newBtn = app.querySelector(".geo-new");
  var doneEl = app.querySelector(".geo-done");

  var groups = {};
  var base = null, vb = null, view = null;

  function shiftFor(lon, lon0) { return Math.round((lon0 - lon) / 360) * 360; }

  function drawMap() {
    view = VIEWS[settings.view];
    var k = Math.cos(view.lat0 * Math.PI / 180);
    var b = view.box;
    base = { x: b[0] * k, y: -b[3], w: (b[1] - b[0]) * k, h: b[3] - b[2] };
    vb = { x: base.x, y: base.y, w: base.w, h: base.h };
    svg.style.aspectRatio = String(Math.min(2, Math.max(0.85, base.w / base.h)));
    var margin = 15;
    var dotLimit = base.w * (settings.view === "World" ? 0.007 : 0.012);
    var dotR = base.w * 0.007;

    while (svg.firstChild) { svg.removeChild(svg.firstChild); }
    groups = {};
    var sea = document.createElementNS(SVGNS, "rect");
    sea.setAttribute("class", "geo-sea");
    sea.setAttribute("x", base.x - base.w); sea.setAttribute("y", base.y - base.h);
    sea.setAttribute("width", base.w * 3); sea.setAttribute("height", base.h * 3);
    svg.appendChild(sea);

    var dots = [];
    DATA.forEach(function (c) {
      var d = "", area = 0;
      c.polys.forEach(function (rings, pi) {
        var sh = shiftFor(c.polyLon[pi], view.lon0);
        var lonC = c.polyLon[pi] + sh;
        if (lonC < b[0] - margin * 4 || lonC > b[1] + margin * 4) { return; }
        rings.forEach(function (ring, ri) {
          var a = 0, x0 = (ring[0][0] + sh) * k, y0 = -ring[0][1], px = x0, py = y0;
          ring.forEach(function (p, i) {
            var x = (p[0] + sh) * k, y = -p[1];
            a += px * y - x * py;
            px = x; py = y;
            d += (i ? "L" : "M") + x.toFixed(2) + " " + y.toFixed(2);
          });
          a += px * y0 - x0 * py;
          d += "Z";
          if (ri === 0) { area += Math.abs(a) / 2; }
        });
      });
      if (!d) { return; }
      var g = document.createElementNS(SVGNS, "g");
      g.setAttribute("data-id", c.id);
      var cls = "geo-c" + (inView(c, settings.view) ? " is-set" : "");
      g.setAttribute("class", cls);
      var path = document.createElementNS(SVGNS, "path");
      path.setAttribute("d", d);
      g.appendChild(path);
      // A circle marks a country whose land is too small to tap, judged by
      // area so that a scattered island nation such as Kiribati gets one.
      if (inView(c, settings.view) && Math.sqrt(area) < dotLimit) {
        var sh = shiftFor(c.lx, view.lon0);
        dots.push({ g: g, x: (c.lx + sh) * k, y: -c.ly });
      }
      svg.appendChild(g);
      groups[c.id] = g;
    });
    // Small countries get a circle as well, drawn last so it sits on top.
    dots.forEach(function (dt) {
      var circ = document.createElementNS(SVGNS, "circle");
      circ.setAttribute("cx", dt.x.toFixed(2));
      circ.setAttribute("cy", dt.y.toFixed(2));
      circ.setAttribute("r", dotR.toFixed(3));
      circ.setAttribute("class", "geo-dot");
      dt.g.appendChild(circ);
      svg.appendChild(dt.g);
    });
    applyViewBox();
  }

  function applyViewBox() {
    svg.setAttribute("viewBox", [vb.x, vb.y, vb.w, vb.h].map(function (v) { return v.toFixed(3); }).join(" "));
  }

  function zoomAt(factor, cx, cy) {
    var w = Math.min(base.w * 1.2, Math.max(base.w / 12, vb.w / factor));
    var f = vb.w / w;
    var h = vb.h / f;
    vb.x = cx - (cx - vb.x) / f;
    vb.y = cy - (cy - vb.y) / f;
    vb.w = w; vb.h = h;
    clampPan();
    applyViewBox();
  }
  function clampPan() {
    var maxX = base.x + base.w - vb.w * 0.3, minX = base.x - vb.w * 0.7;
    var maxY = base.y + base.h - vb.h * 0.3, minY = base.y - vb.h * 0.7;
    vb.x = Math.min(maxX, Math.max(minX, vb.x));
    vb.y = Math.min(maxY, Math.max(minY, vb.y));
  }
  // Screen to map units through the SVG's own transform, which accounts for
  // the space left round a map whose shape differs from the box.
  function toMap(clientX, clientY) {
    var m = svg.getScreenCTM();
    var p = svg.createSVGPoint();
    p.x = clientX; p.y = clientY;
    var q = p.matrixTransform(m.inverse());
    return { x: q.x, y: q.y };
  }
  function pxPerUnit() {
    var m = svg.getScreenCTM();
    return m ? m.a : 1;
  }
  function resetZoom() {
    vb = { x: base.x, y: base.y, w: base.w, h: base.h };
    applyViewBox();
  }

  // Pointer handling: one pointer pans, two pinch, and a press that barely
  // moves is a tap on whatever country is under it.
  var pointers = {}, downAt = null, moved = false, pinch = null;
  svg.addEventListener("pointerdown", function (e) {
    svg.setPointerCapture(e.pointerId);
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (ids.length === 1) {
      downAt = { x: e.clientX, y: e.clientY, vbx: vb.x, vby: vb.y, target: e.target };
      moved = false;
    } else if (ids.length === 2) {
      var a = pointers[ids[0]], c = pointers[ids[1]];
      pinch = { d: Math.hypot(a.x - c.x, a.y - c.y) };
      moved = true;
    }
  });
  svg.addEventListener("pointermove", function (e) {
    if (!pointers[e.pointerId]) { return; }
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (ids.length === 2 && pinch) {
      var a = pointers[ids[0]], c = pointers[ids[1]];
      var d = Math.hypot(a.x - c.x, a.y - c.y);
      if (d > 0) {
        var mid = toMap((a.x + c.x) / 2, (a.y + c.y) / 2);
        zoomAt(d / pinch.d, mid.x, mid.y);
        pinch.d = d;
      }
    } else if (ids.length === 1 && downAt) {
      var dx = e.clientX - downAt.x, dy = e.clientY - downAt.y;
      if (!moved && Math.hypot(dx, dy) < 8) { return; }
      moved = true;
      var ppu = pxPerUnit();
      vb.x = downAt.vbx - dx / ppu;
      vb.y = downAt.vby - dy / ppu;
      clampPan();
      applyViewBox();
    }
  });
  function endPointer(e) {
    if (!pointers[e.pointerId]) { return; }
    delete pointers[e.pointerId];
    var left = Object.keys(pointers).length;
    if (left < 2) { pinch = null; }
    if (left === 0) {
      if (!moved && downAt && e.type === "pointerup") {
        var hit = document.elementFromPoint(e.clientX, e.clientY);
        var g = hit && hit.closest ? hit.closest(".geo-c") : null;
        if (g && svg.contains(g)) { tapCountry(g.getAttribute("data-id")); }
      }
      downAt = null;
    } else if (left === 1) {
      var id = Object.keys(pointers)[0];
      downAt = { x: pointers[id].x, y: pointers[id].y, vbx: vb.x, vby: vb.y };
    }
  }
  svg.addEventListener("pointerup", endPointer);
  svg.addEventListener("pointercancel", endPointer);
  svg.addEventListener("wheel", function (e) {
    e.preventDefault();
    var p = toMap(e.clientX, e.clientY);
    zoomAt(e.deltaY < 0 ? 1.25 : 0.8, p.x, p.y);
  }, { passive: false });

  app.querySelector(".geo-zin").addEventListener("click", function () {
    zoomAt(1.5, vb.x + vb.w / 2, vb.y + vb.h / 2);
  });
  app.querySelector(".geo-zout").addEventListener("click", function () {
    zoomAt(1 / 1.5, vb.x + vb.w / 2, vb.y + vb.h / 2);
  });
  app.querySelector(".geo-zreset").addEventListener("click", resetZoom);

  // ---- the round ------------------------------------------------------

  var queue = [], cur = null, total = 0, done = 0, firstTry = 0, missed = [], locked = false;

  function setState(id, state) {
    var g = groups[id];
    if (!g) { return; }
    ["is-target", "is-good", "is-late", "is-shown", "is-wrong"].forEach(function (s) { g.classList.remove(s); });
    if (state) { g.classList.add(state); }
  }

  function start(ids) {
    drawMap();
    var set = DATA.filter(function (c) { return inView(c, settings.view); });
    if (!ids) {
      ids = shuffle(set.map(function (c) { return c.id; }));
      if (settings.size) { ids = ids.slice(0, settings.size); }
    } else {
      ids = shuffle(ids.slice());
    }
    queue = ids;
    total = ids.length;
    done = 0; firstTry = 0; missed = [];
    doneEl.hidden = true;
    doneEl.innerHTML = "";
    nextQuestion();
  }

  function showScore() {
    scoreEl.textContent = (cur ? "Country " + Math.min(done + 1, total) : "Done: " + total) +
      " of " + total + " · " + firstTry + " right first time";
  }

  function nextQuestion() {
    nextBtn.hidden = true;
    feedbackEl.textContent = "";
    feedbackEl.className = "geo-feedback";
    answerEl.innerHTML = "";
    if (!queue.length) { cur = null; finish(); return; }
    cur = { id: queue.shift(), tries: 0 };
    locked = false;
    var c = byId[cur.id];
    if (settings.mode === "find") {
      promptEl.innerHTML = "Find <strong>" + esc(c.name) + "</strong>";
    } else {
      promptEl.textContent = "Which country is in orange?";
      setState(cur.id, "is-target");
      bringToFront(cur.id);
      buildAnswer(c);
    }
    showScore();
  }

  function bringToFront(id) {
    var g = groups[id];
    if (g) { svg.appendChild(g); }
  }

  function settle(result) {
    // result: "good" first try, "late" after a miss, "shown" given up.
    var c = byId[cur.id];
    locked = true;
    done += 1;
    if (result === "good") { firstTry += 1; } else { missed.push(cur.id); }
    setState(cur.id, "is-" + result);
    bringToFront(cur.id);
    if (result === "shown") {
      feedbackEl.className = "geo-feedback is-bad";
      feedbackEl.textContent = (settings.mode === "find" ? "Here is " : "It is ") + c.name + ".";
      nextBtn.hidden = false;
      nextBtn.focus({ preventScroll: true });
    } else {
      feedbackEl.className = "geo-feedback is-ok";
      feedbackEl.textContent = "Yes, " + c.name + ".";
      setTimeout(nextQuestion, result === "good" ? 900 : 1300);
    }
    showScore();
  }

  function tapCountry(id) {
    if (!cur || locked || settings.mode !== "find") { return; }
    var c = byId[id];
    if (id === cur.id) { settle(cur.tries ? "late" : "good"); return; }
    if (!c.quiz) {
      feedbackEl.className = "geo-feedback";
      feedbackEl.textContent = "That is " + c.name + (c.of ? ", part of " + c.of : "") +
        ". It is not a country in the quiz.";
      return;
    }
    if (!inView(c, settings.view)) {
      feedbackEl.className = "geo-feedback";
      feedbackEl.textContent = "That is " + c.name + ", in " + c.cont[0] + ".";
      return;
    }
    cur.tries += 1;
    var g = groups[id];
    g.classList.add("is-wrong");
    setTimeout(function () { g.classList.remove("is-wrong"); }, 700);
    feedbackEl.className = "geo-feedback is-bad";
    feedbackEl.textContent = "That is " + c.name + ".";
    if (cur.tries >= MAX_TRIES) { settle("shown"); }
  }

  // ---- naming: four choices or a typed answer ------------------------

  function distractors(c) {
    var k = Math.cos(VIEWS[settings.view].lat0 * Math.PI / 180);
    var pool = DATA.filter(function (o) { return o !== c && inView(o, settings.view); });
    pool.sort(function (a, b) {
      return dist(a) - dist(b);
    });
    function dist(o) {
      var dx = (o.lx - c.lx + shiftFor(o.lx - c.lx, 0)) * k, dy = o.ly - c.ly;
      return dx * dx + dy * dy;
    }
    return shuffle(pool.slice(0, 8)).slice(0, 3);
  }

  function buildAnswer(c) {
    if (settings.answer === "choose") {
      var options = shuffle([c].concat(distractors(c)));
      var wrap = document.createElement("div");
      wrap.className = "geo-choices";
      options.forEach(function (o, i) {
        var b = document.createElement("button");
        b.type = "button";
        b.textContent = o.name;
        b.setAttribute("data-key", String(i + 1));
        b.addEventListener("click", function () {
          if (locked) { return; }
          if (o === c) {
            b.classList.add("is-right");
            settle(cur.tries ? "late" : "good");
          } else {
            cur.tries += 1;
            b.classList.add("is-wrong");
            b.disabled = true;
            feedbackEl.className = "geo-feedback is-bad";
            feedbackEl.textContent = "Not " + o.name + ".";
            if (cur.tries >= MAX_TRIES) { settle("shown"); }
          }
        });
        wrap.appendChild(b);
      });
      answerEl.appendChild(wrap);
    } else {
      var form = document.createElement("form");
      form.className = "geo-type";
      form.innerHTML = '<input type="text" autocomplete="off" autocapitalize="words" spellcheck="false" ' +
        'aria-label="Country name" placeholder="Type the country">' +
        '<button type="submit">Check</button><button type="button" class="geo-giveup">Show me</button>';
      var input = form.querySelector("input");
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (locked || !input.value.trim()) { return; }
        var verdict = judge(input.value, c);
        if (verdict === true) {
          settle(cur.tries ? "late" : "good");
          input.disabled = true;
        } else {
          cur.tries += 1;
          feedbackEl.className = "geo-feedback is-bad";
          feedbackEl.textContent = verdict ? "No, " + verdict + " is another country." : "Not quite. Try again.";
          input.select();
          if (cur.tries >= MAX_TRIES) { settle("shown"); input.disabled = true; }
        }
      });
      form.querySelector(".geo-giveup").addEventListener("click", function () {
        if (locked) { return; }
        input.disabled = true;
        settle("shown");
      });
      answerEl.appendChild(form);
      input.focus({ preventScroll: true });
    }
  }

  // true for the right country, a country name for another country, or
  // null for anything else. A typo is forgiven by one letter in a name of
  // five letters or more, and by two in one of eight or more, unless the
  // answer is nearer another country's name.
  function judge(text, c) {
    var t = norm(text);
    if (c.keys.indexOf(t) >= 0) { return true; }
    var other = null, best = Infinity;
    DATA.forEach(function (o) {
      if (!o.quiz) { return; }
      o.keys.forEach(function (key) {
        var d = lev(t, key);
        if (o !== c && d === 0) { other = o.name; }
        if (o !== c && d < best) { best = d; }
      });
    });
    if (other) { return other; }
    var mine = Math.min.apply(null, c.keys.map(function (key) { return lev(t, key); }));
    var allow = t.length >= 8 ? 2 : t.length >= 5 ? 1 : 0;
    return mine <= allow && mine < best ? true : null;
  }

  nextBtn.addEventListener("click", nextQuestion);
  newBtn.addEventListener("click", function () { start(); });

  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) { return; }
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") { return; }
    if (settings.mode === "name" && settings.answer === "choose" && /^[1-4]$/.test(e.key)) {
      var b = answerEl.querySelector('button[data-key="' + e.key + '"]');
      if (b && !b.disabled) { e.preventDefault(); b.click(); }
    }
  });

  function finish() {
    promptEl.textContent = "Round done";
    answerEl.innerHTML = "";
    showScore();
    var html = "<p><strong>" + firstTry + " of " + total + "</strong> right first time.</p>";
    if (missed.length) {
      html += "<p>To practise: " + missed.map(function (id) { return esc(byId[id].name); }).join(", ") +
        '.</p><button type="button" class="geo-again">Practise these ' + missed.length + "</button>";
    }
    doneEl.innerHTML = html;
    doneEl.hidden = false;
    var again = doneEl.querySelector(".geo-again");
    if (again) {
      var redo = missed.slice();
      again.addEventListener("click", function () { start(redo); });
    }
  }

  // ---- settings panel -------------------------------------------------

  function radioRow(name, legend, choices, current, onPick) {
    var fs = document.createElement("fieldset");
    fs.className = "geo-row";
    fs.innerHTML = "<legend>" + esc(legend) + "</legend>";
    choices.forEach(function (ch) {
      var lab = document.createElement("label");
      lab.className = "geo-choice";
      var inp = document.createElement("input");
      inp.type = "radio";
      inp.name = name;
      inp.checked = ch[0] === current;
      inp.addEventListener("change", function () { if (inp.checked) { onPick(ch[0]); } });
      lab.appendChild(inp);
      lab.appendChild(document.createTextNode(" " + ch[1]));
      fs.appendChild(lab);
    });
    return fs;
  }

  function counted(v) {
    return DATA.filter(function (c) { return inView(c, v); }).length;
  }

  function buildSettings() {
    if (!opts) { return; }
    opts.innerHTML = "";
    opts.appendChild(radioRow("geo-view", "Map",
      VIEW_NAMES.map(function (v) { return [v, v + " (" + counted(v) + ")"]; }),
      settings.view, function (v) { settings.view = v; save(); start(); }));
    opts.appendChild(radioRow("geo-mode", "Game",
      [["find", "Find it: tap the named country"], ["name", "Name it: name the orange country"]],
      settings.mode, function (v) { settings.mode = v; save(); start(); }));
    opts.appendChild(radioRow("geo-answer", "Naming",
      [["choose", "Choose from four"], ["type", "Type the name"]],
      settings.answer, function (v) { settings.answer = v; save(); start(); }));
    opts.appendChild(radioRow("geo-size", "Countries per round",
      [[10, "10"], [20, "20"], [0, "All"]],
      settings.size, function (v) { settings.size = v; save(); start(); }));
  }

  buildSettings();
  start();
})();

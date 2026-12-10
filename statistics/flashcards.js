/* Flashcards: a self-graded card deck built from modules.

   Each module file pushes { id, group, title, cards } onto
   window.FLASHCARD_MODULES before this script runs (see
   flashcards-statistics.js for the card fields). Settings turn modules on
   and off and are kept in localStorage, as is each card's last result.

   A round draws the cards missed last time first, then cards not yet seen,
   then the rest, least recently seen first. A card marked "Not yet" comes
   back three cards later and the round ends when every card is marked
   "Got it". Only the first answer to a card in a round is recorded. */
(function () {
  "use strict";

  var MODULES = window.FLASHCARD_MODULES || [];
  var SETTINGS_KEY = "flashcards-settings";
  var PROGRESS_KEY = "flashcards-progress";
  var COME_BACK = 3;

  var app = document.getElementById("fc-app");
  var opts = document.getElementById("fc-options");
  if (!app) { return; }

  // ---- storage --------------------------------------------------------

  function load(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key));
      return v && typeof v === "object" ? v : fallback;
    } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ }
  }

  var settings = load(SETTINGS_KEY, {});
  settings.modules = settings.modules || {};
  if (["term", "def", "mix"].indexOf(settings.face) < 0) { settings.face = "term"; }
  if ([10, 20, 0].indexOf(settings.size) < 0) { settings.size = 20; }
  var progress = load(PROGRESS_KEY, {});

  function isOn(mod) { return settings.modules[mod.id] !== false; }
  function keyOf(mod, card) { return mod.id + ":" + card.id; }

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
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (html != null) { e.innerHTML = html; }
    return e;
  }

  // Formulas are drawn with KaTeX, which the page loads (html-math-method:
  // katex) and which renders synchronously. MathJax 4 was tried first and
  // stalled on later cards while it loaded fonts. Until KaTeX arrives the
  // TeX source shows, and each card retries for ten seconds.
  function typeset(node, tries) {
    var K = window.katex;
    if (!K) {
      if ((tries || 0) < 40) { setTimeout(function () { typeset(node, (tries || 0) + 1); }, 250); }
      return;
    }
    Array.prototype.forEach.call(node.querySelectorAll(".fc-tex"), function (m) {
      if (m.getAttribute("data-done")) { return; }
      try {
        K.render(m.getAttribute("data-tex"), m, { displayMode: true, throwOnError: false });
        m.setAttribute("data-done", "1");
      } catch (e) { /* leave the TeX showing */ }
    });
  }

  // ---- card faces -----------------------------------------------------

  function formulaHtml(card, withLhs) {
    if (!card.formula) { return ""; }
    var lines = [].concat(card.formula);
    return '<div class="fc-formula">' + lines.map(function (tex, i) {
      var lhs = (i === 0 && withLhs && card.lhs) ? card.lhs + " " : "";
      return texHtml(lhs + tex);
    }).join("") + "</div>";
  }
  function texHtml(tex) {
    return '<div class="fc-tex" data-tex="' + esc(tex).replace(/"/g, "&quot;") + '">' + esc(tex) + "</div>";
  }
  function noteHtml(card) {
    return card.note ? '<p class="fc-note">' + esc(card.note) + "</p>" : "";
  }
  function termHtml(card) {
    return '<p class="fc-term">' + esc(card.term) + "</p>" +
      (card.also ? '<p class="fc-also">Also: ' + esc(card.also) + "</p>" : "");
  }

  function faceHtml(item) {
    var c = item.card;
    var prompt, answer, label;
    if (item.face === "term") {
      label = "Term";
      prompt = termHtml(c);
      answer = '<p class="fc-def">' + esc(c.def) + "</p>" + formulaHtml(c, true) + noteHtml(c);
    } else {
      label = "Definition";
      prompt = '<p class="fc-def">' + esc(c.def) + "</p>" + formulaHtml(c, false);
      answer = termHtml(c) + formulaLhsHtml(c) + noteHtml(c);
    }
    return '<p class="fc-label">' + esc(item.mod.title) + " · " + label + "</p>" +
      '<div class="fc-prompt">' + prompt + "</div>" +
      '<div class="fc-answer" hidden>' + answer + "</div>";
  }
  // On a definition-first card the left-hand side was held back; show it
  // with the answer so the whole formula is seen once.
  function formulaLhsHtml(c) {
    return c.lhs ? '<div class="fc-formula">' + texHtml(c.lhs + " " + [].concat(c.formula)[0]) + "</div>" : "";
  }

  // ---- the round ------------------------------------------------------

  var cardEl = app.querySelector(".fc-card");
  var countEl = app.querySelector(".fc-count");
  var meterEl = app.querySelector(".fc-meter span");
  var flipBtn = app.querySelector(".fc-flip");
  var missBtn = app.querySelector(".fc-miss");
  var gotBtn = app.querySelector(".fc-got");
  var skipBtn = app.querySelector(".fc-skip");
  var doneEl = app.querySelector(".fc-done");
  var newBtn = app.querySelector(".fc-new");

  var queue = [], total = 0, known = 0, firstTry = 0, missed = [], skipped = 0, flipped = false;

  function pool() {
    var out = [];
    MODULES.forEach(function (mod) {
      if (!isOn(mod)) { return; }
      mod.cards.forEach(function (card) { out.push({ mod: mod, card: card }); });
    });
    return out;
  }

  function rank(item) {
    var p = progress[keyOf(item.mod, item.card)];
    if (!p) { return [1, 0]; }
    return [p.last === 0 ? 0 : 2, p.when || 0];
  }

  function draw() {
    var items = shuffle(pool());
    items.sort(function (a, b) {
      var ra = rank(a), rb = rank(b);
      return ra[0] - rb[0] || ra[1] - rb[1];
    });
    if (settings.size) { items = items.slice(0, settings.size); }
    return items;
  }

  function faceFor() {
    if (settings.face === "mix") { return Math.random() < 0.5 ? "term" : "def"; }
    return settings.face;
  }

  function start(items) {
    queue = shuffle(items.slice()).map(function (it) {
      return { mod: it.mod, card: it.card, face: faceFor(), tries: 0 };
    });
    total = queue.length;
    known = 0;
    firstTry = 0;
    missed = [];
    skipped = 0;
    doneEl.hidden = true;
    doneEl.innerHTML = "";
    cardEl.hidden = false;
    if (!total) {
      cardEl.innerHTML = '<p class="fc-empty">Every module is turned off. ' +
        "Turn one on under Settings.</p>";
      cardEl.removeAttribute("tabindex");
      flipBtn.hidden = missBtn.hidden = gotBtn.hidden = skipBtn.hidden = true;
      showCount();
      return;
    }
    show();
  }

  function showCount() {
    countEl.textContent = total ? "Known: " + known + " of " + total : "";
    meterEl.style.width = total ? (100 * known / total) + "%" : "0";
  }

  function show() {
    var item = queue[0];
    flipped = false;
    cardEl.innerHTML = faceHtml(item);
    cardEl.setAttribute("tabindex", "0");
    cardEl.setAttribute("aria-label", "Flashcard. Press to turn it over.");
    cardEl.classList.remove("is-flipped");
    flipBtn.hidden = skipBtn.hidden = false;
    missBtn.hidden = gotBtn.hidden = true;
    showCount();
    typeset(cardEl);
  }

  function flip() {
    if (flipped || !queue.length) { return; }
    flipped = true;
    cardEl.querySelector(".fc-answer").hidden = false;
    cardEl.classList.add("is-flipped");
    cardEl.removeAttribute("aria-label");
    flipBtn.hidden = skipBtn.hidden = true;
    missBtn.hidden = gotBtn.hidden = false;
    gotBtn.focus({ preventScroll: true });
  }

  function record(item, ok) {
    if (item.tries) { return; }
    var k = keyOf(item.mod, item.card);
    var p = progress[k] || { seen: 0, missed: 0 };
    p.seen += 1;
    if (!ok) { p.missed += 1; }
    p.last = ok ? 1 : 0;
    p.when = Date.now();
    progress[k] = p;
    save(PROGRESS_KEY, progress);
    showProgressNote();
  }

  function answer(ok) {
    if (!flipped) { return; }
    var item = queue.shift();
    record(item, ok);
    if (ok) {
      known += 1;
      if (!item.tries) { firstTry += 1; }
    } else {
      if (!item.tries) { missed.push(item); }
      item.face = faceFor();
      queue.splice(Math.min(COME_BACK, queue.length), 0, item);
    }
    item.tries += 1;
    if (queue.length) { show(); } else { finish(); }
  }

  // A skipped card leaves this round unseen and unrecorded, so it comes up
  // again in a later round as if it had not been drawn.
  function skip() {
    if (flipped || !queue.length) { return; }
    var item = queue.shift();
    skipped += 1;
    total -= 1;
    if (queue.length) { show(); } else { finish(); }
  }

  function finish() {
    showCount();
    cardEl.hidden = true;
    flipBtn.hidden = missBtn.hidden = gotBtn.hidden = skipBtn.hidden = true;
    var html = '<p class="fc-done-head">Round done: ' + firstTry + " of " + total +
      " on the first try.</p>";
    if (skipped) { html += "<p>Skipped: " + skipped + (skipped === 1 ? " card" : " cards") + ".</p>"; }
    if (missed.length) {
      html += "<p>Missed at first:</p><ul>" + missed.map(function (it) {
        return "<li>" + esc(it.card.term) + "</li>";
      }).join("") + "</ul>" +
        '<button type="button" class="fc-again">Practise these ' + missed.length + " again</button>";
    }
    doneEl.innerHTML = html;
    doneEl.hidden = false;
    var again = doneEl.querySelector(".fc-again");
    if (again) {
      var redo = missed.slice();
      again.addEventListener("click", function () { start(redo); });
      again.focus({ preventScroll: true });
    } else {
      newBtn.focus({ preventScroll: true });
    }
  }

  cardEl.addEventListener("click", flip);
  flipBtn.addEventListener("click", flip);
  missBtn.addEventListener("click", function () { answer(false); });
  gotBtn.addEventListener("click", function () { answer(true); });
  skipBtn.addEventListener("click", skip);
  newBtn.addEventListener("click", function () { start(draw()); });

  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) { return; }
    var t = e.target;
    var tag = t && t.tagName;
    if (t !== cardEl && (tag === "INPUT" || tag === "BUTTON" || tag === "SELECT" ||
        tag === "TEXTAREA" || (t && t.isContentEditable))) { return; }
    if (!queue.length || cardEl.hidden) { return; }
    if (!flipped && (e.key === " " || e.key === "Enter")) {
      e.preventDefault(); flip();
    } else if (!flipped && (e.key === "s" || e.key === "S")) {
      e.preventDefault(); skip();
    } else if (flipped && (e.key === "ArrowLeft" || e.key === "1")) {
      e.preventDefault(); answer(false);
    } else if (flipped && (e.key === "ArrowRight" || e.key === "2")) {
      e.preventDefault(); answer(true);
    }
  });

  // ---- settings -------------------------------------------------------

  var noteEl = null;

  function showProgressNote() {
    if (!noteEl) { return; }
    var all = pool(), seen = 0, miss = 0;
    all.forEach(function (it) {
      var p = progress[keyOf(it.mod, it.card)];
      if (p) { seen += 1; if (p.last === 0) { miss += 1; } }
    });
    noteEl.textContent = all.length ?
      "Seen " + seen + " of the " + all.length + " cards turned on. " +
      miss + (miss === 1 ? " was" : " were") + " missed the last time " +
      (miss === 1 ? "it" : "they") + " came up, and will come first." : "";
  }

  function radioRow(name, legend, choices, current, onPick) {
    var fs = el("fieldset", "fc-row");
    fs.appendChild(el("legend", null, esc(legend)));
    choices.forEach(function (c) {
      var lab = el("label", "fc-choice");
      var inp = document.createElement("input");
      inp.type = "radio";
      inp.name = name;
      inp.checked = c[0] === current;
      inp.addEventListener("change", function () { if (inp.checked) { onPick(c[0]); } });
      lab.appendChild(inp);
      lab.appendChild(document.createTextNode(" " + c[1]));
      fs.appendChild(lab);
    });
    return fs;
  }

  function buildSettings() {
    if (!opts) { return; }
    opts.innerHTML = "";

    var groups = {};
    var order = [];
    MODULES.forEach(function (mod) {
      if (!groups[mod.group]) { groups[mod.group] = []; order.push(mod.group); }
      groups[mod.group].push(mod);
    });
    order.forEach(function (g) {
      var fs = el("fieldset", "fc-row fc-modules");
      fs.appendChild(el("legend", null, esc(g)));
      groups[g].forEach(function (mod) {
        var lab = el("label", "fc-choice");
        var inp = document.createElement("input");
        inp.type = "checkbox";
        inp.checked = isOn(mod);
        inp.addEventListener("change", function () {
          settings.modules[mod.id] = inp.checked;
          save(SETTINGS_KEY, settings);
          showProgressNote();
          start(draw());
        });
        lab.appendChild(inp);
        lab.appendChild(document.createTextNode(" " + mod.title + " (" + mod.cards.length + ")"));
        fs.appendChild(lab);
      });
      opts.appendChild(fs);
    });

    opts.appendChild(radioRow("fc-face", "Show first",
      [["term", "The term"], ["def", "The definition"], ["mix", "Either"]],
      settings.face, function (v) {
        settings.face = v; save(SETTINGS_KEY, settings); start(draw());
      }));
    opts.appendChild(radioRow("fc-size", "Cards per round",
      [[10, "10"], [20, "20"], [0, "All"]],
      settings.size, function (v) {
        settings.size = v; save(SETTINGS_KEY, settings); start(draw());
      }));

    noteEl = el("p", "fc-progress-note");
    opts.appendChild(noteEl);
    var reset = el("button", "fc-reset", "Forget my progress");
    reset.type = "button";
    reset.addEventListener("click", function () {
      if (!window.confirm("Forget which cards you have seen and missed?")) { return; }
      progress = {};
      save(PROGRESS_KEY, progress);
      showProgressNote();
      start(draw());
    });
    opts.appendChild(reset);
    showProgressNote();
  }

  buildSettings();
  start(draw());
})();

// The two reading games, Read It and Build It, sharing the word lists in
// phonics-words.js. Each page holds one game's root element, and this file
// runs whichever it finds.
//
// Stars work as in the math games: a whole star for a right answer on the
// first try, and none after a miss.
(function () {
  "use strict";

  var P = window.PHONICS;
  if (!P) return;

  var HEART = {}, NAMES = {};
  P.heart.forEach(function (w) { HEART[w] = true; });
  P.names.forEach(function (w) { NAMES[w] = true; });
  var SOUND_ALIKE = [["ee", "ea"], ["oa", "ow"], ["er", "ir", "ur"], ["c", "k", "ck"]];
  var CONSONANTS = ["b", "d", "f", "g", "h", "j", "l", "m", "n", "p", "r", "s", "t", "v", "w", "z"];
  var LEVEL_KEY = "reading-games-level", SAY_KEY = "reading-games-say";

  // ---- helpers ------------------------------------------------------------
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function parseWord(spec) {
    return spec.split(" ").map(function (tok) {
      return { text: tok.replace(/[*~]/g, ""), focus: tok.indexOf("*") >= 0, silent: tok.indexOf("~") >= 0 };
    });
  }
  function plain(spec) {
    return parseWord(spec).map(function (g) { return g.text; }).join("");
  }
  function levelById(id) {
    for (var i = 0; i < P.levels.length; i++) if (P.levels[i].id === id) return P.levels[i];
    return P.levels[0];
  }
  function stored(key, fallback) {
    try { return window.localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
  }
  function store(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* private mode */ }
  }

  var voice = null;
  function pickVoice() {
    if (!window.speechSynthesis) return;
    var vs = window.speechSynthesis.getVoices();
    for (var i = 0; i < vs.length; i++) {
      if (/^en[-_]US/i.test(vs[i].lang)) { voice = vs[i]; return; }
    }
    for (i = 0; i < vs.length; i++) if (/^en/i.test(vs[i].lang)) { voice = vs[i]; return; }
  }
  if (window.speechSynthesis) {
    pickVoice();
    window.speechSynthesis.onvoiceschanged = pickVoice;
  }
  function say(text) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.rate = 0.8;
    u.lang = "en-US";
    if (voice) u.voice = voice;
    window.speechSynthesis.speak(u);
  }

  // A word drawn grapheme by grapheme: the level's pattern in colour, a dot
  // under each single letter and a dash under each letter team, silent
  // letters grey, and an arc from a vowel to its silent e.
  function drawWord(spec, level, big) {
    var box = el("span", "rd-word" + (big ? " is-big" : ""));
    var gs = parseWord(spec), spans = [];
    gs.forEach(function (g) {
      var s = el("span", "rd-g", g.text);
      if (g.focus) s.classList.add("is-focus");
      if (g.silent) s.classList.add("is-silent");
      s.classList.add(g.text.length > 1 ? "is-team" : "is-single");
      box.appendChild(s);
      spans.push(s);
    });
    if (level && level.vce) {
      var last = gs.length - 1, vowel = -1;
      for (var i = 0; i < last; i++) if (gs[i].focus) vowel = i;
      if (vowel >= 0 && gs[last].focus) {
        spans[last].classList.add("is-silent");
        box.dataset.arcFrom = vowel;
        box.dataset.arcTo = last;
      }
    }
    return box;
  }
  function drawArcs(container) {
    var words = container.querySelectorAll(".rd-word[data-arc-from]");
    for (var i = 0; i < words.length; i++) {
      var w = words[i], old = w.querySelector("svg");
      if (old) old.remove();
      var gs = w.querySelectorAll(".rd-g");
      var a = gs[+w.dataset.arcFrom], b = gs[+w.dataset.arcTo];
      var box = w.getBoundingClientRect(), ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      if (!box.width) continue;
      var x1 = ra.left + ra.width / 2 - box.left, x2 = rb.left + rb.width / 2 - box.left;
      var h = Math.max(10, box.height * 0.28);
      var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "rd-arc");
      svg.setAttribute("width", box.width);
      svg.setAttribute("height", h + 4);
      svg.style.top = (Math.min(ra.top, rb.top) - box.top - h + 2) + "px";
      var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", "M" + x1 + "," + (h + 2) + " Q" + (x1 + x2) / 2 + "," + (-h + 6) + " " + x2 + "," + (h + 2));
      svg.appendChild(path);
      w.appendChild(svg);
    }
  }
  window.addEventListener("resize", function () { drawArcs(document); });

  // A sentence with heart words marked and names in bold.
  function drawSentence(text) {
    var p = el("p", "rd-sentence");
    text.split(" ").forEach(function (tok, i) {
      if (i > 0) p.appendChild(document.createTextNode(" "));
      var m = tok.match(/^([A-Za-z-]+)(.*)$/), word = m ? m[1] : tok, tail = m ? m[2] : "";
      var span = el("span", "rd-sw", word);
      if (NAMES[word]) span.classList.add("is-name");
      else if (HEART[word.toLowerCase()]) span.classList.add("is-heart");
      p.appendChild(span);
      if (tail) p.appendChild(document.createTextNode(tail));
    });
    return p;
  }

  // ---- settings shared by both games --------------------------------------
  function buildSettings(optionsRoot, onChange) {
    var levelsBox = optionsRoot.querySelector(".rd-levels");
    var sayBox = optionsRoot.querySelector(".rd-say");
    var current = stored(LEVEL_KEY, P.levels[0].id), groups = {}, order = [];
    P.levels.forEach(function (lv) {
      if (!groups[lv.group]) { groups[lv.group] = []; order.push(lv.group); }
      groups[lv.group].push(lv);
    });
    order.forEach(function (g) {
      var row = el("div", "rd-row");
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", g);
      row.appendChild(el("span", "rd-label", g));
      groups[g].forEach(function (lv) {
        var b = el("button", "", lv.label);
        b.type = "button";
        b.dataset.level = lv.id;
        b.setAttribute("aria-pressed", lv.id === current ? "true" : "false");
        b.setAttribute("aria-label", lv.name);
        row.appendChild(b);
      });
      levelsBox.appendChild(row);
    });
    var note = optionsRoot.querySelector(".rd-level-note");
    function describe() { note.textContent = "Now: " + levelById(current).sound + "."; }
    describe();
    levelsBox.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-level]");
      if (!b) return;
      current = b.dataset.level;
      store(LEVEL_KEY, current);
      var all = levelsBox.querySelectorAll("button[data-level]");
      for (var i = 0; i < all.length; i++) all[i].setAttribute("aria-pressed", all[i] === b ? "true" : "false");
      describe();
      onChange();
    });
    if (sayBox) {
      sayBox.checked = stored(SAY_KEY, "on") === "on";
      sayBox.addEventListener("change", function () { store(SAY_KEY, sayBox.checked ? "on" : "off"); });
    }
    return {
      level: function () { return levelById(current); },
      sayOn: function () { return !sayBox || sayBox.checked; }
    };
  }

  function drawStars(box, marks, total) {
    box.innerHTML = "";
    var got = 0;
    for (var i = 0; i < total; i++) {
      var s = el("span", "rd-slot", "★");
      if (marks[i] === 1) { s.classList.add("is-full"); got++; }
      box.appendChild(s);
    }
    box.setAttribute("aria-label", got + " of " + total + " stars");
    return got;
  }

  function shake(node) {
    node.classList.remove("is-shaking");
    void node.offsetWidth;
    node.classList.add("is-shaking");
  }

  // ---- Read It ------------------------------------------------------------
  function readIt(root, optionsRoot) {
    var ui = {
      stars: root.querySelector(".rd-stars"),
      card: root.querySelector(".rd-card"),
      choices: root.querySelector(".rd-choices"),
      status: root.querySelector(".rd-status"),
      hear: root.querySelector(".rd-hear"),
      next: root.querySelector(".rd-next"),
      fresh: root.querySelector(".rd-new")
    };
    var settings = buildSettings(optionsRoot, newRound);
    var st = null;

    function newRound() {
      var lv = settings.level();
      var words = shuffle(lv.words).slice(0, 6).map(function (w) { return { kind: "word", w: w }; });
      var sents = shuffle(lv.sentences).slice(0, 3).map(function (s) { return { kind: "sentence", s: s }; });
      st = { level: lv, items: words.concat(sents), i: 0, marks: [], wrong: 0, answered: false };
      show();
    }

    function setStatus(t) { ui.status.textContent = t; }

    function show() {
      var item = st.items[st.i];
      st.wrong = 0;
      st.answered = false;
      ui.card.innerHTML = "";
      ui.choices.innerHTML = "";
      ui.next.hidden = true;
      ui.hear.hidden = true;
      drawStars(ui.stars, st.marks, st.items.length);
      if (item.kind === "word") {
        ui.card.appendChild(drawWord(item.w[0], st.level, true));
        var others = shuffle(st.level.words.filter(function (w) { return w[0] !== item.w[0] && w[1] !== item.w[1]; })).slice(0, 2);
        shuffle([item.w].concat(others)).forEach(function (w, k) {
          var b = el("button", "rd-pic", w[1]);
          b.type = "button";
          b.dataset.answer = w[0] === item.w[0] ? "yes" : "no";
          b.setAttribute("aria-label", "Picture " + (k + 1) + ": " + plain(w[0]));
          ui.choices.appendChild(b);
        });
        ui.choices.className = "rd-choices is-pictures";
        setStatus("Read the word. Which picture is it?");
      } else {
        ui.card.appendChild(drawSentence(item.s[0]));
        [["yes", "👍 Yes"], ["no", "👎 No"]].forEach(function (c) {
          var b = el("button", "rd-yn", c[1]);
          b.type = "button";
          b.dataset.answer = (c[0] === "yes") === item.s[1] ? "yes" : "no";
          ui.choices.appendChild(b);
        });
        ui.choices.className = "rd-choices is-yesno";
        setStatus("Read it. Yes or no?");
      }
      drawArcs(ui.card);
    }

    function spoken() {
      var item = st.items[st.i];
      return item.kind === "word" ? plain(item.w[0]) : item.s[0];
    }

    function answer(b) {
      if (st.answered || b.disabled) return;
      var item = st.items[st.i];
      if (b.dataset.answer === "yes") {
        st.answered = true;
        st.marks.push(st.wrong === 0 ? 1 : 0);
        drawStars(ui.stars, st.marks, st.items.length);
        b.classList.add("is-right");
        setStatus(st.wrong === 0 ? "Yes! A star." : "You got it!");
        ui.hear.hidden = false;
        if (settings.sayOn()) say(spoken());
        ui.next.hidden = false;
        ui.next.textContent = st.i === st.items.length - 1 ? "See the stars" : "Next";
        ui.next.focus({ preventScroll: true });
      } else {
        st.wrong++;
        b.disabled = true;
        b.classList.add("is-wrong");
        shake(ui.card);
        ui.hear.hidden = false;
        setStatus(item.kind === "sentence" ? "Not quite. Read it again, or press Hear it." :
          "Not that one. Sound it out again, or press Hear it.");
      }
    }

    function next() {
      if (st.i < st.items.length - 1) { st.i++; show(); return; }
      var got = drawStars(ui.stars, st.marks, st.items.length);
      ui.card.innerHTML = "";
      ui.choices.innerHTML = "";
      ui.hear.hidden = true;
      ui.next.hidden = true;
      ui.card.appendChild(el("p", "rd-done", got + " stars out of " + st.items.length + "!"));
      var missed = st.items.filter(function (it, k) { return st.marks[k] === 0; });
      if (missed.length) {
        var p = el("p", "rd-missed-title", "Read these again together:");
        ui.card.appendChild(p);
        missed.forEach(function (it) {
          ui.card.appendChild(it.kind === "word" ? drawWord(it.w[0], st.level, false) : drawSentence(it.s[0]));
          ui.card.appendChild(document.createElement("br"));
        });
        drawArcs(ui.card);
      }
      setStatus(got === st.items.length ? "Every one on the first try!" : "Press New round to play again.");
    }

    ui.choices.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (b) answer(b);
    });
    ui.hear.addEventListener("click", function () { say(spoken()); });
    ui.next.addEventListener("click", next);
    ui.fresh.addEventListener("click", newRound);
    document.addEventListener("keydown", function (e) {
      if (!st || e.target.closest("input, select, textarea")) return;
      var bs = ui.choices.querySelectorAll("button");
      var k = e.key.toLowerCase();
      if (/^[1-3]$/.test(k) && bs[+k - 1] && bs.length === 3) answer(bs[+k - 1]);
      else if (k === "y" && bs.length === 2) answer(bs[0]);
      else if (k === "n" && bs.length === 2) answer(bs[1]);
      else if (k === "enter" && !ui.next.hidden) { e.preventDefault(); next(); }
    });
    newRound();
  }

  // ---- Build It -----------------------------------------------------------
  function buildIt(root, optionsRoot) {
    var ui = {
      stars: root.querySelector(".rd-stars"),
      pic: root.querySelector(".rd-picture"),
      boxes: root.querySelector(".rd-boxes"),
      tiles: root.querySelector(".rd-tiles"),
      status: root.querySelector(".rd-status"),
      hear: root.querySelector(".rd-hear"),
      next: root.querySelector(".rd-next"),
      fresh: root.querySelector(".rd-new"),
      shown: root.querySelector(".rd-shown")
    };
    var settings = buildSettings(optionsRoot, newRound);
    var st = null;

    function alikes(g) {
      for (var i = 0; i < SOUND_ALIKE.length; i++) if (SOUND_ALIKE[i].indexOf(g) >= 0) return SOUND_ALIKE[i];
      return [g];
    }

    function newRound() {
      var lv = settings.level();
      st = { level: lv, words: shuffle(lv.words).slice(0, 6), i: 0, marks: [] };
      show();
    }

    function show() {
      var w = st.words[st.i], gs = parseWord(w[0]);
      st.target = gs.map(function (g) { return g.text; });
      st.filled = st.target.map(function () { return null; });
      st.wrong = 0;
      st.done = false;
      var banned = {};
      st.target.forEach(function (g) { alikes(g).forEach(function (a) { banned[a] = true; }); });
      var extra = shuffle(st.level.spellWith.filter(function (g) { return !banned[g]; })).slice(0, 3);
      var cons = shuffle(CONSONANTS.filter(function (c) { return !banned[c] && extra.indexOf(c) < 0; }))[0];
      st.tiles = shuffle(st.target.concat(extra, [cons])).map(function (t, k) { return { text: t, id: k, used: false }; });
      ui.pic.textContent = w[1];
      ui.pic.setAttribute("aria-label", "Picture of the word to build");
      ui.shown.innerHTML = "";
      ui.next.hidden = true;
      drawStars(ui.stars, st.marks, st.words.length);
      render();
      ui.status.textContent = "Press Hear it, then build the word, one sound in each box.";
      if (settings.sayOn()) say(plain(w[0]));
    }

    function render() {
      ui.boxes.innerHTML = "";
      st.filled.forEach(function (f, k) {
        var b = el("button", "rd-box" + (f ? " is-filled" : ""), f ? f.text : "");
        b.type = "button";
        b.dataset.k = k;
        b.setAttribute("aria-label", f ? "Box " + (k + 1) + ": " + f.text + ". Tap to take it out." : "Box " + (k + 1) + ", empty");
        if (st.done) b.disabled = true;
        ui.boxes.appendChild(b);
      });
      ui.tiles.innerHTML = "";
      st.tiles.forEach(function (t) {
        var b = el("button", "rd-tile" + (t.text.length > 1 ? " is-team" : ""), t.text);
        b.type = "button";
        b.dataset.id = t.id;
        b.disabled = t.used || st.done;
        ui.tiles.appendChild(b);
      });
    }

    function place(id) {
      var t = st.tiles[id], k = st.filled.indexOf(null);
      if (!t || t.used || k < 0 || st.done) return;
      t.used = true;
      st.filled[k] = t;
      render();
      if (st.filled.indexOf(null) < 0) check();
    }

    function takeOut(k) {
      var f = st.filled[k];
      if (!f || st.done) return;
      f.used = false;
      st.filled[k] = null;
      render();
    }

    function check() {
      var ok = st.filled.every(function (f, k) { return f.text === st.target[k]; });
      var w = st.words[st.i];
      if (ok) {
        st.done = true;
        st.marks.push(st.wrong === 0 ? 1 : 0);
        drawStars(ui.stars, st.marks, st.words.length);
        render();
        ui.shown.appendChild(drawWord(w[0], st.level, true));
        drawArcs(ui.shown);
        ui.status.textContent = st.wrong === 0 ? "You built it! A star." : "You built it!";
        if (settings.sayOn()) say(plain(w[0]));
        ui.next.hidden = false;
        ui.next.textContent = st.i === st.words.length - 1 ? "See the stars" : "Next";
        ui.next.focus({ preventScroll: true });
        return;
      }
      st.wrong++;
      shake(ui.boxes);
      // Keep the boxes that are right and hand back the rest.
      st.filled.forEach(function (f, k) {
        if (f.text !== st.target[k]) { f.used = false; st.filled[k] = null; }
      });
      render();
      if (st.wrong >= 2) {
        ui.shown.innerHTML = "";
        ui.shown.appendChild(drawWord(w[0], st.level, true));
        drawArcs(ui.shown);
        ui.status.textContent = "Here is the word. Build it to go on.";
      } else {
        ui.status.textContent = "Some sounds are in the wrong box. Listen again and fix them.";
      }
    }

    function next() {
      if (st.i < st.words.length - 1) { st.i++; show(); return; }
      var got = drawStars(ui.stars, st.marks, st.words.length);
      ui.pic.textContent = "🏁";
      ui.boxes.innerHTML = "";
      ui.tiles.innerHTML = "";
      ui.shown.innerHTML = "";
      ui.next.hidden = true;
      ui.shown.appendChild(el("p", "rd-done", got + " stars out of " + st.words.length + "!"));
      ui.status.textContent = got === st.words.length ? "Every one on the first try!" : "Press New round to play again.";
    }

    ui.tiles.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (b) place(+b.dataset.id);
    });
    ui.boxes.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (b) takeOut(+b.dataset.k);
    });
    ui.hear.addEventListener("click", function () { if (st.words[st.i]) say(plain(st.words[st.i][0])); });
    ui.next.addEventListener("click", next);
    ui.fresh.addEventListener("click", newRound);
    newRound();
  }

  var r = document.getElementById("ri-game");
  if (r) readIt(r, document.getElementById("ri-options"));
  var b = document.getElementById("bi-game");
  if (b) buildIt(b, document.getElementById("bi-options"));
})();

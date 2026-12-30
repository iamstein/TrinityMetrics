// The three reading games, Read It, Build It and Sound Hunt, sharing the word
// lists in phonics-words.js. Each page holds one game's root element, and
// this file runs whichever it finds.
//
// Every game has two ways to play, chosen in Settings: one sound, which
// practises the chosen level alone, and mixed, which draws from that level
// and every easier one.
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
  // Spellings that make the same sound, so Build It never offers one as a
  // spare tile beside the other.
  var SOUND_ALIKE = [["ee", "ea", "ey", "y"], ["oa", "ow"], ["ou", "ow"], ["er", "ir", "ur"],
                     ["c", "k", "ck"], ["ai", "ay"], ["igh", "ie", "y"], ["oo", "ew", "ue"],
                     ["oi", "oy"], ["aw", "au"], ["air", "ear", "are"], ["eer", "ear"],
                     ["n", "kn"], ["r", "wr"], ["m", "mb"], ["w", "wh"], ["f", "ph"],
                     ["ch", "tch"], ["j", "dge"], ["g", "gh"]];
  var CONSONANTS = ["b", "d", "f", "g", "h", "j", "l", "m", "n", "p", "r", "s", "t", "v", "w", "z"];
  var LEVEL_KEY = "reading-games-level", SAY_KEY = "reading-games-say", MODE_KEY = "reading-games-mode";
  var SOUND_HELP = "No sound came out. On an iPhone or iPad, check that the phone is not on silent " +
    "(the switch on the side) and that the volume is up, then press Hear it again.";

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
      return {
        text: tok.replace(/[*~^]/g, ""),
        focus: tok.indexOf("*") >= 0,
        silent: tok.indexOf("~") >= 0,
        arc: tok.indexOf("^") >= 0
      };
    });
  }
  function plain(spec) {
    return parseWord(spec).map(function (g) { return g.text; }).join("");
  }
  function levelIndex(id) {
    for (var i = 0; i < P.levels.length; i++) if (P.levels[i].id === id) return i;
    return -1;
  }
  function levelById(id) {
    var i = levelIndex(id);
    return P.levels[i < 0 ? 0 : i];
  }
  function stored(key, fallback) {
    try { return window.localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
  }
  function store(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* private mode */ }
  }

  // The levels a round draws from: the chosen one, or it and every easier
  // one when mixed.
  function levelsFor(level, mode) {
    var i = P.levels.indexOf(level);
    return mode === "mix" ? P.levels.slice(0, i + 1) : [level];
  }
  // Up to n items spread over the levels: each pick takes a level at random
  // among those with something left, so an early level with many words does
  // not crowd out the rest. Items whose key repeats are skipped.
  function spread(levels, listOf, n, keyOf) {
    var buckets = [], out = [], seen = {};
    levels.forEach(function (lv) {
      var items = shuffle(listOf(lv) || []).map(function (x) { return { lv: lv, x: x }; });
      if (items.length) buckets.push(items);
    });
    while (out.length < n && buckets.length) {
      var k = Math.floor(Math.random() * buckets.length), item = buckets[k].pop();
      if (!buckets[k].length) buckets.splice(k, 1);
      var key = keyOf(item.x);
      if (seen[key]) continue;
      seen[key] = true;
      out.push(item);
    }
    return out;
  }

  // ---- speech -------------------------------------------------------------
  // Phones are fussy about speech: iOS plays nothing until a tap has started
  // it, stays quiet when the phone is on silent, and can drop a word spoken
  // straight after cancelling another. So the games speak only after the
  // first tap or key, retry once if nothing starts, and say on screen when
  // no sound came out after the child asked for it.
  var synth = window.speechSynthesis || null, voice = null, userActed = false, sayToken = 0;
  var GOOD_VOICES = /^(Samantha|Ava|Allison|Susan|Nicky|Alex|Google US English|Microsoft (Aria|Jenny|Zira|Guy|Ana))/i;
  function pickVoice() {
    if (!synth) return;
    var vs = synth.getVoices(), en = [], i;
    for (i = 0; i < vs.length; i++) if (/^en[-_]US/i.test(vs[i].lang)) en.push(vs[i]);
    voice = null;
    for (i = 0; i < en.length; i++) if (GOOD_VOICES.test(en[i].name)) { voice = en[i]; return; }
    for (i = 0; i < en.length; i++) if (en[i]["default"]) { voice = en[i]; return; }
    // Otherwise leave the choice to the device, which skips the novelty
    // voices that some systems list first.
  }
  if (synth) {
    pickVoice();
    if (synth.addEventListener) synth.addEventListener("voiceschanged", pickVoice);
    else synth.onvoiceschanged = pickVoice;
  }
  function markActed() { userActed = true; }
  document.addEventListener("pointerdown", markActed, true);
  document.addEventListener("touchstart", markActed, true);
  document.addEventListener("keydown", markActed, true);

  // Speak text. onFail, when given, is told if no sound starts; it is passed
  // only when the child pressed Hear it, so a word spoken on its own never
  // raises a warning.
  function say(text, onFail) {
    if (!synth || typeof window.SpeechSynthesisUtterance === "undefined") {
      if (onFail) onFail("This browser cannot read words aloud. Try opening the page in Safari or Chrome.");
      return;
    }
    if (!userActed && !onFail) return;
    var token = ++sayToken, started = false, tries = 0;
    function speakOnce() {
      if (token !== sayToken) return;
      tries++;
      var u = new window.SpeechSynthesisUtterance(text);
      u.rate = 0.8;
      u.lang = "en-US";
      if (voice) u.voice = voice;
      u.onstart = function () { started = true; };
      u.onerror = function (e) {
        var why = e && e.error;
        if (why === "interrupted" || why === "canceled") return;
        if (onFail && token === sayToken) onFail(SOUND_HELP);
      };
      try { synth.resume(); } catch (e) { /* not paused */ }
      synth.speak(u);
    }
    if (synth.speaking || synth.pending) synth.cancel();
    speakOnce();
    window.setTimeout(function () {
      if (token === sayToken && !started && !synth.speaking && tries < 2) {
        synth.cancel();
        speakOnce();
      }
    }, 600);
    if (onFail) {
      window.setTimeout(function () {
        if (token === sayToken && !started && !synth.speaking) onFail(SOUND_HELP);
      }, 3000);
    }
  }
  // A line under a game's buttons for the no-sound message.
  function soundNote(root) {
    var p = el("p", "rd-sound-note");
    p.setAttribute("role", "status");
    p.hidden = true;
    root.querySelector(".rd-board").appendChild(p);
    return {
      show: function (msg) { p.textContent = msg; p.hidden = false; },
      hide: function () { p.hidden = true; }
    };
  }

  // ---- drawing ------------------------------------------------------------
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
    var from = -1, to = -1;
    gs.forEach(function (g, i) {
      if (!g.arc) return;
      if (from < 0) from = i; else to = i;
    });
    if (to < 0 && level && level.vce) {
      var last = gs.length - 1;
      from = -1;
      for (var i = 0; i < last; i++) if (gs[i].focus) from = i;
      if (from >= 0 && gs[last].focus) to = last;
    }
    if (from >= 0 && to > from) {
      spans[to].classList.add("is-silent");
      box.dataset.arcFrom = from;
      box.dataset.arcTo = to;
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

  function isHeart(word, level) {
    var w = word.toLowerCase();
    if (!HEART[w]) return false;
    var until = P.heartUntil && P.heartUntil[w];
    return !(until && level && P.levels.indexOf(level) >= levelIndex(until));
  }
  // A sentence with heart words marked and names in bold.
  function drawSentence(text, level) {
    var p = el("p", "rd-sentence");
    text.split(" ").forEach(function (tok, i) {
      if (i > 0) p.appendChild(document.createTextNode(" "));
      var m = tok.match(/^([A-Za-z-]+)(.*)$/), word = m ? m[1] : tok, tail = m ? m[2] : "";
      var span = el("span", "rd-sw", word);
      if (NAMES[word]) span.classList.add("is-name");
      else if (isHeart(word, level)) span.classList.add("is-heart");
      p.appendChild(span);
      if (tail) p.appendChild(document.createTextNode(tail));
    });
    return p;
  }

  // ---- settings shared by the games ---------------------------------------
  // levelsNote, when given, says what a level covers in a game with no choice
  // of mix, and takes the place of that choice.
  function buildSettings(optionsRoot, onChange, levelsNote) {
    var levelsBox = optionsRoot.querySelector(".rd-levels");
    var sayBox = optionsRoot.querySelector(".rd-say");
    var current = levelById(stored(LEVEL_KEY, P.levels[0].id)).id;
    var mode = stored(MODE_KEY, "one") === "mix" ? "mix" : "one";

    var modeRow = el("div", "rd-row rd-mode");
    modeRow.setAttribute("role", "group");
    modeRow.setAttribute("aria-label", "What to practise");
    modeRow.appendChild(el("span", "rd-label", "Practise"));
    [["one", "Just this sound"], ["mix", "Mix with easier levels"]].forEach(function (m) {
      var b = el("button", "", m[1]);
      b.type = "button";
      b.dataset.mode = m[0];
      b.setAttribute("aria-pressed", m[0] === mode ? "true" : "false");
      modeRow.appendChild(b);
    });
    if (!levelsNote) levelsBox.parentNode.insertBefore(modeRow, levelsBox);

    var groups = {}, order = [];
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
        b.setAttribute("aria-label", "Level " + (levelIndex(lv.id) + 1) + ": " + lv.name);
        row.appendChild(b);
      });
      levelsBox.appendChild(row);
    });

    var note = optionsRoot.querySelector(".rd-level-note");
    function describe() {
      var lv = levelById(current), n = levelIndex(current) + 1;
      var head = "Level " + n + " of " + P.levels.length + ": " + lv.sound + ".";
      if (levelsNote) {
        head += " " + levelsNote;
      } else if (mode === "mix") {
        head += n === 1 ? " There is nothing easier to mix in yet." :
          " Mixed with every level from 1 (short a) to " + n + ".";
      }
      note.textContent = head;
    }
    describe();

    function press(box, attr, value) {
      var all = box.querySelectorAll("button[" + attr + "]");
      for (var i = 0; i < all.length; i++) {
        all[i].setAttribute("aria-pressed", all[i].getAttribute(attr) === value ? "true" : "false");
      }
    }
    levelsBox.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-level]");
      if (!b) return;
      current = b.dataset.level;
      store(LEVEL_KEY, current);
      press(levelsBox, "data-level", current);
      describe();
      onChange();
    });
    modeRow.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-mode]");
      if (!b) return;
      mode = b.dataset.mode;
      store(MODE_KEY, mode);
      press(modeRow, "data-mode", mode);
      describe();
      onChange();
    });
    if (sayBox) {
      sayBox.checked = stored(SAY_KEY, "on") === "on";
      sayBox.addEventListener("change", function () { store(SAY_KEY, sayBox.checked ? "on" : "off"); });
    }
    return {
      level: function () { return levelById(current); },
      levels: function () { return levelsFor(levelById(current), mode); },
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
    var note = soundNote(root);
    var settings = buildSettings(optionsRoot, newRound);
    var st = null;

    function newRound() {
      var levels = settings.levels();
      var words = spread(levels, function (lv) { return lv.words; }, 6, function (w) { return plain(w[0]); })
        .map(function (it) { return { kind: "word", lv: it.lv, w: it.x }; });
      var sents = spread(levels, function (lv) { return lv.sentences; }, 3, function (s) { return s[0]; })
        .map(function (it) { return { kind: "sentence", lv: it.lv, s: it.x }; });
      var pool = [];
      levels.forEach(function (lv) { pool = pool.concat(lv.words); });
      st = { pool: pool, items: words.concat(sents), i: 0, marks: [], wrong: 0, answered: false };
      show();
    }

    function setStatus(t) { ui.status.textContent = t; }

    // Two wrong pictures, from the word's own level when it has enough, so
    // the child has to read the pattern rather than guess from the sound.
    function distractors(item) {
      function ok(w) { return plain(w[0]) !== plain(item.w[0]) && w[1] !== item.w[1]; }
      var own = shuffle(item.lv.words.filter(ok)), picks = [];
      var source = own.length >= 2 ? own : shuffle(st.pool.filter(ok));
      source.forEach(function (w) {
        if (picks.length < 2 && !picks.some(function (p) { return p[1] === w[1]; })) picks.push(w);
      });
      return picks;
    }

    function show() {
      var item = st.items[st.i];
      st.wrong = 0;
      st.answered = false;
      ui.card.innerHTML = "";
      ui.choices.innerHTML = "";
      ui.next.hidden = true;
      ui.hear.hidden = true;
      note.hide();
      drawStars(ui.stars, st.marks, st.items.length);
      if (item.kind === "word") {
        ui.card.appendChild(drawWord(item.w[0], item.lv, true));
        shuffle([item.w].concat(distractors(item))).forEach(function (w, k) {
          var b = el("button", "rd-pic", w[1]);
          b.type = "button";
          b.dataset.answer = w[0] === item.w[0] ? "yes" : "no";
          b.setAttribute("aria-label", "Picture " + (k + 1) + ": " + plain(w[0]));
          ui.choices.appendChild(b);
        });
        ui.choices.className = "rd-choices is-pictures";
        setStatus("Read the word. Which picture is it?");
      } else {
        ui.card.appendChild(drawSentence(item.s[0], item.lv));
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
      note.hide();
      ui.card.appendChild(el("p", "rd-done", got + " stars out of " + st.items.length + "!"));
      var missed = st.items.filter(function (it, k) { return st.marks[k] === 0; });
      if (missed.length) {
        ui.card.appendChild(el("p", "rd-missed-title", "Read these again together:"));
        missed.forEach(function (it) {
          ui.card.appendChild(it.kind === "word" ? drawWord(it.w[0], it.lv, false) : drawSentence(it.s[0], it.lv));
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
    ui.hear.addEventListener("click", function () { note.hide(); say(spoken(), note.show); });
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
    var note = soundNote(root);
    var settings = buildSettings(optionsRoot, newRound);
    var st = null;

    function alikes(g) {
      var out = [g];
      SOUND_ALIKE.forEach(function (group) {
        if (group.indexOf(g) >= 0) out = out.concat(group);
      });
      return out;
    }

    // Six words, from pictures that name themselves where there are enough,
    // topped up with pictures that need the word said.
    function newRound() {
      var levels = settings.levels();
      var clear = spread(levels, function (lv) { return lv.words.filter(function (w) { return !w[2]; }); }, 6,
        function (w) { return plain(w[0]); });
      if (clear.length < 6) {
        var have = {};
        clear.forEach(function (it) { have[plain(it.x[0])] = true; });
        var more = spread(levels, function (lv) { return lv.words.filter(function (w) { return w[2]; }); }, 6,
          function (w) { return plain(w[0]); }).filter(function (it) { return !have[plain(it.x[0])]; });
        clear = clear.concat(more.slice(0, 6 - clear.length));
      }
      st = { words: shuffle(clear), i: 0, marks: [] };
      show();
    }

    function current() { return st.words[st.i]; }

    function show() {
      var item = current(), w = item.x, lv = item.lv, gs = parseWord(w[0]);
      st.target = gs.map(function (g) { return g.text; });
      st.filled = st.target.map(function () { return null; });
      st.wrong = 0;
      st.done = false;
      var banned = {};
      st.target.forEach(function (g) { alikes(g).forEach(function (a) { banned[a] = true; }); });
      (lv.avoid || []).forEach(function (a) { banned[a] = true; });
      var extra = shuffle(lv.spellWith.filter(function (g) { return !banned[g]; })).slice(0, 3);
      var cons = shuffle(CONSONANTS.filter(function (c) { return !banned[c] && extra.indexOf(c) < 0; }))[0];
      st.tiles = shuffle(st.target.concat(extra, cons ? [cons] : [])).map(function (t, k) {
        return { text: t, id: k, used: false };
      });
      ui.pic.textContent = w[1];
      ui.pic.setAttribute("aria-label", "Picture of the word to build");
      ui.shown.innerHTML = "";
      ui.next.hidden = true;
      note.hide();
      drawStars(ui.stars, st.marks, st.words.length);
      render();
      ui.status.textContent = w[2] ?
        "Press Hear it to hear the word, then build it, one sound in each box." :
        "Build the word, one sound in each box. Press Hear it to hear it.";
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
      var item = current(), w = item.x;
      if (ok) {
        st.done = true;
        st.marks.push(st.wrong === 0 ? 1 : 0);
        drawStars(ui.stars, st.marks, st.words.length);
        render();
        ui.shown.appendChild(drawWord(w[0], item.lv, true));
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
        ui.shown.appendChild(drawWord(w[0], item.lv, true));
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
      note.hide();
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
    ui.hear.addEventListener("click", function () {
      if (!st.words[st.i]) return;
      note.hide();
      say(plain(current().x[0]), note.show);
    });
    ui.next.addEventListener("click", next);
    ui.fresh.addEventListener("click", newRound);
    newRound();
  }

  // ---- Sound Hunt ---------------------------------------------------------
  // A sentence full of one sound. The child taps every word that has it, then
  // reads the whole sentence aloud.
  function parseHunt(text) {
    return text.split(" ").map(function (tok) {
      var m = tok.match(/^([^A-Za-z\[]*)(.*[A-Za-z\]])([^A-Za-z\]]*)$/);
      if (!m) return { pre: tok, parts: [], post: "", target: false };
      var parts = m[2].split(/(\[[^\]]*\])/).filter(Boolean).map(function (p) {
        return p.charAt(0) === "[" ? { t: p.slice(1, -1), hit: true } : { t: p, hit: false };
      });
      return { pre: m[1], parts: parts, post: m[3], target: parts.some(function (p) { return p.hit; }) };
    });
  }
  function huntPlain(text) { return text.replace(/[\[\]]/g, ""); }

  function soundHunt(root, optionsRoot) {
    var ui = {
      stars: root.querySelector(".rd-stars"),
      chip: root.querySelector(".rd-chip"),
      card: root.querySelector(".rd-card"),
      status: root.querySelector(".rd-status"),
      hear: root.querySelector(".rd-hear"),
      next: root.querySelector(".rd-next"),
      fresh: root.querySelector(".rd-new")
    };
    var note = soundNote(root);
    var settings = buildSettings(optionsRoot, newRound);
    var st = null;

    function newRound() {
      var items = spread(settings.levels(), function (lv) { return lv.hunt; }, 5, function (s) { return s; });
      st = { items: items, i: 0, marks: [] };
      show();
    }

    function show() {
      var item = st.items[st.i], toks = parseHunt(item.x);
      st.toks = toks;
      st.left = toks.filter(function (t) { return t.target; }).length;
      st.misses = 0;
      ui.card.innerHTML = "";
      ui.next.hidden = true;
      ui.hear.hidden = false;
      note.hide();
      drawStars(ui.stars, st.marks, st.items.length);
      ui.chip.textContent = item.lv.label;
      var p = el("p", "rd-sentence rd-hunt");
      toks.forEach(function (t, k) {
        if (k > 0) p.appendChild(document.createTextNode(" "));
        if (t.pre) p.appendChild(document.createTextNode(t.pre));
        if (t.parts.length) {
          var b = el("button", "rd-hw", t.parts.map(function (x) { return x.t; }).join(""));
          b.type = "button";
          b.dataset.k = k;
          p.appendChild(b);
        }
        if (t.post) p.appendChild(document.createTextNode(t.post));
      });
      ui.card.appendChild(p);
      ui.status.textContent = "Tap each word with " + item.lv.name + ". There " +
        (st.left === 1 ? "is 1." : "are " + st.left + ".");
    }

    function tap(b) {
      if (b.classList.contains("is-found") || !st.left) return;
      var t = st.toks[+b.dataset.k];
      if (!t.target) {
        st.misses++;
        b.classList.add("is-miss");
        shake(b);
        window.setTimeout(function () { b.classList.remove("is-miss"); }, 700);
        ui.status.textContent = "That word does not have it. Say it slowly and listen.";
        return;
      }
      b.textContent = "";
      t.parts.forEach(function (x) {
        b.appendChild(x.hit ? el("span", "rd-hit", x.t) : document.createTextNode(x.t));
      });
      b.classList.add("is-found");
      st.left--;
      if (st.left) {
        ui.status.textContent = "Yes! " + st.left + " more.";
        return;
      }
      st.marks.push(st.misses === 0 ? 1 : 0);
      drawStars(ui.stars, st.marks, st.items.length);
      ui.status.textContent = (st.misses === 0 ? "You found them all! A star. " : "You found them all! ") +
        "Now read the whole sentence out loud, then press Hear it to check.";
      ui.next.hidden = false;
      ui.next.textContent = st.i === st.items.length - 1 ? "See the stars" : "Next";
    }

    function next() {
      if (st.i < st.items.length - 1) { st.i++; show(); return; }
      var got = drawStars(ui.stars, st.marks, st.items.length);
      ui.card.innerHTML = "";
      ui.chip.textContent = "🏁";
      ui.next.hidden = true;
      ui.hear.hidden = true;
      note.hide();
      ui.card.appendChild(el("p", "rd-done", got + " stars out of " + st.items.length + "!"));
      ui.status.textContent = got === st.items.length ? "Every one with no wrong taps!" : "Press New round to play again.";
    }

    ui.card.addEventListener("click", function (e) {
      var b = e.target.closest("button.rd-hw");
      if (b) tap(b);
    });
    ui.hear.addEventListener("click", function () {
      if (!st.items[st.i]) return;
      note.hide();
      say(huntPlain(st.items[st.i].x), note.show);
    });
    ui.next.addEventListener("click", next);
    ui.fresh.addEventListener("click", newRound);
    document.addEventListener("keydown", function (e) {
      if (!st || e.target.closest("input, select, textarea, button")) return;
      if (e.key === "Enter" && !ui.next.hidden) { e.preventDefault(); next(); }
    });
    newRound();
  }

  // Shared with the Hamilton game, in hamilton.js, and Silly Sentences, in
  // silly-sentences.js.
  window.READING_GAMES = { shuffle: shuffle, el: el, stored: stored, store: store, say: say, soundNote: soundNote,
    drawStars: drawStars, shake: shake, buildSettings: buildSettings, levelIndex: levelIndex, HEART: HEART, SAY_KEY: SAY_KEY };

  var r = document.getElementById("ri-game");
  if (r) readIt(r, document.getElementById("ri-options"));
  var b = document.getElementById("bi-game");
  if (b) buildIt(b, document.getElementById("bi-options"));
  var h = document.getElementById("sh-game");
  if (h) soundHunt(h, document.getElementById("sh-options"));
})();

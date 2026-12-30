// Movie Night: read words and sentences about seven movies. The cards are in
// movie-questions.js; speech, stars and helpers come from reading-games.js.
//
// A round draws from one movie or from all of them. Cards already seen, on
// this visit or an earlier one, come back only once the rest have been used.
(function () {
  "use strict";
  var M = window.MOVIES, G = window.READING_GAMES;
  var root = document.getElementById("mv-game"), opts = document.getElementById("mv-options");
  if (!M || !G || !root) return;
  var el = G.el, shuffle = G.shuffle;
  var ROUND = 8, MAX_YES_NO = 3, MAX_WORDS = 3;
  var LEVEL_KEY = "reading-movies-level", MOVIE_KEY = "reading-movies-movie", SEEN_KEY = "reading-movies-seen";
  var BLANK = "___";
  function q(sel) { return root.querySelector(sel); }
  var ui = {
    stars: q(".rd-stars"), tag: q(".mv-tag"), card: q(".rd-card"), choices: q(".rd-choices"), why: q(".hm-why"),
    status: q(".rd-status"), hear: q(".rd-hear"), next: q(".rd-next"), fresh: q(".rd-new")
  };
  var note = G.soundNote(root);
  var level = Math.min(M.levels.length, Math.max(1, parseInt(G.stored(LEVEL_KEY, "1"), 10) || 1));
  var movie = G.stored(MOVIE_KEY, "all");
  if (!M.movies.some(function (m) { return m.id === movie; })) movie = "all";
  var sayBox = opts.querySelector(".rd-say");
  // When each card last came up, as a count, kept in the browser.
  var seen;
  try { seen = JSON.parse(G.stored(SEEN_KEY, "{}")) || {}; } catch (e) { seen = {}; }
  seen[""] = seen[""] || 0;
  var st = null, timer = 0, synth = window.speechSynthesis;
  function sayOn() { return !sayBox || sayBox.checked; }

  var HEART = {}, NAMES = {};
  Object.keys(G.HEART).concat(M.heart).forEach(function (w) { HEART[w] = true; });
  M.names.forEach(function (w) { NAMES[w] = true; });

  // ---- drawing ------------------------------------------------------------
  // A sentence with names in bold and, below level 3, heart words marked. A
  // blank is a gap until fill is given, and then the answer in orange.
  function drawText(text, fill) {
    var p = el("p", "rd-sentence hm-question" + (text.length > 60 ? " is-long" : ""));
    text.split(" ").forEach(function (tok, i) {
      if (i) p.appendChild(document.createTextNode(" "));
      if (tok.indexOf(BLANK) >= 0) {
        var ends = tok.split(BLANK);
        p.appendChild(document.createTextNode(ends[0]));
        p.appendChild(fill ? el("span", "mv-filled", fill) : blankSpan());
        p.appendChild(document.createTextNode(ends[1]));
        return;
      }
      var m = tok.match(/^([^A-Za-z0-9]*)([A-Za-z0-9'-]*[A-Za-z0-9])(.*)$/);
      if (!m) { p.appendChild(document.createTextNode(tok)); return; }
      var s = el("span", "rd-sw", m[2]);
      if (NAMES[m[2].replace(/'s$/, "")]) s.classList.add("is-name");
      else if (level < 3 && HEART[m[2].toLowerCase()]) s.classList.add("is-heart");
      if (m[1]) p.appendChild(document.createTextNode(m[1]));
      p.appendChild(s);
      if (m[3]) p.appendChild(document.createTextNode(m[3]));
    });
    return p;
  }
  function blankSpan() {
    var s = el("span", "mv-blank");
    s.setAttribute("role", "img");
    s.setAttribute("aria-label", "blank");
    return s;
  }
  function drawCard(x, done) {
    if (x.r) return el("p", "mv-word", x.r);
    return drawText(x.q, done && x.c ? x.c[0] : "");
  }
  function button(cls, text, right) {
    var b = el("button", cls, text);
    b.type = "button";
    b.dataset.right = right ? "yes" : "no";
    return b;
  }

  // ---- speech -------------------------------------------------------------
  function sayable(text) {
    return text.split(" ").map(function (tok) {
      return tok.replace(/[A-Za-z0-9][A-Za-z0-9-]*/, function (w) { return M.sayAs[w] || w; });
    }).join(" ");
  }
  function spoken() {
    var x = st.items[st.i].x, done = st.answered;
    var text = x.r || x.q.replace(BLANK, done && x.c ? x.c[0] : "blank");
    return sayable(done ? text + (/[.?!"]$/.test(text) ? " " : ". ") + x.w : text);
  }

  // ---- the round ----------------------------------------------------------
  function keyOf(x) { return x.r || x.q; }
  // Sulley's first name is James, and about one of his cards in three calls
  // him that all the way through.
  function sometimesJames(x) {
    if (Math.random() >= 1 / 3) return x;
    return JSON.parse(JSON.stringify(x).replace(/Sulley/g, "James"));
  }
  function kindOf(x) { return x.r ? "word" : x.c ? "pick" : "yesno"; }

  // Go round the movies one card at a time, so a mixed round has a bit of
  // each, and keep the kinds in balance: a yes-or-no can be guessed.
  function newRound() {
    var piles = shuffle(M.movies.filter(function (m) { return movie === "all" || m.id === movie; })).map(function (m) {
      var cards = shuffle(m.levels[level - 1]).map(function (x) { return { m: m, x: x }; });
      return cards.sort(function (a, b) { return (seen[keyOf(a.x)] || 0) - (seen[keyOf(b.x)] || 0); });
    });
    var room = { word: MAX_WORDS, yesno: MAX_YES_NO, pick: ROUND }, items = [], used = {}, moved = true;
    while (items.length < ROUND && moved) {
      moved = false;
      piles.forEach(function (pile) {
        if (items.length === ROUND) return;
        for (var i = 0; i < pile.length; i++) {
          var it = pile[i], key = keyOf(it.x), kind = kindOf(it.x);
          if (used[key] || room[kind] === 0) continue;
          used[key] = true;
          seen[key] = ++seen[""];
          room[kind]--;
          items.push({ m: it.m, x: sometimesJames(it.x) });
          pile.splice(i, 1);
          moved = true;
          return;
        }
      });
    }
    G.store(SEEN_KEY, JSON.stringify(seen));
    st = { items: shuffle(items), i: 0, marks: [], wrong: 0, answered: false };
    show();
  }

  function setStatus(t) { ui.status.textContent = t; }

  // After a right answer the next card comes up on its own: once the card has
  // been said, or after time to read the yellow box.
  function goOn() {
    window.clearTimeout(timer);
    var x = st.items[st.i].x, t0 = Date.now(), least = 1500 + (sayOn() ? 0 : 35 * x.w.length);
    (function wait() {
      timer = window.setTimeout(function () {
        var gone = Date.now() - t0, talking = synth && (synth.speaking || synth.pending);
        if (gone < least || (talking && gone < 15000)) { wait(); return; }
        timer = window.setTimeout(next, talking ? 0 : 700);
      }, 200);
    })();
  }

  function show() {
    window.clearTimeout(timer);
    var item = st.items[st.i], x = item.x;
    st.wrong = 0;
    st.answered = false;
    ui.tag.textContent = item.m.icon + " " + item.m.name;
    ui.tag.hidden = false;
    ui.card.innerHTML = "";
    ui.choices.innerHTML = "";
    ui.why.hidden = true;
    ui.next.hidden = true;
    ui.hear.hidden = true;
    note.hide();
    G.drawStars(ui.stars, st.marks, st.items.length);
    ui.card.appendChild(drawCard(x, false));

    if (x.r) {
      shuffle(x.p.map(function (p, i) { return { p: p, right: i === 0 }; })).forEach(function (o, i) {
        var b = button("rd-pic", o.p, o.right);
        b.setAttribute("aria-label", "Picture " + (i + 1) + ": " + o.p);
        ui.choices.appendChild(b);
      });
      ui.choices.className = "rd-choices is-pictures";
      setStatus("Read the word. Which picture is it?");
    } else if (x.c) {
      shuffle(x.c.map(function (c, i) { return { c: c, right: i === 0 }; })).forEach(function (o) {
        ui.choices.appendChild(button("hm-word", o.c, o.right));
      });
      ui.choices.className = "rd-choices is-words";
      setStatus(x.q.indexOf(BLANK) >= 0 ? "Read it. Which one goes in the gap?" : "Read it. Pick an answer.");
    } else {
      ui.choices.appendChild(button("rd-yn", "👍 Yes", x.a));
      ui.choices.appendChild(button("rd-yn", "👎 No", !x.a));
      ui.choices.className = "rd-choices is-yesno";
      setStatus("Read it. Yes or no?");
    }
  }

  function answer(b) {
    if (!st || st.answered || b.disabled) return;
    var x = st.items[st.i].x;
    ui.hear.hidden = false;
    if (b.dataset.right !== "yes") {
      st.wrong++;
      b.disabled = true;
      b.classList.add("is-wrong");
      G.shake(ui.card);
      setStatus(x.r ? "Not that one. Sound it out again, or press Hear it." :
        "Not quite. Read it again, or press Hear it.");
      return;
    }
    st.answered = true;
    st.marks.push(st.wrong === 0 ? 1 : 0);
    G.drawStars(ui.stars, st.marks, st.items.length);
    b.classList.add("is-right");
    // On a phone, a stack of wrong answers would push Next off the screen.
    if (x.c) ui.choices.querySelectorAll("button").forEach(function (o) { o.hidden = o !== b; });
    ui.card.innerHTML = "";
    if (x.e) ui.card.appendChild(el("div", "mv-emoji", x.e));
    ui.card.appendChild(drawCard(x, true));
    ui.why.innerHTML = "";
    ui.why.appendChild(drawText(x.w));
    ui.why.hidden = false;
    setStatus(st.wrong ? "You got it! Read the yellow box." : "A star! Read the yellow box.");
    if (sayOn()) G.say(spoken());
    ui.next.hidden = false;
    ui.next.textContent = st.i === st.items.length - 1 ? "See the stars" : "Next";
    ui.next.focus({ preventScroll: true });
    goOn();
  }

  function next() {
    window.clearTimeout(timer);
    if (st.i < st.items.length - 1) { st.i++; show(); return; }
    var got = G.drawStars(ui.stars, st.marks, st.items.length);
    ui.tag.hidden = true;
    ui.card.innerHTML = "";
    ui.choices.innerHTML = "";
    ui.why.hidden = true;
    ui.hear.hidden = true;
    ui.next.hidden = true;
    note.hide();
    ui.card.appendChild(el("div", "mv-emoji", "🍿"));
    ui.card.appendChild(el("p", "rd-done", got + " stars out of " + st.items.length + "!"));
    var missed = st.items.filter(function (it, k) { return st.marks[k] === 0; });
    if (missed.length) {
      ui.card.appendChild(el("p", "rd-missed-title", "Read these again together:"));
      missed.forEach(function (it) { ui.card.appendChild(drawCard(it.x, true)); });
    }
    setStatus(got === st.items.length ? "Every one on the first try!" : "Press New round to play again.");
  }

  // ---- settings -----------------------------------------------------------
  function row(label, items, current, pick) {
    var r = el("div", "rd-row");
    r.setAttribute("role", "group");
    r.setAttribute("aria-label", label);
    r.appendChild(el("span", "rd-label", label));
    items.forEach(function (it) {
      var b = el("button", "", it[1]);
      b.type = "button";
      if (it[2]) b.setAttribute("aria-label", it[2]);
      b.setAttribute("aria-pressed", it[0] === current ? "true" : "false");
      b.addEventListener("click", function () {
        r.querySelectorAll("button").forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
        pick(it[0]);
        describe();
        newRound();
      });
      r.appendChild(b);
    });
    return r;
  }
  function describe() {
    var lv = M.levels[level - 1];
    opts.querySelector(".rd-level-note").textContent = "Level " + level + " of " + M.levels.length + ": " + lv.name +
      ", such as \"" + lv.eg + "\"";
  }
  var box = opts.querySelector(".rd-levels");
  box.appendChild(row("Level", M.levels.map(function (lv, i) { return [i + 1, String(i + 1), "Level " + (i + 1) + ": " + lv.name]; }), level,
    function (v) { level = v; G.store(LEVEL_KEY, String(v)); }));
  box.appendChild(row("Movie", [["all", "🍿 All of them"]].concat(M.movies.map(function (m) {
    return [m.id, m.icon + " " + m.name];
  })), movie, function (v) { movie = v; G.store(MOVIE_KEY, v); }));
  if (sayBox) {
    sayBox.checked = G.stored(G.SAY_KEY, "on") === "on";
    sayBox.addEventListener("change", function () { G.store(G.SAY_KEY, sayBox.checked ? "on" : "off"); });
  }
  describe();

  ui.choices.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (b) answer(b);
  });
  ui.hear.addEventListener("click", function () { note.hide(); G.say(spoken(), note.show); if (st.answered && !ui.next.hidden) goOn(); });
  ui.next.addEventListener("click", next);
  ui.fresh.addEventListener("click", newRound);
  document.addEventListener("keydown", function (e) {
    if (!st || e.altKey || e.ctrlKey || e.metaKey || e.target.closest("input, select, textarea")) return;
    var bs = ui.choices.querySelectorAll("button"), k = e.key.toLowerCase();
    if (k === "enter" && !ui.next.hidden) { e.preventDefault(); next(); return; }
    if (!bs.length) return;
    var yesNo = kindOf(st.items[st.i].x) === "yesno";
    if (yesNo && k === "y") answer(bs[0]);
    else if (yesNo && k === "n") answer(bs[1]);
    else if (!yesNo && /^[1-3]$/.test(k) && bs[+k - 1]) answer(bs[+k - 1]);
  });
  newRound();
})();

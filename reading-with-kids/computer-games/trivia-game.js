// Star Wars Trivia: the computer asks a question aloud, and the child taps an
// answer, each one a picture with a word or two to read. The questions are in
// trivia-questions.js; speech, stars and helpers come from reading-games.js.
//
// A phone allows speech only after a tap, so the game waits behind a Start
// button and asks each question on its own from there.
(function () {
  "use strict";
  var T = window.TRIVIA, G = window.READING_GAMES;
  var root = document.getElementById("tv-game"), opts = document.getElementById("tv-options");
  if (!T || !G || !root) return;
  var el = G.el, shuffle = G.shuffle;
  var ROUND = 8, MAX_ANY = 2;
  var LEVEL_KEY = "reading-trivia-level", MOVIE_KEY = "reading-trivia-movie", SEEN_KEY = "reading-trivia-seen",
      ASK_KEY = "reading-trivia-ask";
  var CHEERS = ["Yes!", "You got it!", "That's right!", "Great job!", "Woo hoo!"];
  function q(sel) { return root.querySelector(sel); }
  var ui = {
    stars: q(".rd-stars"), tag: q(".mv-tag"), card: q(".rd-card"), choices: q(".rd-choices"), why: q(".hm-why"),
    status: q(".rd-status"), hear: q(".rd-hear"), next: q(".rd-next"), fresh: q(".rd-new")
  };
  var note = G.soundNote(root);
  var level = Math.min(T.levels.length, Math.max(1, parseInt(G.stored(LEVEL_KEY, "1"), 10) || 1));
  var movie = G.stored(MOVIE_KEY, "all");
  if (!T.movies.some(function (m) { return m.id === movie; })) movie = "all";
  var askBox = opts.querySelector(".rd-say");
  var seen;
  try { seen = JSON.parse(G.stored(SEEN_KEY, "{}")) || {}; } catch (e) { seen = {}; }
  seen[""] = seen[""] || 0;
  var st = null, timer = 0, synth = window.speechSynthesis;
  function aloud() { return askBox.checked; }

  // ---- speech -------------------------------------------------------------
  function say(text, onFail) {
    G.say(text.split(" ").map(function (tok) {
      return tok.replace(/[A-Za-z0-9][A-Za-z0-9-]*/, function (w) { return T.sayAs[w] || w; });
    }).join(" "), onFail);
  }
  function hush() { if (synth && (synth.speaking || synth.pending)) synth.cancel(); }

  // ---- the round ----------------------------------------------------------
  // An answer is a name with its picture in T.people, or a picture, a space
  // and the words.
  function choice(text, i, any) {
    var pic = T.people[text], cut = text.indexOf(" ");
    return { pic: pic || text.slice(0, cut), words: pic ? text : text.slice(cut + 1), right: !!any || i === 0 };
  }

  // Go round the movies one question at a time. Questions already seen come
  // back only once the rest of that movie's have been used.
  function newRound() {
    var piles = shuffle(T.movies.filter(function (m) { return movie === "all" || m.id === movie; })).map(function (m) {
      return shuffle(m.levels[level - 1]).map(function (x) { return { m: m, x: x }; })
        .sort(function (a, b) { return (seen[a.x.q] || 0) - (seen[b.x.q] || 0); });
    });
    var items = [], anys = 0, moved = true;
    while (items.length < ROUND && moved) {
      moved = false;
      piles.forEach(function (pile) {
        if (items.length === ROUND) return;
        for (var i = 0; i < pile.length; i++) {
          if (pile[i].x.any && anys === MAX_ANY) continue;
          if (pile[i].x.any) anys++;
          seen[pile[i].x.q] = ++seen[""];
          items.push(pile.splice(i, 1)[0]);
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
  function clear() {
    window.clearTimeout(timer);
    ui.card.innerHTML = "";
    ui.choices.innerHTML = "";
    ui.why.hidden = ui.next.hidden = ui.hear.hidden = true;
    note.hide();
  }
  function drawText(text) {
    return el("p", "rd-sentence hm-question" + (text.length > 60 ? " is-long" : ""), text);
  }

  function welcome() {
    clear();
    hush();
    st = null;
    ui.stars.innerHTML = "";
    ui.tag.hidden = true;
    ui.fresh.hidden = true;
    ui.card.appendChild(el("p", "rd-done", "Ready for some questions?"));
    var b = el("button", "tv-start", "▶️ Start");
    b.type = "button";
    b.addEventListener("click", newRound);
    ui.choices.appendChild(b);
    setStatus("Turn the sound on. The questions are read aloud.");
  }

  function show() {
    clear();
    hush();
    var item = st.items[st.i], x = item.x;
    st.wrong = 0;
    st.answered = false;
    ui.fresh.hidden = false;
    ui.tag.textContent = item.m.icon + " " + item.m.name;
    ui.tag.hidden = false;
    G.drawStars(ui.stars, st.marks, st.items.length);
    ui.card.appendChild(drawText(x.q));
    shuffle(x.c.map(function (c, i) { return choice(c, i, x.any); })).forEach(function (o) {
      var r = el("div", "tv-choice"), b = el("button", "tv-answer"), h = el("button", "tv-say", "🔊");
      b.type = h.type = "button";
      b.dataset.right = o.right ? "yes" : "no";
      b.dataset.words = o.words;
      var pic = el("span", "tv-pic", o.pic);
      pic.setAttribute("aria-hidden", "true");
      b.appendChild(pic);
      b.appendChild(el("span", "tv-words", o.words));
      h.setAttribute("aria-label", "Hear " + o.words);
      h.addEventListener("click", function () { note.hide(); say(o.words, note.show); });
      b.addEventListener("click", function () { answer(b); });
      r.appendChild(b);
      r.appendChild(h);
      ui.choices.appendChild(r);
    });
    ui.choices.className = "rd-choices tv-choices";
    ui.hear.hidden = false;
    setStatus(x.any ? "What do you think? Any answer is fine." : "Tap your answer. 🔊 says a word.");
    if (aloud()) say(x.q);
  }

  function answer(b) {
    if (!st || st.answered || b.disabled) return;
    var x = st.items[st.i].x, words = b.dataset.words;
    if (b.dataset.right !== "yes") {
      st.wrong++;
      b.disabled = true;
      b.classList.add("is-wrong");
      G.shake(ui.card);
      setStatus("Good try! Pick another one.");
      if (aloud()) say(words + "? Not that one. Try again!");
      return;
    }
    st.answered = true;
    st.marks.push(st.wrong === 0 ? 1 : 0);
    G.drawStars(ui.stars, st.marks, st.items.length);
    b.classList.add("is-right");
    // On a phone, the other answers would push Next off the screen.
    ui.choices.querySelectorAll(".tv-choice").forEach(function (r) { r.hidden = !r.contains(b); });
    ui.why.innerHTML = "";
    ui.why.appendChild(drawText(x.w));
    ui.why.hidden = false;
    var cheer = x.any ? "Good thinking!" : CHEERS[Math.floor(Math.random() * CHEERS.length)];
    setStatus((st.wrong ? "👏 " : "🎉 ") + cheer);
    if (aloud()) say(words + "! " + cheer + " " + x.w);
    ui.next.hidden = false;
    ui.next.textContent = st.i === st.items.length - 1 ? "See the stars" : "Next";
    ui.next.focus({ preventScroll: true });
    // A thinking question waits, so there is time to talk about it.
    if (!x.any) goOn();
  }

  // The next question comes up on its own once the line has been said, or
  // after time to read it.
  function goOn() {
    window.clearTimeout(timer);
    var t0 = Date.now(), least = 2000 + (aloud() ? 0 : 50 * st.items[st.i].x.w.length);
    (function wait() {
      timer = window.setTimeout(function () {
        var gone = Date.now() - t0, talking = synth && (synth.speaking || synth.pending);
        if (gone < least || (talking && gone < 20000)) { wait(); return; }
        timer = window.setTimeout(next, 900);
      }, 200);
    })();
  }

  function next() {
    window.clearTimeout(timer);
    if (st.i < st.items.length - 1) { st.i++; show(); return; }
    clear();
    hush();
    var got = G.drawStars(ui.stars, st.marks, st.items.length);
    var line = got + " stars out of " + st.items.length + "!";
    ui.tag.hidden = true;
    ui.card.appendChild(el("div", "mv-emoji", "🏆"));
    ui.card.appendChild(el("p", "rd-done", line));
    setStatus("Press New round to play again.");
    if (aloud()) say("You got " + line);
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
        welcome();
      });
      r.appendChild(b);
    });
    return r;
  }
  function describe() {
    var lv = T.levels[level - 1];
    opts.querySelector(".rd-level-note").textContent = "Level " + level + " of " + T.levels.length + ": " + lv.name +
      ", such as \"" + lv.eg + "\"";
  }
  var box = opts.querySelector(".rd-levels");
  box.appendChild(row("Level", T.levels.map(function (lv, i) { return [i + 1, String(i + 1), "Level " + (i + 1) + ": " + lv.name]; }), level,
    function (v) { level = v; G.store(LEVEL_KEY, String(v)); }));
  box.appendChild(row("Movie", [["all", "🎬 All three"]].concat(T.movies.map(function (m) {
    return [m.id, m.icon + " " + m.name];
  })), movie, function (v) { movie = v; G.store(MOVIE_KEY, v); }));
  askBox.checked = G.stored(ASK_KEY, "on") === "on";
  askBox.addEventListener("change", function () { G.store(ASK_KEY, askBox.checked ? "on" : "off"); if (!askBox.checked) hush(); });
  describe();

  ui.hear.addEventListener("click", function () {
    note.hide();
    var x = st.items[st.i].x;
    say(st.answered ? x.w : x.q, note.show);
    if (st.answered && !x.any) goOn();
  });
  ui.next.addEventListener("click", next);
  ui.fresh.addEventListener("click", newRound);
  document.addEventListener("keydown", function (e) {
    if (!st || e.altKey || e.ctrlKey || e.metaKey || e.target.closest("input, select, textarea")) return;
    if (e.key === "Enter" && !ui.next.hidden) { e.preventDefault(); next(); return; }
    var bs = ui.choices.querySelectorAll(".tv-answer");
    if (/^[1-3]$/.test(e.key) && bs[+e.key - 1]) answer(bs[+e.key - 1]);
  });
  welcome();
})();

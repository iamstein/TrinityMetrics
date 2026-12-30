// Read It: Hamilton. The child reads a question about the people in the
// musical, sees their pictures, and answers yes or no, picks one of a few
// answers, or says "I don't know". The questions are in
// hamilton-questions.js; speech, stars and helpers come from
// reading-games.js.
//
// "I don't know" is offered on every question that nobody could answer from
// what is shown, and on about half of the others, so seeing the button gives
// nothing away. Pressed on a question that has an answer, it brings up a clue
// and does not cost the star.
(function () {
  "use strict";
  var H = window.HAMILTON, G = window.READING_GAMES;
  var root = document.getElementById("hm-game"), opts = document.getElementById("hm-options");
  if (!H || !G || !root) return;
  var el = G.el, shuffle = G.shuffle;
  var ROUND = 8, LEVEL_KEY = "reading-hamilton-level", MODE_KEY = "reading-hamilton-mode",
      NAME_KEY = "reading-hamilton-name", ASKS_KEY = "reading-hamilton-asked";
  var asks;
  function q(sel) { return root.querySelector(sel); }
  var ui = {
    stars: q(".rd-stars"), card: q(".rd-card"), people: q(".hm-people"), question: q(".hm-text"),
    choices: q(".rd-choices"), idk: q(".hm-idk-row"), why: q(".hm-why"), status: q(".rd-status"),
    hear: q(".rd-hear"), next: q(".rd-next"), fresh: q(".rd-new")
  };
  var synth = window.speechSynthesis || null, timer = 0;
  var note = G.soundNote(root);
  var level = Math.min(H.levels.length, Math.max(1, parseInt(G.stored(LEVEL_KEY, "1"), 10) || 1));
  var mode = G.stored(MODE_KEY, "one") === "mix" ? "mix" : "one";
  // The Star Wars option: Hamilton is called Skywalker everywhere in the game.
  // A link ending in ?name=skywalker (or hamilton) starts it that way.
  var asked = (/[?&]name=(skywalker|hamilton)\b/i.exec(window.location.search) || [])[1];
  var hero = (asked || G.stored(NAME_KEY, "hamilton")).toLowerCase() === "skywalker" ? "skywalker" : "hamilton";
  if (asked) G.store(NAME_KEY, hero);
  function named(text) { return hero === "skywalker" ? text.replace(/Hamilton/g, "Skywalker") : text; }
  function nameOf(key) { return named(H.people[personOf(key)]); }
  // When each question last came up, as a count, kept in the browser.
  try { asks = JSON.parse(G.stored(ASKS_KEY, "{}")) || {}; } catch (e) { asks = {}; }
  asks[""] = asks[""] || 0;
  var sayBox = opts.querySelector(".rd-say");
  var st = null;

  // ---- drawing ------------------------------------------------------------
  function personOf(key) { return key.replace("*", ""); }
  function picture(key, withName) {
    var img = el("img");
    img.src = "hamilton/" + personOf(key) + (key.indexOf("*") > 0 ? "-painting" : "") + ".jpg";
    img.width = 390;
    img.height = 520;
    img.alt = withName ? nameOf(key) : key.indexOf("*") > 0 ? "A painting of a person" : "A person in the show";
    return img;
  }
  // A person as the photo and the painting together, or, for a question
  // about one of them, that one.
  function pictures(key, one, withName) {
    var box = el("span", "hm-pair" + (one ? " is-one" : ""));
    (one ? [key] : [personOf(key), personOf(key) + "*"]).forEach(function (k) { box.appendChild(picture(k, withName)); });
    return box;
  }
  // Names in bold, and on the first two levels heart words marked as in the
  // other reading games.
  function drawText(text, hearts) {
    var p = el("p", "rd-sentence hm-question" + (text.length > 60 ? " is-long" : ""));
    text = named(text);
    text.split(" ").forEach(function (tok, i) {
      if (i) p.appendChild(document.createTextNode(" "));
      var m = tok.match(/^([A-Za-z'-]+)(.*)$/), word = m ? m[1] : tok, tail = m ? m[2] : "";
      var s = el("span", "rd-sw", word);
      if (H.names.indexOf(word.replace(/'s$/, "")) >= 0) s.classList.add("is-name");
      else if (hearts && G.HEART[word.toLowerCase()]) s.classList.add("is-heart");
      p.appendChild(s);
      if (tail) p.appendChild(document.createTextNode(tail));
    });
    return p;
  }
  function button(cls, text, right) {
    var b = el("button", cls, text);
    b.type = "button";
    b.dataset.right = right ? "yes" : "no";
    return b;
  }

  // ---- the round ----------------------------------------------------------
  // Eight questions with a mix of kinds: two whose answer is I don't know,
  // three to choose from, and three yes-or-no.
  function idOf(x) { return x.q + (x.p || []).join() + (x.c || []).join(); }
  function kind(x) { return x.a === "?" ? "idk" : x.c ? "pick" : "yesno"; }
  function newRound() {
    var pool = [];
    H.levels.forEach(function (lv, i) {
      if (i + 1 === level || (mode === "mix" && i + 1 < level)) {
        lv.qs.forEach(function (x) { pool.push({ x: x, lv: i + 1 }); });
      }
    });
    // Questions asked before go to the back, the longest ago first, so none
    // comes round again until the rest of its kind have had a turn.
    pool = shuffle(pool).sort(function (x, y) { return (asks[idOf(x.x)] || 0) - (asks[idOf(y.x)] || 0); });
    var want = { idk: 2, pick: 3, yesno: 3 }, items = [], rest = [];
    pool.forEach(function (it) {
      var k = kind(it.x);
      if (want[k] > 0) { want[k]--; items.push(it); } else rest.push(it);
    });
    // Fill up if a level is short of a kind, without a third I don't know.
    rest.filter(function (it) { return kind(it.x) !== "idk"; })
      .slice(0, ROUND - items.length).forEach(function (it) { items.push(it); });
    items = shuffle(items);
    items.forEach(function (it) { asks[idOf(it.x)] = ++asks[""]; });
    G.store(ASKS_KEY, JSON.stringify(asks));
    items.forEach(function (it) { it.offer = it.x.a === "?" || (it.x.k !== 0 && Math.random() < 0.5); });
    st = { items: items, i: 0, marks: [], wrong: 0, answered: false };
    show();
  }

  // After a right answer the next question comes up on its own: once the
  // line that explains it has been said, or after time to read it.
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
    ui.card.querySelectorAll(".hm-end").forEach(function (n) { n.remove(); });
    ui.people.innerHTML = "";
    ui.question.innerHTML = "";
    ui.choices.innerHTML = "";
    ui.idk.innerHTML = "";
    ui.why.hidden = true;
    ui.next.hidden = true;
    ui.hear.hidden = true;
    note.hide();
    G.drawStars(ui.stars, st.marks, st.items.length);

    ui.people.hidden = !x.p;
    var who = x.o ? x.p || [] : (x.p || []).map(personOf).filter(function (k, i, a) { return a.indexOf(k) === i; });
    ui.people.className = "hm-people" + (who.length > 1 ? " is-many" : "");
    who.forEach(function (key) {
      var f = el("figure", "hm-person");
      f.appendChild(pictures(key, x.o, x.n !== 0));
      if (x.n !== 0) f.appendChild(el("figcaption", "", nameOf(key)));
      ui.people.appendChild(f);
    });
    ui.question.appendChild(drawText(x.q, item.lv <= 2));

    var unknown = x.a === "?";
    if (x.c) {
      var pics = x.c[0].charAt(0) === "@";
      shuffle(x.c.map(function (c, i) { return { c: c, right: !unknown && i === 0 }; })).forEach(function (o, i) {
        var b;
        if (pics) {
          var key = o.c.slice(1);
          b = button("hm-pick", undefined, o.right);
          b.dataset.name = nameOf(key);
          b.setAttribute("aria-label", "Picture " + (i + 1));
          b.appendChild(pictures(key, x.o, false));
          b.appendChild(el("span", "hm-pick-name"));
        } else {
          b = button("hm-word", named(o.c), o.right);
        }
        ui.choices.appendChild(b);
      });
      ui.choices.className = "rd-choices " + (pics ? "is-picks" : "is-words") + (x.c.length === 4 ? " is-four" : "");
      setStatus(pics ? "Read it. Tap a picture." : "Read it. Pick an answer.");
    } else {
      ui.choices.appendChild(button("rd-yn", "👍 Yes", x.a === true));
      ui.choices.appendChild(button("rd-yn", "👎 No", x.a === false));
      ui.choices.className = "rd-choices is-yesno";
      setStatus("Read it. Yes or no?");
    }
    if (item.offer) ui.idk.appendChild(button("hm-idk", "🤷 I don't know", unknown));
  }

  function setStatus(t) { ui.status.textContent = t; }
  function sayOn() { return !sayBox || sayBox.checked; }
  function spoken() {
    var x = st.items[st.i].x;
    return named(x.q + " " + (st.answered ? x.w : ""));
  }
  function showWhy(text) {
    ui.why.textContent = named(text);
    ui.why.hidden = false;
  }
  // The names under the picture buttons, once the question is answered.
  function namePicks() {
    ui.choices.querySelectorAll(".hm-pick").forEach(function (b) {
      b.querySelector(".hm-pick-name").textContent = b.dataset.name;
      b.setAttribute("aria-label", b.dataset.name);
    });
  }

  function answer(b) {
    if (!st || st.answered || b.disabled) return;
    var x = st.items[st.i].x, idk = b.classList.contains("hm-idk");
    if (b.dataset.right === "yes") {
      st.answered = true;
      st.marks.push(st.wrong === 0 ? 1 : 0);
      G.drawStars(ui.stars, st.marks, st.items.length);
      b.classList.add("is-right");
      namePicks();
      showWhy(x.w);
      setStatus(idk ? (st.wrong ? "That's it. Nobody can tell!" : "Yes! Nobody can tell. A star.") :
        st.wrong ? "You got it!" : "Yes! A star.");
      ui.hear.hidden = false;
      if (sayOn()) G.say(named(x.w));
      ui.next.hidden = false;
      ui.next.textContent = st.i === st.items.length - 1 ? "See the stars" : "Next";
      ui.next.focus({ preventScroll: true });
      goOn();
    } else if (idk) {
      // Saying so is fine: a clue to read, and the star is still there.
      b.disabled = true;
      showWhy("Clue: " + x.w);
      ui.hear.hidden = false;
      setStatus("It is good to say so! Read the clue, then try.");
    } else {
      st.wrong++;
      b.disabled = true;
      b.classList.add("is-wrong");
      G.shake(ui.card);
      ui.hear.hidden = false;
      setStatus(x.a === "?" ? "Hmm. How could we tell? Read it again." : "Not quite. Read it again, or press Hear it.");
    }
  }

  function next() {
    window.clearTimeout(timer);
    if (st.i < st.items.length - 1) { st.i++; show(); return; }
    var got = G.drawStars(ui.stars, st.marks, st.items.length);
    ui.people.hidden = true;
    ui.question.innerHTML = "";
    ui.choices.innerHTML = "";
    ui.idk.innerHTML = "";
    ui.why.hidden = true;
    ui.hear.hidden = true;
    ui.next.hidden = true;
    note.hide();
    var end = el("div", "hm-end");
    end.appendChild(el("p", "rd-done", got + " stars out of " + st.items.length + "!"));
    var missed = st.items.filter(function (it, k) { return st.marks[k] === 0; });
    if (missed.length) {
      end.appendChild(el("p", "rd-missed-title", "Read these again together:"));
      missed.forEach(function (it) { end.appendChild(drawText(it.x.q, it.lv <= 2)); });
    }
    ui.card.appendChild(end);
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
    var lv = H.levels[level - 1];
    opts.querySelector(".rd-level-note").textContent = "Level " + level + " of " + H.levels.length + ": " +
      lv.name.toLowerCase() + ", such as \"" + named(lv.eg) + "\"" +
      (mode === "mix" && level > 1 ? " Mixed with every easier level." : "");
  }
  var box = opts.querySelector(".rd-levels");
  box.appendChild(row("Level", H.levels.map(function (lv, i) { return [i + 1, lv.label, "Level " + lv.label + ": " + lv.name]; }),
    level, function (v) { level = v; G.store(LEVEL_KEY, String(v)); }));
  box.appendChild(row("Practise", [["one", "Just this level"], ["mix", "Mix with easier levels"]],
    mode, function (v) { mode = v; G.store(MODE_KEY, v); }));
  var title = document.querySelector("h1.title");
  function setTitle() { if (title) title.textContent = named("Hamilton"); }
  box.appendChild(row("Name", [["hamilton", "Hamilton"], ["skywalker", "⭐ Star Wars: Skywalker"]],
    hero, function (v) { hero = v; G.store(NAME_KEY, v); setTitle(); }));
  setTitle();
  if (sayBox) {
    sayBox.checked = G.stored(G.SAY_KEY, "on") === "on";
    sayBox.addEventListener("change", function () { G.store(G.SAY_KEY, sayBox.checked ? "on" : "off"); });
  }
  describe();

  root.addEventListener("click", function (e) {
    var b = e.target.closest(".rd-choices button, .hm-idk");
    if (b) answer(b);
  });
  ui.hear.addEventListener("click", function () { note.hide(); G.say(spoken(), note.show); if (st.answered && !ui.next.hidden) goOn(); });
  ui.next.addEventListener("click", next);
  ui.fresh.addEventListener("click", newRound);
  document.addEventListener("keydown", function (e) {
    if (!st || e.altKey || e.ctrlKey || e.metaKey || e.target.closest("input, select, textarea")) return;
    var bs = ui.choices.querySelectorAll("button"), k = e.key.toLowerCase(), yn = !st.items[st.i].x.c;
    if (k === "enter" && !ui.next.hidden) { e.preventDefault(); next(); }
    else if (!bs.length) return;
    else if (yn && k === "y") answer(bs[0]);
    else if (yn && k === "n") answer(bs[1]);
    else if (!yn && /^[1-4]$/.test(k) && bs[+k - 1]) answer(bs[+k - 1]);
    else if (k === "i" && ui.idk.firstChild) answer(ui.idk.firstChild);
  });
  newRound();
})();

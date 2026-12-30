// Silly Sentences: the child picks words to make a sentence and a picture acts
// it out, or reads a request and builds the picture that matches. Uses the
// levels in phonics-words.js and the shared parts of reading-games.js.
//
// Every word below names the level that teaches its hardest pattern, and a
// round uses only words up to the chosen level. No two pictures in a list
// should be easy to mix up, since the missions ask the child to tell them
// apart: that is why there is no mouse beside the rat.
(function () {
  "use strict";

  var G = window.READING_GAMES, P = window.PHONICS;
  var root = document.getElementById("ss-game"), opts = document.getElementById("ss-options");
  if (!G || !P || !root || !opts) return;
  var el = G.el, shuffle = G.shuffle;

  var ROUND = 5, CHOICES = 4, PICTURES = 3, CHECK_AFTER = 2;
  var MODE_KEY = "silly-sentences-mode";

  // word, picture, level
  var WHO = [["cat", "🐱", "a"], ["rat", "🐀", "a"], ["bat", "🦇", "a"], ["Batman", "🦸", "a"], ["pig", "🐷", "i"],
    ["kid", "🧒", "i"], ["dog", "🐶", "o"], ["fox", "🦊", "o"], ["bug", "🐛", "u"], ["Buzz", "🧑‍🚀", "u"],
    ["hen", "🐔", "e"], ["Rex", "🦖", "e"], ["fish", "🐟", "sh"], ["duck", "🦆", "ck"], ["chimp", "🐒", "ch"],
    ["chick", "🐥", "ch"], ["frog", "🐸", "bl"], ["crab", "🦀", "bl"], ["skunk", "🦨", "ng"], ["king", "🤴", "ng"],
    ["witch", "🧙‍♀️", "tch"], ["snake", "🐍", "ae"], ["bee", "🐝", "ee"], ["sheep", "🐑", "ee"], ["seal", "🦭", "ee"],
    ["snail", "🐌", "ai"], ["goat", "🐐", "oa"], ["bunny", "🐰", "y"], ["turkey", "🦃", "y"], ["cow", "🐄", "ou"],
    ["owl", "🦉", "ou"], ["clown", "🤡", "ou"], ["oyster", "🦪", "oi"], ["shark", "🦈", "ar"], ["horse", "🐴", "or"],
    ["bird", "🐦", "er"], ["worm", "🪱", "wor"], ["bear", "🐻", "air"], ["fairy", "🧚", "air"], ["deer", "🦌", "eer"],
    ["whale", "🐋", "wh"], ["dolphin", "🐬", "wh"], ["ghost", "👻", "old"]];
  var WHAT = [["hat", "🎩", "a"], ["van", "🚐", "a"], ["pan", "🍳", "a"], ["map", "🗺️", "a"], ["bag", "👜", "a"],
    ["bin", "🗑️", "i"], ["box", "📦", "o"], ["log", "🪵", "o"], ["bus", "🚌", "u"], ["mug", "☕", "u"],
    ["tub", "🛁", "u"], ["bed", "🛏️", "e"], ["egg", "🥚", "e"], ["ship", "🚢", "sh"], ["dish", "🍽️", "sh"],
    ["rock", "🪨", "ck"], ["sock", "🧦", "ck"], ["drum", "🥁", "bl"], ["sled", "🛷", "bl"], ["tent", "⛺", "bl"],
    ["ball", "⚽", "ng"], ["bridge", "🌉", "tch"], ["cake", "🎂", "ae"], ["plane", "✈️", "ae"], ["bike", "🚲", "ie"],
    ["globe", "🌍", "oe"], ["tree", "🌳", "ee"], ["peach", "🍑", "ee"], ["train", "🚆", "ai"], ["boat", "⛵", "oa"],
    ["toast", "🍞", "oa"], ["pie", "🥧", "igh"], ["boot", "👢", "oo"], ["moon", "🌙", "oo"], ["stew", "🍲", "ew"],
    ["book", "📖", "ook"], ["house", "🏠", "ou"], ["crown", "👑", "ou"], ["coin", "🪙", "oi"], ["saw", "🪚", "aw"],
    ["car", "🚗", "ar"], ["cart", "🛒", "ar"], ["corn", "🌽", "or"], ["burger", "🍔", "er"], ["chair", "🪑", "air"],
    ["wheel", "🛞", "wh"]];
  // The second entry is a picture beside the character, or "" where the
  // character moves instead.
  var DOES = [["sat", "", "a"], ["naps", "💤", "a"], ["hops", "", "o"], ["runs", "", "u"], ["spins", "", "bl"],
    ["sings", "🎶", "ng"], ["shakes", "", "ae"], ["floats", "", "oa"]];
  // on, in, by and under come in before their patterns are taught, marked
  // with a heart like the other words to know by heart.
  var WHERE = [["on", "", "a"], ["in", "", "a"], ["under", "", "ck"], ["by", "", "e"]];
  var HOW = [["mad", "😡", "a"], ["sad", "😢", "a"], ["big", "", "i"], ["hot", "🔥", "o"], ["wet", "💦", "e"],
    ["sick", "🤒", "ck"], ["small", "", "ng"], ["happy", "😀", "y"], ["cold", "❄️", "old"]];
  var LISTS = { how: HOW, who: WHO, does: DOES, where: WHERE, what: WHAT };
  var ORDER = ["how", "who", "does", "where", "what"];
  var ASK = { how: "What are they like?", who: "Who is it?", does: "What do they do?", where: "Where?",
              what: "What thing?" };
  var HEARTS = { put: 1, the: 1, by: 1, under: 1 };

  function q(sel) { return root.querySelector(sel); }
  var ui = { stars: q(".rd-stars"), request: q(".ss-request"), scene: q(".ss-scene"), line: q(".ss-line"),
             tray: q(".ss-tray"), rows: q(".ss-rows"), status: q(".rd-status"), hear: q(".rd-hear"),
             check: q(".ss-check"), next: q(".rd-next"), deal: q(".ss-deal"), fresh: q(".rd-new") };
  var note = G.soundNote(root);
  var mode = G.stored(MODE_KEY, "make") === "mission" ? "mission" : "make";
  var settings = G.buildSettings(opts, begin, "Words come from this level and every easier one.");
  var st = null, timer = 0, synth = window.speechSynthesis;

  function setStatus(t) { ui.status.textContent = t; }
  function isName(w) { return /^[A-Z]/.test(w); }
  function known(list) {
    var top = G.levelIndex(settings.level().id);
    return list.filter(function (w) { return G.levelIndex(w[2]) <= top; });
  }
  // n words up to the level, with one of the level's own words among them
  // when it has any.
  function dealWords(list, n) {
    var pool = shuffle(known(list)), id = settings.level().id;
    var own = pool.filter(function (w) { return w[2] === id; })[0];
    if (own) pool = [own].concat(pool.filter(function (w) { return w !== own; }));
    return shuffle(pool.slice(0, n));
  }

  // The words of a sentence, from its picks. "Batman" takes no "the".
  function phrase(p) {
    var out = isName(p.who[0]) ? [] : ["the"];
    if (p.how) out.push(p.how[0]);
    return out.concat(p.who[0]);
  }
  function cap(w) { return w.charAt(0).toUpperCase() + w.slice(1); }
  function sentence(p, start) {
    var words = start.concat(phrase(p), p.does ? [p.does[0]] : [], [p.where[0], "the", p.what[0]]);
    return cap(words[0]) + " " + words.slice(1).join(" ") + ".";
  }

  // The picture: the thing in the middle, and the character on, in, under or
  // beside it. Sizes are in rem.
  function drawScene(p) {
    ui.scene.innerHTML = "";
    var where = p.where ? p.where[0] : "by", thing = 4.4, floor = where === "under" ? 4.7 : 1;
    var how = p.how ? p.how[0] : "", size = how === "big" ? 4.5 : how === "small" ? 1.6 : 3;
    if (p.what) {
      var t = el("span", "ss-thing", p.what[1]);
      t.style.bottom = floor + "rem";
      ui.scene.appendChild(t);
    }
    if (p.who) {
      var w = el("span", "ss-who"), body = el("span", "ss-body" + (p.does ? " is-" + p.does[0] : ""), p.who[1]);
      w.style.fontSize = size + "rem";
      w.style.marginLeft = -size / 2 + "rem";
      w.style.bottom = (!p.what || where === "by" ? 1 : where === "on" ? floor + thing - 0.3 :
        where === "in" ? floor + thing * 0.55 : floor - size - 0.1) + "rem";
      if (p.what && where === "by") w.style.left = "calc(50% - " + (thing / 2 + size / 2 + 0.3) + "rem)";
      if (where === "in") w.style.zIndex = 0;
      w.appendChild(body);
      [p.how && p.how[1], p.does && p.does[1]].forEach(function (b, i) {
        if (b) w.appendChild(el("span", "ss-badge" + (i ? " is-left" : ""), b));
      });
      ui.scene.appendChild(w);
    }
    ui.scene.setAttribute("aria-label", p.who || p.what ? "A picture of your choices so far" : "An empty picture");
  }

  // ---- Make a sentence ----------------------------------------------------
  function startMake() {
    st = { mode: "make", picks: {}, active: "who", deals: {} };
    deal();
    showMake();
    setStatus(ASK.who + " Read the words and tap one.");
  }
  function deal() {
    ORDER.forEach(function (s) { st.deals[s] = dealWords(LISTS[s], CHOICES); });
  }
  function complete() {
    var p = st.picks;
    return !!(p.who && p.does && p.where && p.what);
  }
  function wordNode(word, shown) {
    var s = el("span", "rd-sw", shown || word), w = word.toLowerCase();
    if (HEARTS[w] || G.HEART[w]) s.classList.add("is-heart");
    else if (isName(word)) s.classList.add("is-name");
    return s;
  }
  function showMake() {
    var p = st.picks, first = true;
    ui.line.innerHTML = "";
    function add(node) { ui.line.appendChild(node); }
    function fixed(w) { add(wordNode(w, first ? cap(w) : w)); first = false; }
    if (!p.who || !isName(p.who[0])) fixed("the");
    ORDER.forEach(function (s) {
      if (s === "what") fixed("the");
      var b = el("button", "ss-slot is-" + s);
      b.type = "button";
      b.dataset.slot = s;
      if (p[s]) { b.appendChild(wordNode(p[s][0], first ? cap(p[s][0]) : "")); first = false; }
      else b.textContent = s === "how" ? "+" : " ";
      b.setAttribute("aria-label", ASK[s] + " " + (p[s] ? p[s][0] : "Empty"));
      b.setAttribute("aria-pressed", String(st.active === s));
      add(b);
    });
    add(document.createTextNode("."));

    ui.tray.innerHTML = "";
    if (st.active) {
      st.deals[st.active].forEach(function (w, i) {
        var b = el("button", "rd-tile ss-tile");
        b.type = "button";
        b.dataset.word = i;
        b.appendChild(wordNode(w[0]));
        ui.tray.appendChild(b);
      });
      if (st.active === "how" && p.how) {
        var none = el("button", "rd-tile ss-tile", "✕");
        none.type = "button";
        none.dataset.word = "none";
        none.setAttribute("aria-label", "Take the word out");
        ui.tray.appendChild(none);
      }
    }
    drawScene(p);
    ui.hear.hidden = !complete();
  }
  function pickWord(i) {
    var was = complete(), s = st.active;
    if (i === "none") delete st.picks.how; else st.picks[s] = st.deals[s][Number(i)];
    var empty = ORDER.filter(function (x) { return x !== "how" && !st.picks[x]; });
    st.active = empty[0] || null;
    showMake();
    note.hide();
    if (st.active) { setStatus(ASK[st.active] + " Read the words and tap one."); return; }
    setStatus("Read your sentence out loud! " + (was ? "" : "Then tap any box to change it, or + to add a word."));
    if (settings.sayOn()) G.say(sentence(st.picks, []));
  }

  // ---- Missions -----------------------------------------------------------
  function startMissions() {
    var whos = shuffle(known(WHO)), whats = shuffle(known(WHAT)), items = [], id = settings.level().id;
    // The level's own words go first, so a round always practises some.
    function ownFirst(list) {
      return list.filter(function (w) { return w[2] === id; })
        .concat(list.filter(function (w) { return w[2] !== id; }));
    }
    whos = shuffle(ownFirst(whos).slice(0, ROUND));
    whats = shuffle(ownFirst(whats).slice(0, ROUND));
    for (var i = 0; i < ROUND; i++) {
      var want = { who: whos[i % whos.length], where: shuffle(known(WHERE))[0], what: whats[i % whats.length] };
      if (i >= 2) want.how = shuffle(known(HOW))[0]; // the last three add a describing word
      var choices = {};
      ["how", "who", "where", "what"].forEach(function (s) {
        if (!want[s]) return;
        var others = shuffle(known(LISTS[s])).filter(function (w) { return w !== want[s]; });
        choices[s] = shuffle([want[s]].concat(others.slice(0, PICTURES - 1)));
      });
      items.push({ want: want, choices: choices });
    }
    st = { mode: "mission", items: items, i: 0, marks: [], over: false };
    showMission();
  }
  // A picture for a choice. Places are a ball and a box, and big and small
  // are two sizes of ball.
  function picture(slot, w) {
    if (w[1]) return el("span", "", w[1]);
    var s = el("span", "ss-icon is-" + w[0]);
    if (slot === "where") s.appendChild(el("span", "ss-icon-box"));
    s.appendChild(el("span", "ss-icon-ball"));
    return s;
  }
  function showMission() {
    var item = st.items[st.i];
    st.picks = {};
    st.misses = 0;
    st.solved = false;
    ui.request.innerHTML = "";
    var line = el("p", "rd-sentence");
    sentence(item.want, ["put"]).replace(".", "").split(" ").forEach(function (w) {
      line.appendChild(wordNode(w));
      line.appendChild(document.createTextNode(" "));
    });
    line.lastChild.textContent = ".";
    ui.request.appendChild(line);
    ui.rows.innerHTML = "";
    ["how", "who", "where", "what"].forEach(function (s) {
      if (!item.choices[s]) return;
      var row = el("div", "ss-row");
      row.dataset.row = s;
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", ASK[s]);
      item.choices[s].forEach(function (w, i) {
        var b = el("button", "ss-pic");
        b.type = "button";
        b.dataset.pick = s;
        b.dataset.i = i;
        b.setAttribute("aria-label", w[0]);
        b.setAttribute("aria-pressed", "false");
        b.appendChild(picture(s, w));
        row.appendChild(b);
      });
      ui.rows.appendChild(row);
    });
    ui.check.hidden = false;
    ui.check.disabled = true;
    ui.hear.hidden = true;
    ui.next.hidden = true;
    note.hide();
    G.drawStars(ui.stars, st.marks, ROUND);
    drawScene({});
    setStatus("Read the mission. Tap one picture in each row to do it.");
  }
  function pickPicture(b) {
    if (st.solved) return;
    var s = b.dataset.pick, item = st.items[st.i], row = b.parentNode;
    st.picks[s] = item.choices[s][Number(b.dataset.i)];
    row.classList.remove("is-wrong-row");
    row.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
    drawScene(st.picks);
    ui.check.disabled = Object.keys(st.picks).length < Object.keys(item.want).length;
  }
  function check() {
    var item = st.items[st.i];
    var wrong = Object.keys(item.want).filter(function (s) { return st.picks[s] !== item.want[s]; });
    if (wrong.length) {
      st.misses++;
      G.shake(ui.scene);
      if (st.misses >= CHECK_AFTER) {
        wrong.forEach(function (s) { ui.rows.querySelector('[data-row="' + s + '"]').classList.add("is-wrong-row"); });
        setStatus("Not yet. Look again at the orange " + (wrong.length > 1 ? "rows." : "row."));
      } else {
        setStatus("Not yet. Read the mission again, one word at a time.");
      }
      return;
    }
    st.solved = true;
    st.marks.push(st.misses ? 0 : 1);
    G.drawStars(ui.stars, st.marks, ROUND);
    drawScene({ how: st.picks.how, who: st.picks.who, where: st.picks.where, what: st.picks.what,
                does: DOES[2] }); // a happy hop
    ui.check.hidden = true;
    ui.hear.hidden = false;
    ui.next.hidden = false;
    ui.next.textContent = st.i === ROUND - 1 ? "See the stars" : "Next";
    setStatus(st.misses ? "You did it!" : "You did it! A star for you.");
    if (settings.sayOn()) G.say(sentence(item.want, ["put"]));
    goOn();
  }
  // The next mission comes up on its own, once the character has bounced a
  // few times and the sentence has been said. Next skips the wait.
  function goOn() {
    window.clearTimeout(timer);
    var t0 = Date.now();
    (function wait() {
      timer = window.setTimeout(function () {
        var gone = Date.now() - t0, talking = synth && (synth.speaking || synth.pending);
        if (gone < 3000 || (talking && gone < 15000)) { wait(); return; }
        next();
      }, 200);
    })();
  }
  function next() {
    window.clearTimeout(timer);
    if (st.i < ROUND - 1) { st.i++; showMission(); return; }
    st.over = true;
    var got = G.drawStars(ui.stars, st.marks, ROUND);
    ui.request.innerHTML = "";
    ui.request.appendChild(el("p", "rd-done", got + " stars out of " + ROUND + "!"));
    ui.rows.innerHTML = "";
    ui.scene.innerHTML = "";
    ui.next.hidden = true;
    ui.hear.hidden = true;
    note.hide();
    setStatus("Press New round to play again.");
  }

  // ---- both ways to play --------------------------------------------------
  function begin() {
    window.clearTimeout(timer);
    var make = mode === "make";
    ui.stars.hidden = make;
    ui.request.hidden = make;
    ui.rows.hidden = make;
    ui.line.hidden = !make;
    ui.tray.hidden = !make;
    ui.deal.hidden = !make;
    ui.check.hidden = make;
    ui.next.hidden = true;
    ui.hear.hidden = true;
    ui.fresh.textContent = make ? "Start over" : "New round";
    note.hide();
    opts.querySelectorAll("[data-play]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.play === mode));
    });
    if (make) startMake(); else startMissions();
  }

  root.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.word) pickWord(b.dataset.word);
    else if (b.dataset.slot) {
      st.active = b.dataset.slot;
      showMake();
      setStatus(ASK[st.active] + " Read the words and tap one.");
    } else if (b.dataset.pick) pickPicture(b);
    else if (b === ui.check) check();
    else if (b === ui.next) next();
    else if (b === ui.deal) {
      deal();
      if (!st.active) st.active = "who";
      showMake();
      setStatus("New words! " + ASK[st.active]);
    } else if (b === ui.hear) {
      note.hide();
      G.say(st.mode === "make" ? sentence(st.picks, []) : sentence(st.items[st.i].want, ["put"]), note.show);
    } else if (b === ui.fresh) begin();
  });
  opts.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-play]");
    if (!b) return;
    mode = b.dataset.play;
    G.store(MODE_KEY, mode);
    begin();
  });

  begin();
})();

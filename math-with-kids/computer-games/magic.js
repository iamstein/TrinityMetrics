/* The stage that Inka's magic tricks share. Each trick is a file of its own
   that calls Magic.run({ key, levels, first, play }). first is the level a new
   player gets, 1 if it is left out. play(m, level) starts a round, and m is the
   stage:
     m.say(words, mood)   what Inka says; mood is "hi", "think" or "wow"
     m.room(list)         keeps room for the tallest of these sentences, so that
                          the board and the buttons stay put from turn to turn
     m.board              an empty box for the trick; m.clear() empties it
     m.act([[label, fn, "main"], ...])   the big buttons
     m.think(fn)          Inka thinks for a moment, then fn runs
     m.later(ms, fn)      runs fn unless the round has been left
     m.finish(secret)     the buttons at the end of a round
     m.again()            starts a new round */
(function () {
  "use strict";

  var READ_KEY = "mind-reader-read";

  function el(tag, cls, inside) {
    var x = document.createElement(tag);
    if (cls) x.className = cls;
    if (inside !== undefined) x.innerHTML = inside;
    return x;
  }
  function picture(id) { return '<svg viewBox="0 0 100 100" aria-hidden="true"><use href="#mr-' + id + '" width="100" height="100"/></svg>'; }
  function button(label, fn, cls) {
    var b = el("button", cls || "");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", fn);
    return b;
  }
  function pick(n) { return Math.floor(Math.random() * n); }
  function shuffle(list) {
    var a = list.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = pick(i + 1); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function range(n, from) { var a = [], i; for (i = 0; i < n; i++) a.push(i + (from || 0)); return a; }
  function kept(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, value);
    } catch (err) { /* private window */ }
    return null;
  }

  function run(trick) {
    var root = document.getElementById("mg-game"), options = document.getElementById("mg-options");
    var round = 0, words = "", room = [], reading = kept(READ_KEY) === "on", key = "magic-" + trick.key;
    var level = Math.min(trick.levels.length, Math.max(1, +kept(key) || trick.first || 1));
    var art = el("div", "", window.MindReaderArt.defs());
    var panel = el("div", "mg-panel"), top = el("div", "mg-top"), inka = el("div", "mg-inka"), bubble = el("p", "mg-say");
    var board = el("div", "mg-board"), acts = el("div", "mg-actions"), bar = el("div", "mg-bar");
    bubble.setAttribute("role", "status");
    bubble.setAttribute("aria-live", "polite");

    function speak() {
      if (!window.speechSynthesis) return;
      window.speechSynthesis.cancel();
      if (!reading || !words) return;
      var u = new SpeechSynthesisUtterance(words);
      u.lang = "en-US";
      u.rate = 0.85;
      window.speechSynthesis.speak(u);
    }
    var m = {
      board: board,
      again: function () { start(); },
      room: function (list) { room = list; fit(); },
      clear: function () { board.innerHTML = ""; },
      say: function (text, mood) {
        words = text;
        bubble.textContent = text;
        inka.className = "mg-inka" + (mood === "think" ? " is-thinking" : "");
        inka.innerHTML = '<svg viewBox="0 -6 200 212" aria-hidden="true"><use href="#mr-inka-' + (mood || "hi") + '"/></svg>';
        speak();
      },
      act: function (list) {
        acts.innerHTML = "";
        list.forEach(function (a) { acts.appendChild(button(a[0], a[1], a[2] ? "mg-" + a[2] : "")); });
        return Array.prototype.slice.call(acts.children);
      },
      later: function (ms, fn) { var mine = round; setTimeout(function () { if (mine === round) fn(); }, ms); },
      think: function (fn) { m.say("Let me think...", "think"); m.act([]); m.later(1500, fn); },
      finish: function (secret, more) {
        m.act([["Play again", start, "main"]].concat(more || [], [["Show me the secret", function () {
          m.clear();
          m.act([["Play again", start, "main"]]);
          secret();
        }]]));
      }
    };
    function fit() {
      var tall = 0;
      top.style.minHeight = "";
      room.forEach(function (text) { bubble.textContent = text; tall = Math.max(tall, top.offsetHeight); });
      if (tall) top.style.minHeight = tall + "px";
      bubble.textContent = words;
    }
    function start() {
      round++;
      room = [];
      fit();
      m.clear();
      m.act([]);
      trick.play(m, level);
    }

    top.appendChild(inka);
    top.appendChild(bubble);
    [top, board, acts].forEach(function (x) { panel.appendChild(x); });
    var read = button("🔊 Read to me", function () {
      reading = !reading;
      kept(READ_KEY, reading ? "on" : "off");
      read.setAttribute("aria-pressed", String(reading));
      speak();
    }, "mg-read");
    read.setAttribute("aria-pressed", String(reading));
    if (window.speechSynthesis) bar.appendChild(read);
    bar.appendChild(button("Start over", start));
    [art, panel, bar].forEach(function (x) { root.appendChild(x); });

    var row = el("div", "mg-row");
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", "Level");
    row.appendChild(el("span", "mg-label", "Level"));
    trick.levels.forEach(function (name, i) {
      var b = button(name, function () {
        level = i + 1;
        kept(key, level);
        Array.prototype.forEach.call(row.querySelectorAll("button"), function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        start();
      });
      b.setAttribute("aria-pressed", String(i + 1 === level));
      row.appendChild(b);
    });
    options.appendChild(row);
    start();
    window.addEventListener("resize", fit);
  }

  window.Magic = { run: run, el: el, button: button, picture: picture, pick: pick, shuffle: shuffle, range: range };
})();

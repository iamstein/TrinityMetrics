/* Secret Number Cards. Every number is a sum of 1, 2, 4, 8 and 16 in just one
   way. A card holds the numbers that use its first number, so the first
   numbers of the "yes" cards add up to the secret number. */
(function () {
  "use strict";
  var M = window.Magic, COLORS = ["#f2545b", "#f79d3c", "#5cbf6a", "#4aa3e0", "#9a74d8"];

  function numbersOn(bit, most) { return M.range(most, 1).filter(function (n) { return n & (1 << bit); }); }
  function card(bit, most, small) {
    var c = M.el("div", "mg-card" + (small ? " is-small" : " mg-pop")), t = M.el("div", "mg-tiles");
    c.style.setProperty("--card", COLORS[bit]);
    numbersOn(bit, most).forEach(function (n, i) { t.appendChild(M.el("div", "mg-tile" + (small && !i ? " is-first" : ""), n)); });
    c.appendChild(t);
    return c;
  }

  M.run({
    key: "cards",
    levels: ["Up to 7", "Up to 15", "Up to 31"],
    play: function (m, level) {
      var bits = level + 2, most = (1 << bits) - 1, order = M.shuffle(M.range(bits)), at = 0, yes = [];

      m.say("Think of a number from 1 to " + most + ". Shh! Do not tell me!");
      var all = M.el("div", "mg-tiles");
      all.style.gridTemplateColumns = "repeat(" + (level === 1 ? 4 : level === 2 ? 5 : 8) + ", minmax(2rem, 3.4rem))";
      M.range(most, 1).forEach(function (n) { all.appendChild(M.el("div", "mg-tile", n)); });
      m.board.appendChild(all);
      m.act([["I have one", ask, "main"]]);

      function ask() {
        if (at === bits) return m.think(tell);
        m.clear();
        m.say("Is your number on this card?");
        m.board.appendChild(card(order[at], most));
        m.act([["Yes", function () { yes.push(order[at++]); ask(); }, "main"], ["No", function () { at++; ask(); }]]);
      }
      function tell() {
        var n = yes.reduce(function (s, b) { return s + (1 << b); }, 0);
        m.clear();
        if (!n) {
          m.say("Every number is on a card! Look one more time.");
          at = 0;
          return m.act([["Try again", ask, "main"]]);
        }
        m.say("Your number is " + n + "!", "wow");
        m.board.appendChild(M.el("div", "mg-big", n));
        m.finish(function () {
          var row = M.el("div", "mg-cards"), firsts = yes.slice().sort().map(function (b) { row.appendChild(card(b, most, true)); return 1 << b; });
          m.say(firsts.length > 1 ? "I add the first number on each of your cards." : "Your number was on one card. It is the first number!");
          m.board.appendChild(row);
          m.board.appendChild(M.el("p", "mg-sum", firsts.length > 1 ? firsts.join(" + ") + " = " + n : String(n)));
        });
      }
    }
  });
})();

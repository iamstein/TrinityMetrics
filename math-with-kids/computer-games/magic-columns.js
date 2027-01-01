/* Three Columns, the old 21 card trick. The friends are dealt into three
   columns, row by row. Inka hears which column the secret friend is in, picks up
   the columns with that one in the middle, and deals again. The friends still
   possible are then side by side in the deal, so they spread over the three
   columns, and each answer leaves about a third of them. She never hears more
   than the column. */
(function (root) {
  "use strict";

  /* order is the friends in the order they are dealt */
  function column(order, c) { return order.filter(function (x, i) { return i % 3 === c; }); }
  function gather(order, c) {
    var rest = [0, 1, 2].filter(function (k) { return k !== c; });
    return column(order, rest[0]).concat(column(order, c), column(order, rest[1]));
  }
  function narrow(possible, order, c) {
    var named = column(order, c);
    return possible.filter(function (x) { return named.indexOf(x) >= 0; });
  }

  root.MagicColumns = { column: column, gather: gather, narrow: narrow };
  if (!root.Magic) return;
  var M = root.Magic, ART = root.MindReaderArt;
  var still = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)");
  var PICK_UP = 700, EACH = 60, FLY = 350;

  M.run({
    key: "columns",
    levels: ["9 friends", "21 friends"],
    first: 2,
    play: function (m, level) {
      var size = [9, 21][level - 1], who = M.shuffle(ART.friends).slice(0, size);
      var order = M.range(size), possible = order, turns = [];
      var tiles = who.map(function (f) {
        var t = M.el("span", "mg-one" + (size < 10 ? " is-tall" : ""), M.picture(f.id));
        t.setAttribute("role", "img");
        t.setAttribute("aria-label", f.name);
        return t;
      });

      /* puts the friends in three columns; tap gets the number of the column */
      function deal(list, tap) {
        var g = M.el("div", "mg-columns"), cols;
        /* stop any friend still moving from the last deal */
        tiles.forEach(function (t) { if (t.getAnimations) t.getAnimations().forEach(function (x) { x.cancel(); }); });
        cols = [0, 1, 2].map(function (c) {
          var b = M.button("", function () { tap(c); }, "mg-column");
          b.setAttribute("aria-label", "Column " + (c + 1) + ": " + column(list, c).map(function (x) { return who[x].name; }).join(", "));
          column(list, c).forEach(function (x) { b.appendChild(tiles[x]); });
          b.appendChild(M.el("span", "mg-here", "Here!"));
          b.disabled = true;
          g.appendChild(b);
          return b;
        });
        m.clear();
        m.board.appendChild(g);
        return cols;
      }
      /* moves the friends to one pile and out again, and says how long it takes */
      function fly(list, from) {
        if (!tiles[0].animate || (still && still.matches)) return 300;
        var box = m.board.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
        list.forEach(function (f, i) {
          var at = tiles[f].getBoundingClientRect(), all = PICK_UP + EACH * i + FLY;
          var pile = "translate(" + (x - at.left - at.width / 2) + "px," + (y - at.top - at.height / 2 - i / 2) + "px)";
          tiles[f].animate([
            { transform: "translate(" + (from[f].left - at.left) + "px," + (from[f].top - at.top) + "px)", zIndex: 50 - i, easing: "ease-in-out" },
            { transform: pile, zIndex: 50 - i, offset: 0.7 * PICK_UP / all },
            { transform: pile, zIndex: 50 - i, offset: (PICK_UP + EACH * i) / all, easing: "ease-out" },
            { transform: "none", zIndex: 50 - i }
          ], { duration: all, fill: "backwards" });
        });
        return PICK_UP + EACH * list.length + FLY;
      }

      var cols, ASK = "Which column is your friend in? Tap it!", AGAIN = "Find your friend again. Which column is it in now?", MOVE = "Thank you! I will pick them up and put them down again.";
      function ask(words) {
        m.say(words);
        m.act([]);
        cols.forEach(function (b) { b.disabled = false; });
      }
      function hear(c) {
        cols.forEach(function (b) { b.disabled = true; });
        turns.push({ order: order, column: c, before: possible });
        possible = narrow(possible, order, c);
        if (possible.length === 1) return m.think(show);
        var from = tiles.map(function (t) { return t.getBoundingClientRect(); });
        order = gather(order, c);
        cols = deal(order, hear);
        m.say(MOVE);
        m.later(fly(order, from), function () { ask(AGAIN); });
      }
      function show() {
        tiles.forEach(function (t, x) { t.classList.add(x === possible[0] ? "is-it" : "is-out"); });
        m.say("Your friend is " + who[possible[0]].name + "!", "wow");
        m.finish(function () { secret(0); });
      }

      /* one picture for each answer: gold friends are still possible */
      function secret(k) {
        var t = turns[k], left = narrow(t.before, t.order, t.column), gold = k ? t.before : left, last = k === turns.length - 1;
        deal(t.order)[t.column].classList.add("is-named");
        tiles.forEach(function (e, x) { e.className = e.className.replace(/ is-(it|out|gold)/g, "") + (gold.indexOf(x) >= 0 ? " is-gold" : " is-out"); });
        m.say(!k ? "You told me this column. So it is one of these " + left.length + "!" :
          last ? "Now each one is in its own column. Yours tells me who!" :
          "I spread those " + gold.length + " over all the columns. Only " + left.length + " are in yours!");
        m.act((last ? [] : [["Next", function () { secret(k + 1); }, "main"]]).concat([["Play again", m.again, last ? "main" : ""]]));
      }

      cols = deal(order, hear);
      m.room([ASK, AGAIN, MOVE]);
      m.say("Pick one friend. Keep it a secret!");
      m.act([["I have one", function () { ask(ASK); }, "main"]]);
    }
  });
})(typeof window === "undefined" ? this : window);

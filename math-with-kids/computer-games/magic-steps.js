/* Hide and Step. Color the board like a checkerboard. One step always changes
   the color under the finger. Friends on gold squares carry an even number and
   friends on blue squares an odd one, so after the first walk every finger is
   on gold, wherever it began. From then on Inka knows the color, and takes away
   friends of the other color. She keeps the board in one piece, so there is
   always a step to take, and she stops when one friend is possible. */
(function (root) {
  "use strict";

  function plan(size, rnd) {
    var cells = [], i, j, numbers = {}, rounds = [];
    function pick(list) { return list[Math.floor(rnd() * list.length)]; }
    for (i = 0; i < size * size; i++) cells.push(i);
    function gold(c) { return (Math.floor(c / size) + c % size) % 2 === 0; }
    function near(c, left) {
      var r = Math.floor(c / size), k = c % size, out = [];
      if (r) out.push(c - size);
      if (r < size - 1) out.push(c + size);
      if (k) out.push(c - 1);
      if (k < size - 1) out.push(c + 1);
      return out.filter(function (x) { return left.indexOf(x) >= 0; });
    }
    function walk(from, steps, left) {
      while (steps--) {
        var to = [];
        from.forEach(function (c) { near(c, left).forEach(function (x) { if (to.indexOf(x) < 0) to.push(x); }); });
        from = to;
      }
      return from;
    }
    function whole(left) {
      var seen = [left[0]];
      for (j = 0; j < seen.length; j++) near(seen[j], left).forEach(function (x) { if (seen.indexOf(x) < 0) seen.push(x); });
      return seen.length === left.length;
    }
    function takeAway(left, here, most) {
      var gone = [], can, c;
      do {
        can = left.filter(function (x) {
          return here.indexOf(x) < 0 && left.length > 2 && whole(left.filter(function (y) { return y !== x; }));
        });
        if (!can.length) break;
        c = pick(can);
        gone.push(c);
        left = left.filter(function (x) { return x !== c; });
      } while (gone.length < most);
      return { gone: gone, left: left };
    }

    var here = [], left = cells, steps, cut, choice;
    cells.forEach(function (c) {
      numbers[c] = gold(c) ? pick([2, 4]) : pick([1, 3]);
      walk([c], numbers[c], cells).forEach(function (x) { if (here.indexOf(x) < 0) here.push(x); });
    });
    cut = takeAway(left, here, size - 1);
    rounds.push({ steps: 0, gone: cut.gone });
    left = cut.left;
    while (here.length > 1) {
      /* a walk after which at least one friend can go, or one is left */
      choice = [1, 2, 3].map(function (n) {
        var h = walk(here, n, left);
        return { steps: n, here: h, cut: takeAway(left, h, size - 2 + Math.floor(rnd() * (size - 1))) };
      }).filter(function (x) { return x.cut.gone.length || x.here.length === 1; });
      choice = pick(choice);
      rounds.push({ steps: choice.steps, gone: choice.cut.gone });
      here = choice.here;
      left = choice.cut.left;
    }
    return { numbers: numbers, rounds: rounds, end: here[0], gold: gold, near: near, cells: cells };
  }

  root.MagicSteps = { plan: plan };
  if (!root.Magic) return;
  var M = root.Magic, ART = root.MindReaderArt;

  M.run({
    key: "steps",
    levels: ["9 friends", "16 friends"],
    play: function (m, level) {
      var size = level + 2, p = plan(size, Math.random), at = 0, tiles;
      var who = M.shuffle(ART.friends).slice(0, size * size);

      function draw(colors) {
        var g = M.el("div", "mg-friends");
        g.style.gridTemplateColumns = "repeat(" + size + ", minmax(0, 1fr))";
        tiles = p.cells.map(function (c) {
          var t = M.el("div", "mg-friend" + (colors ? (p.gold(c) ? " is-gold" : " is-blue") : ""), M.picture(who[c].id) + '<span class="mg-count">' + p.numbers[c] + "</span>");
          t.setAttribute("role", "img");
          t.setAttribute("aria-label", who[c].name + ", " + p.numbers[c]);
          g.appendChild(t);
          return t;
        });
        m.board.appendChild(g);
      }
      function notOn(names, steps) {
        return "You are not on " + (names.length > 1 ? names.slice(0, -1).join(", ") + " or " + names[names.length - 1] : names[0]) + ". Now move " + moves(steps) + ".";
      }
      var HOW = "See the number by your friend? Move that many steps. Go up, down, left or right.";
      var longest = who.map(function (f) { return f.name; }).sort(function (a, b) { return b.length - a.length; });
      draw();
      m.room([HOW, notOn(longest.slice(0, 2 * size - 4), 3)]);
      m.say("Put a finger on any friend. Do not tell me who!");
      m.act([["My finger is on", function () {
        m.say(HOW);
        m.act([["I moved", next, "main"]]);
      }, "main"]]);

      function moves(n) { return n === 1 ? "1 step" : n + " steps"; }
      function next() {
        var now = p.rounds[at++], then = p.rounds[at], names;
        tiles.forEach(function (t) { var n = t.querySelector(".mg-count"); if (n) t.removeChild(n); });
        if (!then) return m.think(function () {
          tiles.forEach(function (t, c) { t.classList.add(c === p.end ? "is-it" : "is-gone"); });
          m.say("Your finger is on " + who[p.end].name + "!", "wow");
          m.finish(secret);
        });
        now.gone.forEach(function (c) { tiles[c].classList.add("is-gone"); tiles[c].setAttribute("aria-hidden", "true"); });
        names = now.gone.map(function (c) { return who[c].name; });
        m.say(notOn(names, then.steps));
        m.act([["I moved", next, "main"]]);
      }
      function secret() {
        draw(true);
        m.say("Look at the colors! One step always takes you to the other color.");
        m.board.appendChild(M.el("p", "mg-why", "Gold friends have a 2 or a 4. Blue friends have a 1 or a 3. After the first move, every finger is on gold, so I can take away blue."));
      }
    }
  });
})(typeof window === "undefined" ? this : window);

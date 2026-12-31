/* One Flip. Inka adds a row and a column that give every row and every column
   an even number of moons. Turning over one tile makes one row and one column
   odd, and the tile is where they cross. */
(function () {
  "use strict";
  var M = window.Magic;

  M.run({
    key: "flip",
    levels: ["3 by 3", "4 by 4", "5 by 5"],
    play: function (m, level) {
      var small = level + 2, n = small + 1, moon = [], turned = null, grid, under;

      function each(list, fn) { list.forEach(function (r) { list.forEach(function (c) { fn(r, c); }); }); }
      function count(row, i) { return M.range(n).filter(function (k) { return row ? moon[i][k] : moon[k][i]; }).length; }
      function fillRandom(k) {
        moon = M.range(n).map(function () { return M.range(n).map(function () { return false; }); });
        each(M.range(k), function (r, c) { moon[r][c] = Math.random() < 0.5; });
      }
      /* Row and column fixes agree in the corner: both have the parity of the
         whole pattern. */
      function makeEven() {
        M.range(small).forEach(function (r) { moon[r][small] = count(true, r) % 2 === 1; });
        M.range(n).forEach(function (c) { moon[small][c] = false; moon[small][c] = count(false, c) % 2 === 1; });
      }
      function draw(size, tap, tally) {
        m.clear();
        under = M.el("div", "mg-under");
        grid = M.el("div", "mg-flips");
        grid.style.gridTemplateColumns = "repeat(" + (size + (tally ? 1 : 0)) + ", 1fr)";
        M.range(size).forEach(function (r) {
          M.range(size).forEach(function (c) {
            var b = M.button("", function () { tap(r, c, b); }, "mg-flip" + (moon[r][c] ? " is-moon" : ""));
            b.innerHTML = M.picture(moon[r][c] ? "glow" : "sunny");
            b.setAttribute("aria-label", (moon[r][c] ? "Moon" : "Sun") + ", row " + (r + 1) + ", column " + (c + 1));
            b.dataset.at = r + "," + c;
            b.disabled = !tap;
            grid.appendChild(b);
          });
          if (tally) grid.appendChild(sum(count(true, r)));
        });
        if (tally) M.range(size).forEach(function (c) { grid.appendChild(sum(count(false, c))); });
        under.appendChild(grid);
        m.board.appendChild(under);
      }
      function sum(k) { return M.el("div", "mg-tally" + (k % 2 ? " is-odd" : ""), k); }
      function tile(r, c) { return grid.querySelector('[data-at="' + r + "," + c + '"]'); }
      function curtain(words) { under.appendChild(M.el("div", "mg-curtain", words)); }

      /* Inka finds the tile */
      function begin() {
        fillRandom(small);
        m.say("Tap the tiles to turn them over. Make any pattern you like!");
        draw(small, function (r, c) { moon[r][c] = !moon[r][c]; redo(r, c); });
        m.act([["My pattern is done", more, "main"]]);
      }
      function redo(r, c) {
        var b = tile(r, c);
        b.className = "mg-flip is-new" + (moon[r][c] ? " is-moon" : "");
        b.innerHTML = M.picture(moon[r][c] ? "glow" : "sunny");
        b.setAttribute("aria-label", (moon[r][c] ? "Moon" : "Sun") + ", row " + (r + 1) + ", column " + (c + 1));
      }
      function more() {
        makeEven();
        draw(n);
        M.range(n).forEach(function (i) { tile(small, i).classList.add("is-new"); tile(i, small).classList.add("is-new"); });
        m.say("Too easy! I will add some more tiles.");
        m.act([["OK", hide, "main"]]);
      }
      function hide() {
        turned = null;
        m.say("My eyes are shut. Turn over one tile!", "think");
        draw(n, function (r, c) {
          if (turned && (turned[0] !== r || turned[1] !== c)) { moon[turned[0]][turned[1]] = !moon[turned[0]][turned[1]]; redo(turned[0], turned[1]); turned = null; }
          moon[r][c] = !moon[r][c];
          turned = turned ? null : [r, c];
          redo(r, c);
          look.disabled = !turned;
        });
        var look = m.act([["You can look now", function () { draw(n); m.think(find); }, "main"]])[0];
        look.disabled = true;
      }
      function odd(row) { return M.range(n).filter(function (i) { return count(row, i) % 2; })[0]; }
      function find() {
        tile(odd(true), odd(false)).classList.add("is-it");
        m.say("You turned over this one!", "wow");
        m.finish(secret, [["Let me try", mine]]);
      }

      /* the child finds the tile */
      function mine() {
        fillRandom(small);
        makeEven();
        draw(n);
        m.say("Now you find it! Every row has an even number of moons. So does every column.");
        m.act([["Ready", function () {
          curtain("No peeking!");
          m.say("I am turning over one tile...");
          m.act([]);
          m.later(1500, function () {
            var r = M.pick(n), c = M.pick(n), misses = 0;
            moon[r][c] = !moon[r][c];
            function guess(a, b) {
              if (a !== r || b !== c) {
                m.say(misses++ ? "Not that one. Find a row and a column with an odd number of moons." : "Not that one. Count the moons in each row!");
                return;
              }
              draw(n);
              tile(r, c).classList.add("is-it");
              m.say("You found it! You can do magic, too!", "wow");
              m.finish(secret, [["One more for me", mine]]);
            }
            draw(n, guess);
            m.say("Which tile did I turn over? Tap it!");
            m.act([["Hint", function () { draw(n, guess, true); m.say("I counted the moons. Look for the odd numbers!"); m.act([]); }]]);
          });
        }, "main"]]);
      }
      function secret() {
        var r = odd(true), c = odd(false);
        draw(n, null, true);
        if (r === undefined) r = c = 0;
        tile(r, c).classList.add("is-it");
        m.say("My new tiles gave every row and column an even number of moons.");
        m.board.appendChild(M.el("p", "mg-why", "One flip makes one row odd and one column odd. The tile is where they meet."));
      }
      begin();
    }
  });
})();

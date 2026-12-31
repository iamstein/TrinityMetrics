/* The Sealed Envelope. Each number in the grid is its row's number plus its
   column's number. The child ends up with one number from every row and every
   column, so the total is always all of the row and column numbers together. */
(function () {
  "use strict";
  var M = window.Magic;

  M.run({
    key: "envelope",
    levels: ["3 numbers", "4 numbers"],
    play: function (m, level) {
      var n = level + 2, side, top, total, picked, envelope;

      function deal() {
        side = M.shuffle(M.range(level === 1 ? 4 : 6)).slice(0, n);
        top = M.shuffle(M.range(level === 1 ? 4 : 6, 1)).slice(0, n);
        total = side.concat(top).reduce(function (a, b) { return a + b; }, 0);
      }
      function letter() {
        envelope = M.el("div", "mg-envelope", '<svg viewBox="0 0 200 122" aria-hidden="true"><g stroke="#33304d" stroke-width="4" stroke-linejoin="round">' +
          '<path d="M6 14H194V116H6Z" fill="#c98b4a"/><g class="mg-note"><rect x="34" y="20" width="132" height="86" rx="6" fill="#fff"/><text x="100" y="82" stroke="none"></text></g>' +
          '<path d="M6 14L100 74L194 14V116H6Z" fill="#f3c27a"/><path d="M6 116L76 60M194 116L124 60" fill="none"/></g>' +
          '<path class="mg-seal" d="' + window.MindReaderArt.burst(100, 74, 5, 20, 9) + '" fill="#f2545b" stroke="#33304d" stroke-width="3" stroke-linejoin="round"/></svg>');
        return envelope;
      }
      function dots(k) { return level === 1 ? '<span class="mg-dots" aria-hidden="true">' + new Array(k + 1).join("<i></i>") + "</span>" : ""; }

      function begin(words) {
        picked = [];
        m.clear();
        m.board.appendChild(letter());
        var g = M.el("div", "mg-pick"), all = [];
        g.style.gridTemplateColumns = "repeat(" + n + ", auto)";
        side.forEach(function (a, r) {
          top.forEach(function (b, c) {
            var x = M.button("", function () {
              if (x.classList.contains("is-picked")) return;
              x.classList.add("is-picked");
              picked.push({ r: r, c: c, n: a + b });
              all.forEach(function (y) { if (y.b !== x && (y.r === r || y.c === c)) y.b.disabled = true; });
              if (picked.length < n) m.say(picked.length === n - 1 ? "Now tap the last one." : "The rest of its row and column go away. Pick one more!");
              else add();
            }, "mg-num");
            x.innerHTML = a + b + dots(a + b);
            x.setAttribute("aria-label", String(a + b));
            all.push({ b: x, r: r, c: c });
            g.appendChild(x);
          });
        });
        m.board.appendChild(g);
        m.say(words);
        m.act([]);
      }
      function add() {
        var parts = picked.map(function (x) { return x.n; }), line = M.el("p", "mg-sum", parts.join(" + ") + " = ?");
        m.board.appendChild(line);
        m.say("Add your numbers. What do you get?");
        m.act([["Open the envelope", function () {
          line.textContent = parts.join(" + ") + " = " + total;
          envelope.querySelector("text").textContent = total;
          var seal = envelope.querySelector(".mg-seal");
          seal.parentNode.removeChild(seal);
          envelope.classList.add("is-open");
          m.say("You got " + total + ". I wrote " + total + " before you began!", "wow");
          m.finish(secret, [["Same grid, new picks", function () { begin("Pick different numbers this time. Can you trick me?"); }]]);
        }, "main"]]);
      }
      function secret() {
        var g = M.el("div", "mg-pick is-secret");
        g.style.gridTemplateColumns = "repeat(" + (n + 1) + ", auto)";
        g.appendChild(M.el("span"));
        top.forEach(function (b) { g.appendChild(M.el("span", "mg-head is-down", "+" + b)); });
        side.forEach(function (a, r) {
          g.appendChild(M.el("span", "mg-head", a));
          top.forEach(function (b, c) {
            var hit = picked.some(function (x) { return x.r === r && x.c === c; }), x = M.el("button", "mg-num" + (hit ? " is-picked" : ""), a + b);
            x.type = "button";
            x.tabIndex = -1;
            g.appendChild(x);
          });
        });
        m.say("Each number is its row number and its column number, added together.");
        m.board.appendChild(g);
        m.board.appendChild(M.el("p", "mg-why", "You pick one from every row and every column. So you always add up the same numbers around the edge: " + side.concat(top).join(" + ") + " = " + total + "."));
      }
      deal();
      begin("I hid a number in the envelope. Now tap any number you like!");
    }
  });
})();

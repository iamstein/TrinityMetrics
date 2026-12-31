/* Stop at Twenty. The child starts the count at a secret number on the first
   tap and stops at the goal. The first few taps can go anywhere. After them the
   star goes to the biggest number and then down by one each tap, so it is on
   the secret number when the count gets to the goal. */
(function () {
  "use strict";
  var M = window.Magic;

  M.run({
    key: "clock",
    levels: ["Stop at 10", "Stop at 20"],
    play: function (m, level) {
      var most = level === 1 ? 6 : 12, goal = level === 1 ? 10 : 20, free = goal - most, taps = 0, last = 0, on = 0;

      function spot(n) { var a = 2 * Math.PI * n / most; return [150 + 108 * Math.sin(a), 150 - 108 * Math.cos(a)]; }
      function clock(labels) {
        var s = '<circle cx="150" cy="150" r="143" fill="#fff" stroke="#33304d" stroke-width="6"/>', names = "";
        M.range(most, 1).forEach(function (n) {
          var p = spot(n);
          s += '<circle class="mg-spot" data-n="' + n + '" cx="' + p[0] + '" cy="' + p[1] + '" r="25" fill="' + (labels ? "#ffe9a3" : "#e8edfb") + '" stroke="#33304d" stroke-width="2.5"/>';
          names += '<text x="' + p[0] + '" y="' + (p[1] + (labels ? 3 : 10)) + '" font-size="' + (labels ? 24 : 30) + '">' + n + "</text>" +
            (labels ? '<text x="' + p[0] + '" y="' + (p[1] + 15.5) + '" font-size="10.5">tap ' + (goal + 1 - n) + "</text>" : "");
        });
        if (!labels) s += '<g class="mg-star" style="transform:translate(150px,150px)"><path d="' + window.MindReaderArt.burst(0, 0, 5, 34, 15) + '" fill="#ffd84d" stroke="#33304d" stroke-width="3" stroke-linejoin="round"/></g>';
        s += names;
        return '<svg class="mg-clock" viewBox="0 0 300 300" role="img" aria-label="' + (labels ? "The tap that lands on each number" : "The numbers 1 to " + most + " in a ring") + '">' + s + "</svg>";
      }
      m.board.innerHTML = clock();
      var star = m.board.querySelector(".mg-star");
      m.say("Pick a number on the clock. Keep it a secret!");
      m.act([["I have one", ready, "main"]]);

      function ready() {
        taps = last = on = 0;
        star.style.transform = "translate(150px,150px)";
        m.say("On my first tap, think your number. Add one for every tap. Stop me at " + goal + "!");
        buttons();
      }
      function buttons() {
        var b = m.act([["Tap", tap, "main"], ["Stop! That is " + goal, stop]]);
        b[0].disabled = taps === goal;
        b[1].disabled = taps === 0;
        b[taps === goal ? 1 : 0].focus({ preventScroll: true });
      }
      function tap() {
        taps++;
        if (taps > free) on = goal + 1 - taps;
        else do { on = 1 + M.pick(most); } while (on === last || (taps === free && on === most));
        last = on;
        var p = spot(on);
        star.style.transform = "translate(" + p[0] + "px," + p[1] + "px)";
        if (taps === 1) m.say("Think your number now. Then add one for every tap. Stop me at " + goal + "!");
        buttons();
      }
      function stop() {
        if (taps <= free) {
          m.say("That was fast! Let's count again. Start with your number and add one for every tap.");
          return m.act([["Count again", ready, "main"]]);
        }
        m.board.querySelector('[data-n="' + on + '"]').setAttribute("fill", "#ffb0a8");
        m.say("My star is on your number. It is " + on + "!", "wow");
        m.finish(function () {
          m.say("My first " + free + " taps can go anywhere. Then I tap " + most + ", and go down by one each time.");
          m.board.innerHTML = clock(true);
          m.board.appendChild(M.el("p", "mg-why", "Start at " + most + " and you get to " + goal + " on tap " + (free + 1) + ". Start at " + (most - 1) + " and it takes one more tap."));
        });
      }
    }
  });
})();

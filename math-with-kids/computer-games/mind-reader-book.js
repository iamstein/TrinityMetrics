/* The pages of "Inka Knows Who", as SVG, for the web book (mind-reader.js) and
   the printed one (mind-reader-print.html).

   The trick: 36 friends ride on 6 rockets. The first answer leaves 6 friends.
   On the next page those 6 are on 6 different submarines, so the second answer
   leaves one. Every page number is worked out from a fixed seed, so the web
   book and every printed copy have the same pages.

   1 cover, 2 Inka says hi, 3 the rockets, 4-9 the submarines (a page for each
   rocket), 10-45 the friends, 46 how it works, 47 draw a friend, 48 back. */
(function (root) {
  "use strict";

  var ART = root.MindReaderArt;
  var N = 6;
  var ROCKETS = 3, SUBS = 4, FRIENDS = 10, PAGES = 48;
  var FONT = "'Chalkboard SE','Comic Sans MS','Comic Neue','Comic Relief',sans-serif";
  var INK = ART.ink;
  var COLORS = [
    { name: "Red", main: "#f2545b", pale: "#fde4e4" },
    { name: "Orange", main: "#f79d3c", pale: "#feeedb" },
    { name: "Yellow", main: "#f8d244", pale: "#fef7d6" },
    { name: "Green", main: "#5cbf6a", pale: "#e2f5e4" },
    { name: "Blue", main: "#4aa3e0", pale: "#def0fb" },
    { name: "Purple", main: "#a47fe0", pale: "#ede5fb" }
  ];
  var MOVED = ["Splash! They all moved.", "Zoom! They all swapped.", "Bloop! They all got wet.",
    "Uh-oh! They all mixed up.", "Plop! They fell in the sea.", "Glub! They all went down."];
  var FOUND = ["I know who!", "Aha! I can see it!", "My hat told me!", "I got it!", "Ta-da!", "You can not trick me!"];

  /* a small random-number maker that gives the same run every time */
  function maker(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(list, rng) {
    var a = list.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(rng() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  var SIX = [0, 1, 2, 3, 4, 5];

  /* No row may have more than two friends of one kind, so no row stands out. */
  function mixed(rows, most) {
    return rows.every(function (row) {
      var seen = {};
      return row.every(function (f) {
        var k = ART.friends[f].kind;
        seen[k] = (seen[k] || 0) + 1;
        return seen[k] <= most;
      });
    });
  }

  function deal() {
    var rng = maker(36), rockets, subs = [], order, b, i;

    /* Rockets: one friend of each kind on every rocket. */
    var kinds = SIX.map(function (k) { return shuffled(SIX, rng).map(function (m) { return k * N + m; }); });
    rockets = SIX.map(function (row) { return shuffled(kinds.map(function (k) { return k[row]; }), rng); });

    /* Submarines: every submarine takes one friend from every rocket. */
    function dealSubs() {
      var rows = SIX.map(function () { return []; });
      rockets.forEach(function (rocket) {
        shuffled(rocket, rng).forEach(function (f, s) { rows[s].push(f); });
      });
      return rows.map(function (row) { return shuffled(row, rng); });
    }
    for (b = 0; b < N; b++) {
      do { subs[b] = dealSubs(); } while (!mixed(subs[b], 2));
    }

    /* The friends' own pages, with no two from one rocket side by side. */
    var from = {};
    rockets.forEach(function (rocket, row) { rocket.forEach(function (f) { from[f] = row; }); });
    do {
      order = shuffled(ART.friends.map(function (f, n) { return n; }), rng);
      for (i = 1; i < order.length && from[order[i]] !== from[order[i - 1]]; i++);
    } while (i < order.length);

    return { rockets: rockets, subs: subs, order: order, from: from };
  }
  var DEAL = deal();
  function pageOf(f) { return FRIENDS + DEAL.order.indexOf(f); }

  /* ---- drawing ---- */
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function text(x, y, size, words, more) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="middle" fill="' + INK + '" ' + (more || "") + ">" + esc(words) + "</text>";
  }
  function use(id, x, y, w, h) {
    return '<use href="#mr-' + id + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + (h || w) + '"/>';
  }
  function box(x, y, w, h, round, fill, more) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + round + '" fill="' + fill + '" ' + (more || "") + "/>";
  }
  var LINE = 'stroke="' + INK + '" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
  function shape(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '" ' + LINE + " " + (more || "") + "/>"; }
  function badge(x, y, size, n, more) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + size + '" fill="#fff" ' + LINE + "/>" + text(x, y + size * 0.42, size * 1.18, n, 'font-weight="bold" ' + (more || ""));
  }
  function link(to, label, inside, cls) {
    return '<a href="#page-' + to + '" class="' + (cls || "mr-link") + '" aria-label="' + esc(label) + '">' + inside + "</a>";
  }

  /* names: your own names, by friend id. web: words for tapping, and less
     white edge, since there is no printer to need it. */
  function Book(names, web) {
    names = names || {};
    function nameOf(f) { return names[ART.friends[f].id] || ART.friends[f].name; }

    function windows(row, y, h) {
      return row.map(function (f, i) {
        var size = Math.min(57, h - 6), x = 57 + i * 64;
        return box(x, y, 60, h, 15, "#fff", 'stroke="' + INK + '" stroke-width="2.5"') +
          use(ART.friends[f].id, x + 30 - size / 2, y + h / 2 - size / 2, size);
      }).join("");
    }
    function listed(row) { return row.map(nameOf).join(", "); }

    function rocket(row, i, y) {
      var col = COLORS[i], to = SUBS + i;
      return link(to, col.name + " rocket with " + listed(row) + ". Go to page " + to + ".",
        shape("M54 " + (y + 30) + "L29 " + (y + 46) + "L54 " + (y + 62) + "Z", "#ffb52e", 'class="mr-flame"') +
        shape("M46 " + (y + 14) + "L34 " + (y - 1) + "H72L92 " + (y + 9) + "ZM46 " + (y + 78) + "L34 " + (y + 93) + "H72L92 " + (y + 83) + "Z", INK) +
        shape("M58 " + (y + 6) + "H438C490 " + (y + 6) + " 521 " + (y + 26) + " 521 " + (y + 46) + "C521 " + (y + 66) + " 490 " + (y + 86) + " 438 " + (y + 86) + "H58Q46 " + (y + 86) + " 46 " + (y + 74) + "V" + (y + 18) + "Q46 " + (y + 6) + " 58 " + (y + 6) + "Z", col.main) +
        windows(row, y + 13, 66) + badge(477, y + 46, 27, to), "mr-row");
    }
    function sub(row, i, y) {
      var col = COLORS[i];
      return function (to) {
        return link(to, col.name + " submarine with " + listed(row) + ". Go to page " + to + ".",
          shape("M40 " + (y + 50) + "Q24 " + (y + 20) + " 33 " + (y + 18) + "Q44 " + (y + 20) + " 40 " + (y + 50) + "Q24 " + (y + 80) + " 33 " + (y + 83) + "Q44 " + (y + 80) + " 40 " + (y + 50) + "Z", "#fff") +
          shape("M452 " + (y + 14) + "V" + (y - 1) + "H476V" + (y + 7) + "H465V" + (y + 14) + "Z", col.main) +
          shape("M76 " + (y + 11) + "H470C504 " + (y + 11) + " 521 " + (y + 30) + " 521 " + (y + 51) + "C521 " + (y + 72) + " 504 " + (y + 91) + " 470 " + (y + 91) + "H76Q42 " + (y + 91) + " 42 " + (y + 51) + "Q42 " + (y + 11) + " 76 " + (y + 11) + "Z", col.main) +
          windows(row, y + 18, 66) + badge(477, y + 51, 27, to), "mr-row");
      };
    }

    function sheet(n, pale, inside, dark) {
      var x = n % 2 ? 487 : 63;
      return '<svg xmlns="http://www.w3.org/2000/svg" class="mr-page" viewBox="' + (web ? "14 14 522 822" : "0 0 550 850") + '" font-family="' + FONT + '" role="group" aria-label="Page ' + n + '">' +
        box(0, 0, 550, 850, 0, "#fff") + box(22, 22, 506, 806, 28, pale) + inside +
        (dark ? "" : badge(x, 789, 27, n, 'class="mr-number"')) + "</svg>";
    }
    function stars(spots, fill) {
      return spots.map(function (s) { return '<path d="' + ART.burst(s[0], s[1], 5, s[2], s[2] * 0.45) + '" fill="' + fill + '"/>'; }).join("");
    }
    var SKY = [[70, 80, 12], [480, 70, 9], [500, 250, 13], [48, 300, 9], [52, 606, 11], [498, 606, 9], [270, 56, 7], [152, 668, 7], [398, 668, 8]];

    function cover() {
      var ring = [["fuzz", 38, 330, 104], ["crumb", 414, 326, 104], ["fig", 32, 470, 100], ["sunny", 420, 470, 100],
        ["patch", 38, 682, 108], ["glub", 162, 690, 100], ["juno", 284, 690, 100], ["zip", 406, 682, 106]];
      return sheet(1, "#33407a", stars(SKY, "#ffd84d") +
        text(275, 158, 118, "Inka", 'font-weight="bold" style="fill:#ffd84d"') +
        text(275, 236, 70, "Knows Who", 'font-weight="bold" style="fill:#fff"') +
        use("inka-wow", 120, 270, 310, 330) +
        text(275, 646, 30, web ? "Tap to open the book!" : "She can read your mind!", 'style="fill:#fff"') +
        ring.map(function (f) { return use.apply(null, f); }).join(""), true);
    }
    function hello() {
      return sheet(2, "#fff3d9",
        shape("M80 56H470Q500 56 500 86V300Q500 330 470 330H330L292 376L284 330H80Q50 330 50 300V86Q50 56 80 56Z", "#fff") +
        text(275, 122, 44, "Hi! I am Inka.", 'font-weight="bold"') +
        text(275, 180, 34, "Pick one friend") + text(275, 224, 34, "on the next page.") +
        text(275, 290, 38, "Shh! Do not tell me!", 'font-weight="bold"') +
        use("inka-hi", 85, 385, 380, 403));
    }
    function rockets() {
      return sheet(ROCKETS, "#e6ebfa",
        use("inka-think", 34, 30, 88, 93) +
        text(312, 68, 34, "Pick a friend. Shh!", 'font-weight="bold"') + text(312, 110, 32, "Which rocket is it on?") +
        DEAL.rockets.map(function (row, i) { return rocket(row, i, 132 + i * 103); }).join("") +
        text(255, 800, 28, web ? "Tap the rocket!" : "Go to the page on its nose."));
    }
    function subs(b) {
      var col = COLORS[b], x = 78, wet = "M38 112Q58 98 78 112Q98 126 118 112";
      return sheet(SUBS + b, col.pale,
        '<g transform="rotate(18 78 72)">' +
          shape("M" + (x - 14) + " 44L" + (x - 27) + " 34V58ZM" + (x + 14) + " 44L" + (x + 27) + " 34V58Z", INK) +
          shape("M" + (x - 17) + " 38H" + (x + 17) + "V72Q" + (x + 15) + " 96 " + x + " 104Q" + (x - 15) + " 96 " + (x - 17) + " 72Z", col.main) +
          '<circle cx="' + x + '" cy="62" r="9" fill="#fff" ' + LINE + "/></g>" +
        shape(wet, "none", 'style="stroke:#2f86c6;stroke-width:6"') +
        text(322, 68, 30, MOVED[b], 'font-weight="bold"') + text(322, 110, 32, "Which sub is it on now?") +
        DEAL.subs[b].map(function (row, i) {
          var mine = row.filter(function (f) { return DEAL.from[f] === b; })[0];
          return sub(row, i, 130 + i * 103)(pageOf(mine));
        }).join("") +
        text((SUBS + b) % 2 ? 255 : 300, 800, 28, web ? "Tap the sub!" : "Go to the page on its nose."));
    }
    function reveal(n) {
      var f = DEAL.order[n - FRIENDS], name = nameOf(f), col = COLORS[Math.floor(f / N)], odd = n % 2;
      var words = "It is " + name + "!", size = Math.min(66, Math.floor(440 / (words.length * 0.52)));
      return sheet(n, col.pale,
        text(275, 100, 42, FOUND[n % FOUND.length], 'font-weight="bold"') +
        '<g class="mr-pop"><path d="' + ART.burst(275, 372, 16, 236, 188) + '" fill="' + col.main + '" opacity="0.55"/>' +
        '<circle cx="275" cy="372" r="172" fill="#fff"/>' + use(ART.friends[f].id, 145, 242, 260) + "</g>" +
        text(275, 686, size, words, 'font-weight="bold"') +
        use("inka-wow", odd ? 32 : 408, 712, 104, 110) +
        link(ROCKETS, "Play again. Go to page 3.", box(150, 738, 250, 62, 31, "#fff", LINE) + text(275, 779, 26, web ? "Play again!" : "Again? Go to 3."), "mr-link mr-again"));
    }
    function secret() {
      var y = 112, lines = [
        [1, "For grown-ups"], [0, "How does Inka know?"], [2],
        [0, "Each rocket has 6 friends on it, so the"], [0, "first answer leaves only 6."], [2],
        [0, "On the next page, those 6 friends are on"], [0, "6 different subs. The second answer"], [0, "leaves only one."], [2],
        [0, "6 rockets with 6 friends each"], [0, "make 6 × 6 = 36 friends."], [2],
        [1, "Things to ask"], [0, "Can two friends have the same answers?"], [0, "What if Inka asked just one thing?"], [0, "How many friends could she tell apart"], [0, "if she asked three things?"], [2],
        [3, "(A friend for every set of answers: 6 × 6 × 6 = 216.)"]];
      return sheet(46, "#f1eef8", lines.map(function (l) {
        if (l[0] === 2) { y += 18; return ""; }
        var out = text(275, y, l[0] === 1 ? 34 : l[0] === 3 ? 17 : 23, l[1], l[0] === 1 ? 'font-weight="bold"' : "");
        y += l[0] === 1 ? 42 : 34;
        return out;
      }).join("") + text(300, 784, 18, "Wrong friend? Go back to page 3 and try again."));
    }
    function drawOne() {
      return sheet(47, "#e2f5e4", text(275, 92, 38, "Draw a new friend!", 'font-weight="bold"') +
        box(56, 122, 438, 500, 24, "#fff", 'stroke="' + INK + '" stroke-width="4" stroke-dasharray="14 11"') +
        text(150, 696, 32, "Its name is") + shape("M242 700H486", "none") + use("inka-hi", 40, 716, 100, 106));
    }
    function back() {
      return sheet(48, "#33407a", stars(SKY, "#ffd84d") + use("inka-hi", 105, 190, 340, 360) +
        text(275, 640, 40, "Now trick a friend!", 'font-weight="bold" style="fill:#fff"') +
        text(275, 744, 17, "trinitymetrics.com", 'style="fill:#fff"'), true);
    }

    function page(n) {
      if (n === 1) return cover();
      if (n === 2) return hello();
      if (n === ROCKETS) return rockets();
      if (n < FRIENDS) return subs(n - SUBS);
      if (n < 46) return reveal(n);
      return n === 46 ? secret() : n === 47 ? drawOne() : back();
    }
    function words(n) {
      if (n === 1) return "Inka Knows Who. She can read your mind!";
      if (n === 2) return "Hi! I am Inka. Pick one friend on the next page. Shhh! Do not tell me!";
      if (n === ROCKETS) return "Pick a friend. Shhh! Which rocket is it on?";
      if (n < FRIENDS) return MOVED[n - SUBS] + " Which sub is it on now?";
      if (n < 46) return FOUND[n % FOUND.length] + " It is " + nameOf(DEAL.order[n - FRIENDS]) + "!";
      return "";
    }
    return { page: page, words: words };
  }

  root.MindReaderBook = { make: Book, deal: DEAL, pageOf: pageOf, pages: PAGES, 
    isFriend: function (n) { return n >= FRIENDS && n < 46; },
    /* the page a reader came from */
    before: function (n) {
      if (n >= FRIENDS && n < 46) return SUBS + DEAL.from[DEAL.order[n - FRIENDS]];
      return n >= SUBS && n < FRIENDS ? ROCKETS : Math.max(1, n - 1);
    }
  };
})(typeof window === "undefined" ? this : window);

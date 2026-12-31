/* The pictures in "Inka Knows Who": 36 friends, and Inka the octopus. Each
   friend is drawn in a box of 100 by 100. The web book and the printed book
   (built by _scripts/build-mind-reader-pdf.sh) both take their art from here. */
(function (root) {
  "use strict";

  var INK = "#33304d";

  function tag(name, attrs, inside) {
    var s = "<" + name, k;
    for (k in attrs) s += " " + k + '="' + attrs[k] + '"';
    return s + (inside === undefined ? "/>" : ">" + inside + "</" + name + ">");
  }
  function c(x, y, r, fill, more) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"' + (more ? " " + more : "") + "/>";
  }
  function e(x, y, rx, ry, fill, more) {
    return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"' + (more ? " " + more : "") + "/>";
  }
  function r(x, y, w, h, round, fill, more) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + round + '" fill="' + fill + '"' + (more ? " " + more : "") + "/>";
  }
  function p(d, fill, more) {
    return '<path d="' + d + '" fill="' + (fill || "none") + '"' + (more ? " " + more : "") + "/>";
  }
  var BARE = 'stroke="none"';

  /* faces */
  function dot(x, y, size) {
    size = size || 4.5;
    return c(x, y, size, INK, BARE) + c(x + size * 0.3, y - size * 0.35, size * 0.32, "#fff", BARE);
  }
  function dots(x, y, gap, size) { return dot(x - gap, y, size) + dot(x + gap, y, size); }
  function wide(x, y, size) { return c(x, y, size, "#fff") + dot(x, y + size * 0.1, size * 0.52); }
  function smile(x, y, w) { return p("M" + (x - w) + " " + y + "Q" + x + " " + (y + w * 1.2) + " " + (x + w) + " " + y); }
  function grin(x, y, w) {
    return p("M" + (x - w) + " " + y + "Q" + x + " " + (y + w * 2.1) + " " + (x + w) + " " + y + "Z", "#8c2f4b");
  }
  function pink(x, y, gap) {
    return e(x - gap, y, 4.5, 3, "#ff8fa3", BARE + ' opacity="0.75"') + e(x + gap, y, 4.5, 3, "#ff8fa3", BARE + ' opacity="0.75"');
  }

  /* n points round a circle, in and out: suns, stars, spiky things */
  function burst(x, y, n, out, inner, turn) {
    var d = "", i, a, len;
    for (i = 0; i < n * 2; i++) {
      a = (turn || 0) - Math.PI / 2 + i * Math.PI / n;
      len = i % 2 ? inner : out;
      d += (i ? "L" : "M") + (x + len * Math.cos(a)).toFixed(1) + " " + (y + len * Math.sin(a)).toFixed(1);
    }
    return d + "Z";
  }

  /* a pet in a space helmet: suit below, the head, then the glass */
  function pet(suit, head) {
    return p("M24 96Q22 70 50 70Q78 70 76 96Z", suit) + r(43, 80, 14, 9, 3, "#fff") +
      head + c(50, 43, 38, "#bfe6ff", 'fill-opacity="0.12"') +
      p("M24 34Q29 20 42 14", "none", 'stroke="#fff" stroke-width="5"') + r(28, 74, 44, 8, 4, "#e8edf5");
  }

  /* a star kid: cape, suit with a star, then the head and hair */
  function kid(cape, suit, skin, back, front) {
    return p("M22 96Q14 72 34 66H66Q86 72 78 96Z", cape) + back +
      p("M32 96Q30 70 50 70Q70 70 68 96Z", suit) + p(burst(50, 85, 5, 8, 3.6), "#ffd84d", 'stroke-width="2"') +
      c(50, 44, 25, skin) + pink(50, 53, 14) + dots(50, 45, 9, 4) + smile(50, 54, 6) + front;
  }

  var FRIENDS = [
    /* toys */
    { id: "twirl", name: "Twirl", kind: "toy", art:
      p("M50 6V24") + c(50, 9, 6, "#f2545b") +
      p("M12 42Q50 12 88 42Q80 66 50 94Q20 66 12 42Z", "#4aa3e0") +
      p("M12 42Q50 58 88 42Q86 49 81 56Q50 70 19 56Q14 49 12 42Z", "#ffd84d") +
      dots(50, 38, 11) + pink(50, 44, 19) + smile(50, 42, 6) + p("M8 74Q14 82 24 84M92 74Q86 82 76 84") },
    { id: "zip", name: "Zip", kind: "toy", art:
      p("M66 44L92 22L94 52Z", "#f79d3c") + e(50, 54, 38, 22, "#f2545b") +
      p("M14 46Q24 34 38 33Q30 54 38 74Q22 72 14 62Z", "#fff") +
      p("M48 60L78 84Q84 88 78 90H62Q56 90 54 86L38 62Z", "#ffd84d") +
      p("M44 34Q52 18 64 36Z", "#bfe6ff") +
      p("M12 54Q2 40 8 28Q16 40 12 54Q20 68 10 80Q4 68 12 54Z", "#8b95a8") + c(12, 54, 4, INK) +
      dot(28, 48, 4.5) + p("M22 60Q28 68 36 62") },
    { id: "flap", name: "Flap", kind: "toy", art:
      p("M50 5L82 38L50 78L18 38Z", "#5cbf6a") + p("M50 5L82 38H50Z", "#ffd84d") + p("M18 38H50V78Z", "#f58ab5") +
      dots(50, 38, 11, 5) + smile(50, 46, 7) + p("M50 78Q62 84 52 90Q44 95 54 98") +
      p("M58 84L70 78V92ZM58 84L48 78V90Z", "#4aa3e0") },
    { id: "boing", name: "Boing", kind: "toy", art:
      p("M50 62Q32 58 50 54Q68 50 50 46", "none", 'stroke-width="5"') +
      r(20, 62, 60, 34, 5, "#9a74d8") + p("M20 62L8 50H40L50 62Z", "#c5aaf0") + p(burst(50, 79, 5, 12, 5), "#ffd84d") +
      p("M36 20L52 2L64 20Z", "#5cbf6a") + c(52, 4, 4, "#ffd84d") + c(50, 32, 19, "#ffe3c9") +
      c(31, 30, 6, "#f79d3c") + c(69, 30, 6, "#f79d3c") + dots(50, 29, 7, 3.6) + pink(50, 36, 11) + grin(50, 36, 6) },
    { id: "patch", name: "Patch", kind: "toy", art:
      e(20, 42, 17, 24, "#7fb8e6") + e(80, 42, 17, 24, "#f58ab5") + e(50, 80, 26, 17, "#a9c4de") +
      c(50, 42, 29, "#a9c4de") + r(56, 15, 18, 16, 3, "#ffd84d", 'transform="rotate(18 65 23)" stroke-dasharray="4 3" stroke-width="2.5"') +
      p("M42 48Q40 78 54 82Q66 82 64 72Q56 76 57 48Z", "#a9c4de") + p("M43 60H56M44 68H56", "none", 'stroke-width="2"') +
      dots(50, 40, 14) + pink(50, 50, 21) + r(30, 82, 12, 11, 2, "#5cbf6a", 'stroke-dasharray="4 3" stroke-width="2.5"') },
    { id: "tum", name: "Tum", kind: "toy", art:
      p("M12 30L36 14M88 30L64 14", "none", 'stroke="#a9794b" stroke-width="6"') + c(37, 13, 6, "#ffe3c9") + c(63, 13, 6, "#ffe3c9") +
      p("M16 36V80Q50 100 84 80V36Z", "#f2545b") + p("M16 72V82Q50 102 84 82V72Q50 90 16 72Z", "#ffd84d") +
      e(50, 36, 34, 12, "#fff6e3") + dots(50, 58, 12, 5) + pink(50, 66, 21) + smile(50, 64, 7) },

    /* monsters */
    { id: "glub", name: "Glub", kind: "monster", art:
      p("M50 10Q80 12 80 48V80Q80 90 72 88Q66 86 66 78Q64 72 60 78V90Q58 98 50 96Q43 95 44 84Q42 76 37 82Q36 92 27 91Q18 90 20 78V48Q20 12 50 10Z", "#3fc1b0") +
      wide(37, 40, 13) + wide(66, 36, 8) + smile(50, 60, 9) + c(30, 66, 3.5, "#8fe3d8", BARE) + c(71, 58, 4.5, "#8fe3d8", BARE) },
    { id: "fuzz", name: "Fuzz", kind: "monster", art:
      e(36, 92, 11, 6, "#ffd84d") + e(64, 92, 11, 6, "#ffd84d") +
      p(burst(50, 50, 18, 43, 35), "#f79d3c") + dots(50, 42, 12, 6) + p("M28 56Q50 84 72 56Z", "#8c2f4b") + p("M42 57H52V67H42Z", "#fff", 'stroke-width="2"') },
    { id: "spike", name: "Spike", kind: "monster", art:
      p("M26 90V80M50 94V84M74 90V80", "none", 'stroke-width="6"') +
      p("M16 84L20 52L10 44L24 38L24 20L38 28L50 6L62 28L76 20L76 38L90 44L80 52L84 84Q50 94 16 84Z", "#e0569b") +
      e(50, 74, 20, 11, "#ffc4de", BARE) + p("M32 38L44 43M68 38L56 43") + dots(50, 48, 10, 5) +
      p("M36 60L42 65L48 60L54 65L60 60L64 64") },
    { id: "wump", name: "Wump", kind: "monster", art:
      p("M28 16Q14 14 16 2Q30 4 36 14ZM72 16Q86 14 84 2Q70 4 64 14Z", "#fff6e3") +
      p("M50 10Q72 10 72 38Q92 58 86 80Q80 96 50 96Q20 96 14 80Q8 58 28 38Q28 10 50 10Z", "#b79cec") +
      e(50, 76, 23, 16, "#e3d6fb", BARE) + p("M36 72H64M34 80H66", "none", 'stroke-width="2.5"') +
      dots(50, 30, 9, 4.5) + p("M36 44Q50 54 64 44") + p("M39 46L41 36L46 48ZM61 46L59 36L54 48Z", "#fff", 'stroke-width="2"') },
    { id: "noodle", name: "Noodle", kind: "monster", art:
      p("M60 30Q84 46 58 56Q22 62 30 78Q38 92 84 84", "none", 'stroke-width="25"') +
      p("M60 30Q84 46 58 56Q22 62 30 78Q38 92 84 84", "none", 'stroke="#8fd14f" stroke-width="19"') +
      p("M72 45L66 52M44 55L48 65M32 80L41 75M58 82V91M74 80V89", "none", 'stroke="#4f9a2b" stroke-width="3.5"') +
      p("M32 14Q26 4 18 6M50 12Q54 2 63 5") + c(17, 7, 4.5, "#f2545b") + c(64, 6, 4.5, "#f2545b") +
      c(42, 29, 20, "#8fd14f") + dots(42, 27, 8, 4.5) + pink(42, 35, 13) + smile(42, 34, 6) },
    { id: "munch", name: "Munch", kind: "monster", art:
      p("M32 34L24 14M68 34L76 14", "none", 'stroke-width="5"') + wide(23, 14, 10) + wide(77, 14, 10) +
      p("M12 62Q12 28 50 28Q88 28 88 62Q88 94 50 94Q12 94 12 62Z", "#f2545b") +
      p("M22 54H78Q78 84 50 84Q22 84 22 54Z", "#5d1a33") +
      p("M24 54L31 64L38 54ZM43 54L50 64L57 54ZM62 54L69 64L76 54Z", "#fff", 'stroke-width="2"') +
      p("M36 80Q50 66 64 80Q50 88 36 80Z", "#ff9fb0", 'stroke-width="2"') },

    /* robots */
    { id: "tock", name: "Tock", kind: "robot", art:
      p("M34 84L28 95M66 84L72 95", "none", 'stroke-width="6"') + p("M16 26Q18 8 36 12ZM84 26Q82 8 64 12Z", "#ffd84d") +
      c(50, 50, 39, "#4aa3e0") + c(50, 50, 30, "#fff") + p("M50 23V28M50 72V77M23 50H28M72 50H77") +
      dots(50, 43, 12, 4.5) + p("M50 52V38M50 52L62 58", "none", 'stroke="#f2545b" stroke-width="3.5"') + c(50, 52, 3.5, "#f2545b", BARE) + smile(50, 62, 7) },
    { id: "toot", name: "Toot", kind: "robot", art:
      p("M22 58Q4 52 6 32L16 30Q18 42 30 44Z", "#3fc1b0") + p("M78 44Q98 40 95 58Q92 74 74 72", "none", 'stroke-width="6"') +
      p("M50 28Q84 28 84 60Q84 88 50 88Q16 88 16 60Q16 28 50 28Z", "#3fc1b0") + p("M26 32Q50 14 74 32Q50 42 26 32Z", "#ffd84d") + c(50, 17, 6, "#f2545b") +
      r(28, 46, 44, 26, 9, "#22405c") + c(40, 57, 4.5, "#8ff5e6", BARE) + c(60, 57, 4.5, "#8ff5e6", BARE) + p("M44 64Q50 69 56 64", "none", 'stroke="#8ff5e6"') +
      p("M34 88V95M66 88V95", "none", 'stroke-width="6"') + p("M8 24Q3 18 9 12Q14 7 9 2", "none", 'stroke="#a7b3c4"') },
    { id: "crumb", name: "Crumb", kind: "robot", art:
      p("M30 40V18Q24 6 38 6H62Q76 6 70 18V40Z", "#f3c27a") + p("M36 40V20Q34 13 41 13H59Q66 13 64 20V40Z", "#ffe6b8", BARE) +
      r(12, 34, 76, 52, 14, "#c3ccda") + r(24, 32, 52, 7, 3, INK) + r(84, 46, 11, 9, 3, "#f2545b") +
      wide(36, 56, 9) + wide(64, 56, 9) + smile(50, 69, 8) + r(20, 86, 14, 8, 3, "#8b95a8") + r(66, 86, 14, 8, 3, "#8b95a8") },
    { id: "gumdrop", name: "Gumdrop", kind: "robot", art:
      r(36, 2, 28, 9, 4, "#f2545b") + c(50, 36, 29, "#e6f6ff") +
      c(36, 46, 6, "#f2545b", 'stroke-width="2"') + c(49, 53, 6, "#ffd84d", 'stroke-width="2"') + c(63, 47, 6, "#5cbf6a", 'stroke-width="2"') + c(50, 39, 6, "#9a74d8", 'stroke-width="2"') +
      c(36, 31, 6, "#4aa3e0", 'stroke-width="2"') + c(64, 32, 6, "#f79d3c", 'stroke-width="2"') + c(50, 24, 6, "#f58ab5", 'stroke-width="2"') +
      p("M26 62H74L82 96H18Z", "#f2545b") + dots(50, 73, 12, 4.5) + r(42, 81, 16, 9, 4, "#5d1a33") },
    { id: "jazz", name: "Jazz", kind: "robot", art:
      p("M70 26L84 4") + c(84, 5, 4.5, "#f2545b") + p("M30 26Q30 14 50 14Q70 14 70 26") +
      r(7, 26, 86, 56, 12, "#f79d3c") + c(28, 50, 15, "#5b3a1e") + c(72, 50, 15, "#5b3a1e") + wide(28, 50, 8.5) + wide(72, 50, 8.5) +
      p("M42 68Q50 76 58 68") + r(43, 34, 14, 7, 2, "#fff6e3", 'stroke-width="2"') + p("M47 48H53M47 54H53") + r(18, 82, 12, 10, 3, "#5b3a1e") + r(70, 82, 12, 10, 3, "#5b3a1e") },
    { id: "suds", name: "Suds", kind: "robot", art:
      r(18, 14, 64, 78, 9, "#fff") + p("M18 40V23Q18 14 27 14H73Q82 14 82 23V40Z", "#f58ab5") + dots(50, 26, 12, 4.5) + smile(50, 31, 5) +
      c(50, 65, 21, "#8b95a8") + c(50, 65, 15, "#7fd0f5") + p("M36 68Q43 62 50 68Q57 74 64 68Q62 80 50 80Q38 80 36 68Z", "#2f86c6", 'stroke-width="2"') +
      c(12, 18, 6, "#dff4ff", 'stroke-width="2"') + c(90, 10, 7, "#dff4ff", 'stroke-width="2"') + c(6, 34, 4, "#dff4ff", 'stroke-width="2"') + p("M18 56Q6 58 8 72M82 56Q94 58 92 72", "none", 'stroke-width="5"') },

    /* space pets */
    { id: "hop", name: "Hop", kind: "pet", art: pet("#f79d3c",
      c(34, 26, 10, "#6cc04a") + c(66, 26, 10, "#6cc04a") + e(50, 48, 29, 21, "#6cc04a") +
      wide(34, 26, 7) + wide(66, 26, 7) + p("M30 50Q50 68 70 50") + pink(50, 48, 24)) },
    { id: "flip", name: "Flip", kind: "pet", art: pet("#f2545b",
      c(50, 43, 28, "#3c4a6b") + p("M50 32Q40 20 30 34Q24 52 40 64H60Q76 52 70 34Q60 20 50 32Z", "#fff", BARE) +
      dots(50, 40, 10, 4.5) + p("M42 48H58L50 58Z", "#ffb52e")) },
    { id: "fig", name: "Fig", kind: "pet", art: pet("#9a74d8",
      p("M26 38L24 13L44 24ZM74 38L76 13L56 24Z", "#ef7d32") + p("M24 36Q50 14 76 36Q74 56 50 68Q26 56 24 36Z", "#ef7d32") +
      p("M25 42Q42 42 50 58Q58 42 75 42Q70 58 50 68Q30 58 25 42Z", "#fff", BARE) + dots(50, 40, 11, 4.5) + e(50, 58, 5, 4, INK, BARE)) },
    { id: "dash", name: "Dash", kind: "pet", art:
      p("M10 92Q8 82 22 82H58Q64 82 64 70V50H82V76Q82 92 66 92Z", "#ffe08a") +
      c(36, 62, 27, "#e0569b") + p("M36 62Q42 56 44 64Q42 74 32 72Q22 66 26 54Q34 44 46 50Q56 58 53 72") +
      p("M66 36L60 22M80 36L88 22") + c(73, 45, 15, "#ffe08a") + c(60, 21, 4, INK) + c(88, 21, 4, INK) + dots(73, 43, 5.5, 3.5) + smile(73, 50, 4) +
      c(73, 38, 25, "#bfe6ff", 'fill-opacity="0.12"') + p("M56 32Q59 23 66 19", "none", 'stroke="#fff" stroke-width="4"') },
    { id: "nap", name: "Nap", kind: "pet", art: pet("#4aa3e0",
      c(25, 34, 12, "#9aa6b8") + c(75, 34, 12, "#9aa6b8") + c(25, 34, 6, "#ffc4de", BARE) + c(75, 34, 6, "#ffc4de", BARE) +
      e(50, 46, 26, 23, "#9aa6b8") + p("M32 43Q37 48 42 43M58 43Q63 48 68 43") + e(50, 48, 6, 9, INK, BARE) + smile(50, 61, 4)) },
    { id: "moss", name: "Moss", kind: "pet", art:
      e(28, 88, 9, 7, "#a5d86e") + e(60, 88, 9, 7, "#a5d86e") + p("M6 82Q10 78 14 78L16 84Z", "#a5d86e") +
      p("M10 82Q10 44 44 44Q74 44 76 82Z", "#2f9e78") + p("M32 50L44 58L56 49M44 58V72L30 82M44 72L60 82M18 62L30 66M70 60L60 66", "none", 'stroke-width="2.5"') +
      p("M62 72Q66 50 66 44H82Q84 72 74 78Z", "#a5d86e") + c(74, 38, 16, "#a5d86e") + dots(74, 36, 6, 3.8) + pink(74, 42, 9) + smile(74, 42, 4.5) +
      c(74, 36, 23, "#bfe6ff", 'fill-opacity="0.12"') + p("M58 30Q61 21 68 18", "none", 'stroke="#fff" stroke-width="4"') },

    /* sky folk */
    { id: "sunny", name: "Sunny", kind: "sky", art:
      p(burst(50, 50, 12, 46, 33), "#ff9f2e") + c(50, 50, 29, "#ffd84d") + dots(50, 45, 11, 5) + pink(50, 54, 18) + grin(50, 54, 8) },
    { id: "glow", name: "Glow", kind: "sky", art:
      p("M62 6Q22 6 20 50Q22 94 66 94Q84 92 90 80Q56 80 54 50Q54 22 82 12Q74 6 62 6Z", "#ffe98a") +
      p("M30 42Q35 48 40 42") + p("M42 56Q46 62 52 60") + c(38, 72, 4, "#f0c94a", BARE) + c(54, 84, 3, "#f0c94a", BARE) + c(46, 22, 4.5, "#f0c94a", BARE) +
      p(burst(80, 42, 4, 12, 4), "#4aa3e0", 'stroke-width="2.5"') + e(33, 55, 4.5, 3, "#ff8fa3", BARE + ' opacity="0.75"') },
    { id: "twink", name: "Twink", kind: "sky", art:
      p("M50 5L63 34L95 38L71 60L78 93L50 76L22 93L29 60L5 38L37 34Z", "#8fd8ff", 'stroke-width="3.5"') + dots(50, 47, 10, 5) + pink(50, 56, 17) + smile(50, 55, 6) },
    { id: "swish", name: "Swish", kind: "sky", art:
      p("M44 38L94 6L74 34L96 30L78 50L94 54L60 72Z", "#ffb14a") + p("M50 46L80 22L70 42L82 42L62 62Z", "#fff0a8", BARE) +
      c(35, 63, 28, "#f2545b") + dots(33, 58, 10, 5) + p("M22 70Q33 84 46 70Z", "#8c2f4b") + c(50, 47, 3.5, "#ffb0a8", BARE) },
    { id: "loop", name: "Loop", kind: "sky", art:
      p("M22 62Q-2 78 8 82Q30 88 66 62Q102 34 92 24Q86 18 70 28", "none", 'stroke-width="10"') +
      p("M22 62Q-2 78 8 82Q30 88 66 62Q102 34 92 24Q86 18 70 28", "none", 'stroke="#ffd84d" stroke-width="5"') +
      c(50, 50, 32, "#9a74d8") + p("M22 34Q50 44 78 34M19 56Q26 60 34 60", "none", 'stroke="#c5aaf0" stroke-width="5"') +
      dots(50, 45, 11, 5) + smile(50, 53, 6) +
      p("M8 82Q30 88 66 65Q74 60 82 52", "none", 'stroke-width="10"') + p("M8 82Q30 88 66 65Q74 60 82 52", "none", 'stroke="#ffd84d" stroke-width="5"') },
    { id: "puff", name: "Puff", kind: "sky", art:
      p("M32 80L28 92M50 80L46 94M68 80L64 92", "none", 'stroke="#4aa3e0" stroke-width="5"') +
      p("M26 78Q6 78 6 60Q6 46 20 44Q20 22 42 22Q56 10 70 24Q84 26 82 44Q96 46 94 62Q92 78 74 78Z", "#fff") +
      dots(50, 48, 12, 5) + pink(50, 57, 20) + c(50, 60, 4.5, "#8c2f4b") },

    /* star kids */
    { id: "juno", name: "Juno", kind: "kid", art: kid("#9a74d8", "#fff", "#a86b42",
      c(24, 24, 15, "#2e2230") + c(76, 24, 15, "#2e2230"),
      p("M25 42Q26 17 50 17Q74 17 75 42Q64 30 50 29Q36 30 25 42Z", "#2e2230") + c(33, 24, 4, "#f58ab5") + c(67, 24, 4, "#f58ab5")) },
    { id: "rio", name: "Rio", kind: "kid", art: kid("#5cbf6a", "#fff6c9", "#e2ad7c", "",
      p("M24 44L20 26L31 28L32 10L44 20L54 5L60 20L74 12L71 28L82 28L76 44Q70 32 50 31Q32 32 24 44Z", "#3a2a2a")) },
    { id: "kit", name: "Kit", kind: "kid", art: kid("#4aa3e0", "#fff", "#ffe0c7",
      p("M24 46Q12 54 18 66Q12 76 20 84Q28 76 25 66Q32 56 28 46ZM76 46Q88 54 82 66Q88 76 80 84Q72 76 75 66Q68 56 72 46Z", "#e2622b"),
      p("M25 44Q24 17 50 16Q76 17 75 44Q66 38 50 26Q36 38 25 44Z", "#e2622b") + c(40, 51, 1.4, "#c97a4a", BARE) + c(60, 51, 1.4, "#c97a4a", BARE)) },
    { id: "sol", name: "Sol", kind: "kid", art: kid("#ffd84d", "#4aa3e0", "#6f452c", "",
      p("M25 40Q18 30 27 26Q26 14 38 16Q44 6 54 13Q66 8 70 19Q82 22 75 40Q66 28 50 28Q34 28 25 40Z", "#1f1a24") +
      c(41, 45, 8.5, "#fff", 'fill-opacity="0.12" stroke="#ff7a59" stroke-width="3.5"') + c(59, 45, 8.5, "#fff", 'fill-opacity="0.12" stroke="#ff7a59" stroke-width="3.5"')) },
    { id: "wren", name: "Wren", kind: "kid", art: kid("#f58ab5", "#fff", "#f6cfa6",
      p("M22 66Q16 14 50 14Q84 14 78 66Q50 74 22 66Z", "#22222e"),
      p("M27 42V30Q38 20 50 20Q62 20 73 30V42Q62 38 50 38Q38 38 27 42Z", "#22222e") + p("M24 30Q50 10 76 30", "none", 'stroke="#f2545b" stroke-width="6"')) },
    { id: "noor", name: "Noor", kind: "kid", art: kid("#ef7d32", "#ffe08a", "#d99c6c",
      p("M50 10Q86 12 82 52Q82 74 68 78H32Q18 74 18 52Q14 12 50 10Z", "#3fc1b0"),
      p("M50 12Q80 14 77 48Q74 72 50 74Q26 72 23 48Q20 14 50 12ZM50 25Q30 26 30 46Q32 66 50 67Q68 66 70 46Q70 26 50 25Z", "#3fc1b0", 'fill-rule="evenodd"') +
      p(burst(68, 24, 5, 6, 2.6), "#ffd84d", 'stroke-width="1.5"')) }
  ];

  /* Inka, in a box of 200 by 200: eight arms, a star cap and a wand. The mood
     is "hi", "think" or "wow". */
  function inka(mood) {
    var skin = "#ff8f6b", light = "#ffc9b3", cap = "#2b7a94";
    var arms = [
      "M62 128Q30 128 22 104Q18 92 28 90", "M66 138Q34 154 20 142Q10 132 18 126", "M78 146Q62 182 40 176Q28 170 36 162",
      "M92 150Q92 188 76 192", "M108 150Q108 188 124 192", "M122 146Q138 182 160 176Q172 170 164 162",
      "M134 138Q166 154 180 142Q190 132 182 126", mood === "wow" ? "M138 126Q172 118 172 84" : "M138 128Q168 128 174 104"
    ];
    var out = "", i;
    for (i = 0; i < arms.length; i++) out += p(arms[i], "none", 'stroke-width="21"');
    for (i = 0; i < arms.length; i++) out += p(arms[i], "none", 'stroke="' + skin + '" stroke-width="14"');
    var wx = mood === "wow" ? 172 : 174, wy = mood === "wow" ? 84 : 104;
    out += p("M" + wx + " " + (wy + 6) + "L" + (wx + 6) + " " + (wy - 34), "none", 'stroke-width="6"') +
      p(burst(wx + 7, wy - 42, 5, 17, 7.5), "#ffd84d", 'stroke-width="3.5"');
    out += p("M100 44Q152 44 148 100Q146 152 100 154Q54 152 52 100Q48 44 100 44Z", skin, 'stroke-width="4"');
    out += c(66, 92, 4, light, BARE) + c(136, 88, 5, light, BARE) + c(128, 74, 3, light, BARE);
    out += p("M58 62Q82 40 144 60Q138 32 116 26Q124 8 104 4Q70 12 58 62Z", cap, 'stroke-width="4"') +
      p(burst(92, 40, 5, 9, 4), "#ffd84d", BARE) + p(burst(118, 46, 5, 6, 2.7), "#fff", BARE) + c(104, 5, 6, "#ffd84d", 'stroke-width="3"');
    if (mood === "think") {
      out += p("M70 100Q80 90 90 100M110 100Q120 90 130 100", "none", 'stroke-width="5"') + c(100, 126, 6, "#8c2f4b", 'stroke-width="3"');
    } else {
      out += c(80, 98, 15, "#fff", 'stroke-width="3.5"') + c(120, 98, 15, "#fff", 'stroke-width="3.5"') + dot(81, 99, 8.5) + dot(119, 99, 8.5) +
        (mood === "wow" ? p("M82 120Q100 152 118 120Z", "#8c2f4b", 'stroke-width="4"') : p("M86 124Q100 138 114 124", "none", 'stroke-width="4.5"'));
    }
    out += e(64, 117, 8, 5, "#f0567a", BARE + ' opacity="0.55"') + e(136, 117, 8, 5, "#f0567a", BARE + ' opacity="0.55"');
    return out;
  }

  /* Every picture as a <symbol>, to be put on the page once and reused. "own"
     maps a friend's id to a picture that takes the friend's place. */
  function defs(own) {
    var line = { stroke: INK, "stroke-width": 3, "stroke-linejoin": "round", "stroke-linecap": "round" };
    var out = FRIENDS.map(function (f) {
      return tag("symbol", { id: "mr-" + f.id, viewBox: "-3 -3 106 106" }, own && own[f.id] ?
        tag("image", { href: own[f.id], width: 100, height: 100, preserveAspectRatio: "xMidYMid meet" }) : tag("g", line, f.art));
    }).join("");
    ["hi", "think", "wow"].forEach(function (mood) {
      out += tag("symbol", { id: "mr-inka-" + mood, viewBox: "0 -6 200 212" }, tag("g", line, inka(mood)));
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">' + out + "</svg>";
  }

  root.MindReaderArt = { friends: FRIENDS, defs: defs, burst: burst, ink: INK };
})(typeof window === "undefined" ? this : window);

/* String Harmonics: one guitar string over a fretboard. Plucking it
   starts its first 24 harmonics at once, each at the size the pluck gives
   it, and the picture shows them added together in slow motion. A finger
   held lightly on the string damps every harmonic that moves at that
   spot, so only those with a still point there keep ringing: over the
   12th fret, harmonics 2, 4, 6 and so on, an octave above the open string.

   Each harmonic loses size at its own rate: a little for the string
   itself, more for high harmonics, and fast where the finger touches it.
   The sound is 24 sine waves at the real pitches, each as loud as its
   harmonic, and the bars under the string show the same loudness in the
   bell colours. */
(function () {
  'use strict';

  var N = 24;            // harmonics simulated, heard and drawn
  var BARS = 12;         // harmonics shown as bars
  var FRETS = 24;
  var FRETBOARD_END = 1 - Math.pow(2, -(FRETS + 0.6) / 12);   // a little past the last fret
  var SLOW = 0.45;       // turns a second for harmonic 1 on screen: slow motion
  var LEVEL = 0.07;      // loudness of one unit of harmonic
  var FINGER_DAMP = 400; // how fast a finger stills a harmonic that moves under it, per second
  var MUTE = 25;         // how fast Mute, a whole hand, stills every harmonic, per second
  var DEFAULT_PLUCK = 0.93;   // where no harmonic up to the 12th comes out faint
  var STORE = 'harmonics-1';

  /* The bells' colours, C to B, as in games/bells.js. */
  var COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
                '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];
  /* A black key on its own goes by its commoner name. */
  var NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  var LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  var NATURAL = [0, 2, 4, 5, 7, 9, 11];
  /* The letter steps for each count of half steps: a ♭2nd is one letter
     up, a ♯4th three, a ♭7th six, as STEP_SHORT names them. */
  var DEGREE = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];

  /* The name of the note `steps` half steps above a root, spelled as the
     step from the root, the way music spells it: the ♭7th above C is B♭,
     not A♯. A spelling that would need a double sharp or flat falls back
     to the plain name. */
  function spellAbove(rootPc, steps) {
    var root = NAMES[rootPc];
    var letter = (LETTERS.indexOf(root[0]) + DEGREE[((steps % 12) + 12) % 12]) % 7;
    var pc = (rootPc + steps) % 12;
    var acc = ((pc - NATURAL[letter]) % 12 + 18) % 12 - 6;
    if (Math.abs(acc) > 1) { return { name: NAMES[pc], acc: pc - NATURAL[LETTERS.indexOf(NAMES[pc][0])] }; }
    return { name: LETTERS[letter] + (acc > 0 ? '♯' : acc < 0 ? '♭' : ''), acc: acc };
  }
  var STRINGS = { E2: 40, A2: 45, D3: 50, G3: 55, B3: 59, E4: 64 };
  var GUITAR = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];
  /* A string tuned to a note no open guitar string has sits in the octave
     from C3 to B3, around the guitar's middle strings. */
  NAMES.forEach(function (name, pc) {
    if (!GUITAR.some(function (g) { return STRINGS[g] % 12 === pc; })) { STRINGS[name + '3'] = 48 + pc; }
  });

  /* The string for note pc: a guitar string with that note if there is
     one, keeping the one already chosen, such as the high E, or else a
     string tuned to it. */
  function stringFor(pc, current) {
    if (STRINGS[current] % 12 === pc) { return current; }
    var g = GUITAR.filter(function (k) { return STRINGS[k] % 12 === pc; })[0];
    return g || NAMES[pc] + '3';
  }
  var DOTS = [3, 5, 7, 9, 15, 17, 19, 21];

  /* ---------- The string, without a screen ---------- */

  /* Where fret k sits, as a share of the string from the nut. */
  function fretAt(k) { return 1 - Math.pow(2, -k / 12); }

  /* Each harmonic's size after a pluck a share p of the way along: the
     triangle the pluck makes, written as a sum of harmonics. */
  function pluckSizes(p) {
    var a = [];
    for (var n = 1; n <= N; n++) {
      a.push(2 * Math.sin(n * Math.PI * p) / (n * n * Math.PI * Math.PI * p * (1 - p)));
    }
    return a;
  }

  /* How fast harmonic n fades, per second: slowly by itself, faster the
     higher it is, and fast if a finger at q touches it where it moves. */
  function fadeRate(n, q) {
    var r = 0.25 + 0.015 * n * n;
    if (q != null) {
      var s = Math.sin(n * Math.PI * q);
      r += FINGER_DAMP * s * s;
    }
    return r;
  }

  /* Where a finger over fret k touches: right at the still point of a
     harmonic up to the 12th if one lies within 0.9% of the string of the
     fret, as a guitarist touches it, or else over the fret itself. */
  function touchNear(k) {
    var f = fretAt(k), best = f, bestD = 0.009;
    for (var n = 2; n <= 12; n++) {
      for (var j = 1; j < n; j++) {
        var d = Math.abs(j / n - f);
        if (d < bestD - 1e-9) { bestD = d; best = j / n; }
      }
    }
    return best;
  }

  /* The frets that leave harmonic n as the lowest one ringing: those
     whose touch lands on a still point of harmonic n and of no lower one. */
  function fretsFor(n) {
    var list = [];
    for (var k = 1; k <= 24; k++) {
      var q = touchNear(k);
      for (var m = 1; m <= n; m++) {
        if (Math.abs(Math.sin(m * Math.PI * q)) < 1e-6) { break; }
      }
      if (m === n) { list.push(k); }
    }
    return list;
  }

  /* Harmonic n of a string whose open note is MIDI note m: its nearest
     note and how far off that note it is, in cents. */
  function harmonicNote(m, n) {
    var exact = m + 12 * Math.log(n) / Math.LN2;
    var near = Math.round(exact);
    var spelt = spellAbove(m % 12, near - m);
    return {
      midi: near,
      cents: Math.round((exact - near) * 100),
      name: spelt.name,
      octave: Math.floor((near - spelt.acc) / 12) - 1,
      color: COLORS[near % 12]
    };
  }

  /* How far harmonic n sits above the open string: whole octaves, and the
     interval above the last of them, to the nearest half step. */
  var STEP_SHORT = ['', '♭2nd', '2nd', '♭3rd', '3rd', '4th', '♯4th', '5th', '♭6th', '6th', '♭7th', '7th'];
  var STEP_WORDS = ['', 'a half step', 'a second', 'a minor third', 'a third', 'a fourth',
                    'a sharp fourth', 'a fifth', 'a minor sixth', 'a sixth', 'a flat seventh', 'a seventh'];
  var OCTAVE_WORDS = ['', 'an octave', 'two octaves', 'three octaves', 'four octaves'];
  function interval(n) {
    var steps = Math.round(12 * Math.log(n) / Math.LN2);
    var oct = Math.floor(steps / 12), rest = steps - 12 * oct;
    var words = n === 1 ? 'the open string' :
      (OCTAVE_WORDS[oct] || oct + ' octaves') + (rest ? ' and ' + STEP_WORDS[rest] : '') + ' up';
    return { octaves: oct, short: rest ? '+' + STEP_SHORT[rest] : '', words: words };
  }

  function hertz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* White or dark ink, whichever stands out more on a bell colour, as in
     Read and Play. */
  function luminance(hex) {
    var v = [1, 3, 5].map(function (i) {
      var c = parseInt(hex.substr(i, 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  function letterOn(hex) {
    var l = luminance(hex);
    return (1.05) / (l + 0.05) >= (l + 0.05) / (luminance('#2a1a0e') + 0.05) ? '#fff' : '#2a1a0e';
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { stringFor: stringFor, STRINGS: STRINGS, fretAt: fretAt, touchNear: touchNear, fretsFor: fretsFor, interval: interval, pluckSizes: pluckSizes, fadeRate: fadeRate, harmonicNote: harmonicNote };
  }
  if (typeof document === 'undefined') { return; }

  var root = document.getElementById('hv-tool');
  var options = document.getElementById('hv-options');
  if (!root) { return; }
  var canvas = root.querySelector('.hv-string canvas');
  var barsBox = root.querySelector('.hv-bars');
  var status = root.querySelector('.hv-status');
  var pluckButton = root.querySelector('.hv-pluck');
  var muteButton = root.querySelector('.hv-mute');

  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
  var settings = {
    string: STRINGS[saved.string] ? saved.string : 'E2',
    snap: saved.snap === 'anywhere' ? 'anywhere' : 'frets',
    parts: saved.parts === 'hide' ? 'hide' : 'show',
    sound: saved.sound === 'off' ? 'off' : 'on'
  };
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }

  /* The ringing string: each harmonic's size at time `at` (seconds, on
     the page clock) and the rate it is fading at since then. */
  var size = [], rate = [], at = 0, born = 0;
  var finger = null;     // where the finger touches, a share from the nut, or null
  for (var i = 0; i < N; i++) { size.push(0); rate.push(fadeRate(i + 1, null)); }

  function now() { return performance.now() / 1000; }

  /* Brings every size up to the present, so a new fade can start from it. */
  function settle(t) {
    for (var k = 0; k < N; k++) { size[k] *= Math.exp(-rate[k] * (t - at)); }
    at = t;
  }

  function sizeNow(k, t) { return size[k] * Math.exp(-rate[k] * (t - at)); }

  /* ---------- Sound ---------- */

  var audio = null, voices = null;

  function getAudio() {
    var ctx = window.PhoneAudio && window.PhoneAudio.context();
    if (!ctx) { return null; }
    if (!audio || audio.ctx !== ctx) {
      var comp = ctx.createDynamicsCompressor();
      var master = ctx.createGain();
      master.gain.value = settings.sound === 'on' ? 1 : 0;
      master.connect(comp);
      comp.connect(ctx.destination);
      audio = { ctx: ctx, master: master };
      voices = null;
    }
    return audio;
  }

  function stopVoices(a, when) {
    if (!voices) { return; }
    voices.forEach(function (v) {
      v.gain.gain.cancelScheduledValues(when);
      v.gain.gain.setTargetAtTime(0, when, 0.008);
      try { v.osc.stop(when + 0.1); } catch (e) { /* already stopped */ }
    });
    voices = null;
  }

  /* Loudness of harmonic k: what reaches the guitar's body grows with the
     harmonic's number as well as its size. */
  function loudness(k, s) { return LEVEL * (k + 1) * Math.abs(s); }

  /* A sine wave for each harmonic, starting at its size and fading as the
     model fades it. */
  function soundPluck() {
    var a = getAudio();
    if (!a) { return; }
    var t = a.ctx.currentTime;
    stopVoices(a, t);
    var f1 = hertz(STRINGS[settings.string]);
    voices = [];
    for (var k = 0; k < N; k++) {
      var f = (k + 1) * f1;
      if (f > 0.45 * a.ctx.sampleRate) { break; }
      var osc = a.ctx.createOscillator();
      var g = a.ctx.createGain();
      osc.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(loudness(k, size[k]), t + 0.004);
      g.gain.setTargetAtTime(0, t + 0.004, 1 / rate[k]);
      osc.connect(g);
      g.connect(a.master);
      osc.start(t);
      osc.stop(t + 40);
      voices.push({ osc: osc, gain: g });
    }
  }

  /* After the finger goes down or lifts, each sine wave fades at its new
     rate from where it is. */
  function soundFades(t) {
    if (!voices || !audio) { return; }
    var when = audio.ctx.currentTime;
    voices.forEach(function (v, k) {
      v.gain.gain.cancelScheduledValues(when);
      v.gain.gain.setValueAtTime(loudness(k, sizeNow(k, t)), when);
      v.gain.gain.setTargetAtTime(0, when, 1 / rate[k]);
    });
  }

  /* One harmonic alone, as a bell-like sine, for tapping its bar. */
  function soundOne(n) {
    var a = getAudio();
    if (!a) { return; }
    var t = a.ctx.currentTime;
    var osc = a.ctx.createOscillator();
    var g = a.ctx.createGain();
    osc.frequency.value = n * hertz(STRINGS[settings.string]);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.01);
    g.gain.setTargetAtTime(0, t + 0.01, 0.5);
    osc.connect(g);
    g.connect(a.master);
    osc.start(t);
    osc.stop(t + 3);
  }

  /* ---------- Plucking and the finger ---------- */

  function pluck(p) {
    var t = now();
    var sizes = pluckSizes(p);
    for (var k = 0; k < N; k++) { size[k] = sizes[k]; }
    at = t;
    born = t;
    muted = false;
    for (var j = 0; j < N; j++) { rate[j] = rateNow(j); }
    soundPluck();
    pluckAt = p;
    pluckFlash = t;
  }

  function setFinger(q) {
    if (q === finger) { return; }
    var t = now();
    settle(t);
    finger = q;
    for (var k = 0; k < N; k++) { rate[k] = rateNow(k); }
    soundFades(t);
  }

  /* Mute: a whole hand on the string, which stills every harmonic in a
     quarter of a second, until the next pluck. */
  var muted = false;
  function rateNow(k) { return fadeRate(k + 1, finger) + (muted ? MUTE : 0); }
  function mute() {
    var t = now();
    settle(t);
    muted = true;
    for (var k = 0; k < N; k++) { rate[k] = rateNow(k); }
    soundFades(t);
  }

  /* ---------- Drawing ---------- */

  var ctx2d = canvas.getContext('2d');
  var W = 0, H = 0, dpr = 1;
  var x0 = 0, x1 = 0, midY = 0, boardTop = 0, boardBottom = 0, ampPx = 0;
  var pluckAt = null, pluckFlash = -10;

  function layout() {
    var box = canvas.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    W = box.width;
    H = box.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    x0 = Math.max(18, W * 0.045);       // the nut
    x1 = W - Math.max(12, W * 0.03);    // the bridge
    midY = H * 0.46;
    boardTop = midY - H * 0.3;
    boardBottom = midY + H * 0.3;
    ampPx = H * 0.4;
  }

  function xOf(s) { return x0 + s * (x1 - x0); }
  function shareOf(x) { return (x - x0) / (x1 - x0); }

  function drawBoard() {
    var c = ctx2d;
    var xEnd = xOf(FRETBOARD_END);
    // the guitar's body, under the end of the string
    c.fillStyle = '#e9c48f';
    c.fillRect(xEnd, 0, W - xEnd, H * 0.92);
    c.fillStyle = '#d7ad72';
    c.beginPath();
    var hole = Math.min(H * 0.32, (x1 - xEnd) * 0.32);
    c.arc(xOf(0.88) - hole * 0.2, midY, hole, 0, 2 * Math.PI);
    c.fillStyle = '#3b2314';
    c.fill();
    // the bridge
    c.fillStyle = '#5a3a1e';
    c.fillRect(x1 - 4, midY - H * 0.22, 8, H * 0.44);
    // the fretboard
    c.fillStyle = '#6b4226';
    c.fillRect(0, boardTop, xEnd, boardBottom - boardTop);
    // the nut
    c.fillStyle = '#f4ecd8';
    c.fillRect(x0 - 5, boardTop, 6, boardBottom - boardTop);
    // dots
    c.fillStyle = '#efe4cc';
    var r = Math.max(3, Math.min(6, H * 0.035));
    function dotBetween(k, y) {
      var x = (xOf(fretAt(k - 1)) + xOf(fretAt(k))) / 2;
      c.beginPath();
      c.arc(x, y, r, 0, 2 * Math.PI);
      c.fill();
    }
    DOTS.forEach(function (k) { dotBetween(k, midY + (boardBottom - midY) * 0.55); });
    [12, 24].forEach(function (k) {
      dotBetween(k, midY - (midY - boardTop) * 0.55);
      dotBetween(k, midY + (boardBottom - midY) * 0.55);
    });
    // frets, the ones where a harmonic rings in its colour
    for (var k = 1; k <= FRETS; k++) {
      var x = xOf(fretAt(k)), mark = markAt[k];
      c.strokeStyle = mark ? mark.color : '#c9ccd1';
      c.lineWidth = mark ? 4 : 2;
      c.beginPath();
      c.moveTo(x, boardTop);
      c.lineTo(x, boardBottom);
      c.stroke();
    }
    // the harmonic's number above each coloured fret, where there is room
    var mr = Math.max(6, Math.min(10, boardTop * 0.36, W / 48)), placed = [];
    c.font = '800 ' + Math.round(mr * 1.3) + 'px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    MARKS.forEach(function (m) {
      var mx = xOf(fretAt(m.fret));
      if (placed.some(function (p) { return Math.abs(p - mx) < 2 * mr + 2; })) { return; }
      placed.push(mx);
      c.fillStyle = m.color;
      c.beginPath();
      c.arc(mx, boardTop - mr - 2, mr, 0, 2 * Math.PI);
      c.fill();
      c.fillStyle = letterOn(m.color);
      c.fillText(String(m.n), mx, boardTop - mr - 1.5);
    });
    // fret numbers under the board, where the dots are
    c.fillStyle = '#6b4a2b';
    c.font = '600 ' + Math.max(10, Math.min(13, H * 0.075)) + 'px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'top';
    var narrow = W < 520;
    [3, 5, 7, 9, 12, 15, 17, 19, 21, 24].forEach(function (k) {
      if (narrow && (k === 17 || k === 21)) { return; }
      var x = (xOf(fretAt(k - 1)) + xOf(fretAt(k))) / 2;
      c.fillText(String(k), x, boardBottom + 4);
    });
  }

  /* The string's height at share s along it, time t after the pluck. */
  function shape(s, t, tt) {
    var y = 0;
    for (var k = 0; k < N; k++) {
      var a = sizeNow(k, t);
      if (a === 0) { continue; }
      y += a * Math.sin((k + 1) * Math.PI * s) * Math.cos(2 * Math.PI * (k + 1) * SLOW * tt);
    }
    return y;
  }

  /* How tall the swing is drawn: always in proportion to its real size,
     so a finger that stills part of the string makes the picture smaller
     by just as much. A pluck's peak reaches near the top of the picture. */
  function swingScale() { return ampPx; }

  function drawString(t) {
    var c = ctx2d;
    var tt = t - born;
    var px = swingScale(t);
    var steps = Math.max(120, Math.round((x1 - x0) / 2));
    // each loud harmonic's own shape, in its bell colour
    if (settings.parts === 'show') {
      var m = STRINGS[settings.string];
      var loudest = 0;
      for (var k = 0; k < BARS; k++) { loudest = Math.max(loudest, loudness(k, sizeNow(k, t))); }
      for (var j = 0; j < BARS; j++) {
        var a = sizeNow(j, t);
        var share = loudest > 0 ? loudness(j, a) / loudest : 0;
        if (share < 0.06 || Math.abs(a) < 0.004) { continue; }
        var phase = Math.cos(2 * Math.PI * (j + 1) * SLOW * tt);
        c.strokeStyle = harmonicNote(m, j + 1).color;
        c.globalAlpha = Math.min(0.7, 0.2 + 0.5 * share);
        c.lineWidth = 1.75;
        c.beginPath();
        for (var i = 0; i <= steps; i++) {
          var s = i / steps;
          var y = midY - px * a * phase * Math.sin((j + 1) * Math.PI * s);
          if (i === 0) { c.moveTo(xOf(s), y); } else { c.lineTo(xOf(s), y); }
        }
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    // the string itself, all harmonics together
    c.strokeStyle = '#fbf6ea';
    c.lineWidth = Math.max(4.5, Math.min(7, H * 0.035));
    c.lineCap = 'round';
    c.shadowColor = 'rgba(0,0,0,0.35)';
    c.shadowBlur = 3;
    c.beginPath();
    for (var q = 0; q <= steps; q++) {
      var sq = q / steps;
      var yq = midY - px * shape(sq, t, tt);
      if (q === 0) { c.moveTo(xOf(sq), yq); } else { c.lineTo(xOf(sq), yq); }
    }
    c.stroke();
    c.shadowBlur = 0;
    // where the last pluck was, for a moment
    var since = t - pluckFlash;
    if (pluckAt != null && since < 0.6) {
      c.globalAlpha = 1 - since / 0.6;
      c.fillStyle = '#f5b51f';
      c.beginPath();
      c.arc(xOf(pluckAt), midY - px * shape(pluckAt, t, tt), 9 + 14 * since, 0, 2 * Math.PI);
      c.fill();
      c.globalAlpha = 1;
    }
    // the finger
    if (finger != null) {
      var fx = xOf(finger);
      c.fillStyle = 'rgba(244, 196, 160, 0.92)';
      c.strokeStyle = '#a86b4a';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(fx, midY - 8, 9, 15, 0, 0, 2 * Math.PI);
      c.fill();
      c.stroke();
    }
  }

  /* ---------- The bars ---------- */

  var bars = [];

  /* The frets where harmonics 2 to 6 ring, each in its harmonic's colour:
     fret 12 for harmonic 2, frets 7 and 19 for harmonic 3, and so on. */
  var MARKS = [], markAt = {};
  function buildMarks() {
    var m = STRINGS[settings.string];
    MARKS = [];
    markAt = {};
    for (var n = 2; n <= 6; n++) {
      fretsFor(n).forEach(function (k) {
        var mark = { n: n, fret: k, color: harmonicNote(m, n).color };
        MARKS.push(mark);
        markAt[k] = mark;
      });
    }
  }

  function buildBars() {
    buildMarks();
    barsBox.innerHTML = '';
    bars = [];
    var m = STRINGS[settings.string];
    for (var n = 1; n <= BARS; n++) {
      var h = harmonicNote(m, n);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'hv-bar';
      b.style.setProperty('--hv', h.color);
      b.style.setProperty('--hv-ink', letterOn(h.color));
      var off = Math.abs(h.cents) >= 15 ? (h.cents > 0 ? '+' : '−') + Math.abs(h.cents) + '¢' : '';
      var iv = interval(n);
      b.style.gridRow = '1';
      b.setAttribute('aria-label', 'Harmonic ' + n + ', ' + h.name + h.octave + ', ' + iv.words +
        (off ? ', ' + off : '') + '. Tap to hear it alone.');
      b.innerHTML = '<span class="hv-num">' + n + '</span>' +
        '<span class="hv-well"><span class="hv-fill"></span></span>' +
        '<span class="hv-name">' + h.name + '<sub>' + h.octave + '</sub></span>' +
        '<span class="hv-step">' + iv.short + '</span>' +
        '<span class="hv-off">' + off + '</span>';
      (function (n, b) {
        b.addEventListener('click', function () {
          soundOne(n);
          b.classList.add('is-ringing');
          setTimeout(function () { b.classList.remove('is-ringing'); }, 700);
        });
      })(n, b);
      barsBox.appendChild(b);
      bars.push(b.querySelector('.hv-fill'));
    }
    /* A band under the bars for each octave above the open string, so
       harmonics 2 and 3 sit under "1 octave up", 4 to 7 under "2 octaves
       up", and so on. The +5th and the like on each bar count from the
       start of its band. */
    var start = 1;
    while (start <= BARS) {
      var oct = interval(start).octaves;
      var end = Math.min(BARS, 2 * start - 1);
      var band = document.createElement('span');
      band.className = 'hv-band hv-band-' + oct;
      band.style.gridRow = '2';
      band.style.gridColumn = start + ' / ' + (end + 1);
      band.textContent = oct === 0 ? 'Open' : oct + (oct === 1 ? ' octave up' : ' octaves up');
      barsBox.appendChild(band);
      start *= 2;
    }
    /* Under the bands, the frets to press for each harmonic, drawn as the
       fretboard's circles. Tapping one plucks the string and touches that
       fret. */
    var caption = document.createElement('span');
    caption.className = 'hv-caption';
    caption.style.gridRow = '3';
    caption.style.gridColumn = '1 / ' + (BARS + 1);
    caption.textContent = 'Press this fret to hear the harmonic:';
    barsBox.appendChild(caption);
    for (var h = 1; h <= BARS; h++) {
      var cell = document.createElement('span');
      cell.className = 'hv-frets';
      cell.style.gridRow = '4';
      cell.style.gridColumn = String(h);
      var frets = h === 1 ? [0] : fretsFor(h);
      frets.forEach(function (k) {
        var f = document.createElement('button');
        f.type = 'button';
        f.className = 'hv-fret' + (k === 0 ? ' is-open' : '');
        f.textContent = k === 0 ? 'Open' : String(k);
        f.setAttribute('aria-label', k === 0 ? 'Pluck the open string' : 'Pluck and touch fret ' + k);
        f.addEventListener('click', function () { playFret(k); });
        cell.appendChild(f);
      });
      barsBox.appendChild(cell);
    }
  }

  /* Plucks the string with a finger on fret k for a moment, or open. */
  function playFret(k) {
    clearTimeout(liftTimer);
    setFinger(k ? touchNear(k) : null);
    pluck(DEFAULT_PLUCK);
    if (k) {
      liftTimer = setTimeout(function () { if (fingerPointer == null) { setFinger(null); } }, 400);
    }
  }

  /* Bars on a scale of loudness in decibels, 48 dB from empty to full, so
     a quiet harmonic still shows. */
  function drawBars(t) {
    for (var k = 0; k < bars.length; k++) {
      var l = loudness(k, sizeNow(k, t)) / (LEVEL * 0.9);
      var db = l > 0 ? 20 * Math.log(l) / Math.LN10 : -99;
      var h = Math.max(0, Math.min(1, (db + 48) / 48));
      bars[k].style.height = (h * 100).toFixed(1) + '%';
    }
  }

  /* The note heard: the lowest harmonic that is still loud. */
  var lastStatus = '';
  function drawStatus(t) {
    var m = STRINGS[settings.string];
    var total = 0, low = -1, loudest = 0;
    for (var k = 0; k < N; k++) {
      var l = loudness(k, sizeNow(k, t));
      total += l;
      loudest = Math.max(loudest, l);
    }
    for (var j = 0; j < N; j++) {
      if (loudness(j, sizeNow(j, t)) > 0.5 * loudest) { low = j; break; }
    }
    var text;
    if (total < LEVEL * 0.006 || low < 0) {
      text = born > 0 && muted ? 'Muted.' : born > 0 && finger != null ? 'The finger stopped the string.' :
        'Tap the string anywhere, or press Pluck, to pluck it.';
    } else {
      var h = harmonicNote(m, low + 1);
      text = 'Ringing: <b style="background:' + h.color + ';color:' + letterOn(h.color) + '">' +
        h.name + '<sub>' + h.octave + '</sub></b>' +
        (low === 0 ? ', the open string' : ', harmonic ' + (low + 1) + ', ' + interval(low + 1).words);
    }
    if (text !== lastStatus) {
      status.innerHTML = text;
      lastStatus = text;
    }
  }

  function frame() {
    var t = now();
    // a scrollbar or a turned phone can change the width without a resize event
    if (Math.abs(canvas.getBoundingClientRect().width - W) > 0.5) { layout(); }
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx2d.clearRect(0, 0, W, H);
    drawBoard();
    drawString(t);
    drawBars(t);
    drawStatus(t);
    requestAnimationFrame(frame);
  }

  /* ---------- The graphs further down the page ---------- */

  var SVGNS = 'http://www.w3.org/2000/svg';

  function chipSvg(x, y, h, size) {
    var w = size * 1.9 + (h.name.length > 1 ? size * 0.6 : 0);
    return '<rect x="' + (x - w / 2) + '" y="' + (y - size * 0.8) + '" width="' + w + '" height="' + (size * 1.3) +
      '" rx="' + (size * 0.35) + '" fill="' + h.color + '"/>' +
      '<text x="' + x + '" y="' + (y + size * 0.15) + '" text-anchor="middle" font-size="' + size +
      '" font-weight="800" fill="' + letterOn(h.color) + '">' + h.name + '</text>';
  }

  /* The frequencies in one pluck at Pluck's spot, each as tall as its bar
     would be. With `after`, the same pluck that long after a finger
     touches at `q`: a harmonic it stopped is drawn as a grey dashed line
     where it was. */
  function spectrumSvg(q, after) {
    var m = STRINGS[settings.string], f1 = hertz(m);
    var sizes = pluckSizes(DEFAULT_PLUCK);
    var W = 600, left = 30, right = 585, base = 170, top = 38;
    var out = '';
    var xOfF = function (f) { return left + (f / (12.6 * f1)) * (right - left); };
    var heightOf = function (k, a) {
      var l = loudness(k, a) / (LEVEL * 0.9);
      var db = l > 0 ? 20 * Math.log(l) / Math.LN10 : -99;
      return Math.max(0, Math.min(1, (db + 48) / 48)) * (base - top);
    };
    out += '<line x1="' + left + '" y1="' + base + '" x2="' + right + '" y2="' + base + '" stroke="#6b4a2b" stroke-width="2"/>';
    out += '<text x="' + left + '" y="20" font-size="15" fill="#6b4a2b">↑ louder</text>';
    for (var k = 0; k < BARS; k++) {
      var n = k + 1, x = xOfF(n * f1), h = harmonicNote(m, n);
      var before = heightOf(k, sizes[k]);
      var a = q == null ? sizes[k] : sizes[k] * Math.exp(-fadeRate(n, q) * after);
      var hgt = heightOf(k, a);
      if (q != null && hgt < 0.15 * before) {
        out += '<line x1="' + x + '" y1="' + base + '" x2="' + x + '" y2="' + (base - before) +
          '" stroke="#b9a58a" stroke-width="3" stroke-dasharray="5 5"/>';
        out += '<circle cx="' + x + '" cy="' + (base - before) + '" r="5" fill="none" stroke="#b9a58a" stroke-width="2"/>';
      } else {
        out += '<line x1="' + x + '" y1="' + base + '" x2="' + x + '" y2="' + (base - hgt) +
          '" stroke="' + h.color + '" stroke-width="8" stroke-linecap="round"/>';
        out += chipSvg(x, base - hgt - 14, h, 14);
      }
      out += '<text x="' + x + '" y="' + (base + 21) + '" text-anchor="middle" font-size="17" font-weight="700" fill="#3b2314">' +
        Math.round(n * f1) + '</text>';
    }
    out += '<text x="' + ((left + right) / 2) + '" y="' + (base + 44) + '" text-anchor="middle" font-size="15" fill="#6b4a2b">' +
      'vibrations a second (hertz)</text>';
    return '<svg viewBox="0 0 ' + W + ' 222" role="img" aria-label="The frequencies in a pluck">' + out + '</svg>';
  }

  /* Harmonic n's shape along the string, at its widest swing up and down,
     with its still points as white dots. */
  function shapeSvg(n, color) {
    var W = 300, x0s = 8, x1s = 292, mid = 40, amp = 27;
    var xs = function (u) { return x0s + u * (x1s - x0s); };
    var out = '<rect x="' + x0s + '" y="6" width="' + (xs(FRETBOARD_END) - x0s) + '" height="68" fill="#6b4226" opacity="0.13"/>';
    for (var k = 1; k <= FRETS; k++) {
      var fx = xs(fretAt(k)).toFixed(1);
      out += '<line x1="' + fx + '" y1="6" x2="' + fx + '" y2="74" stroke="#b9a58a" stroke-width="0.8"/>';
    }
    var up = '', down = '';
    for (var i = 0; i <= 120; i++) {
      var u = i / 120, y = amp * Math.sin(n * Math.PI * u);
      up += (i ? 'L' : 'M') + xs(u).toFixed(1) + ' ' + (mid - y).toFixed(1);
      down += (i ? 'L' : 'M') + xs(u).toFixed(1) + ' ' + (mid + y).toFixed(1);
    }
    // a faint dark edge, so a yellow harmonic shows on the light card
    out += '<path d="' + up + '" fill="none" stroke="#3b2314" stroke-width="4.5" opacity="0.25"/>';
    out += '<path d="' + up + '" fill="none" stroke="' + color + '" stroke-width="3"/>';
    out += '<path d="' + down + '" fill="none" stroke="' + color + '" stroke-width="3" opacity="0.45"/>';
    out += '<line x1="' + x0s + '" y1="' + mid + '" x2="' + x1s + '" y2="' + mid + '" stroke="#6b4a2b" stroke-width="1" stroke-dasharray="3 3"/>';
    for (var j = 0; j <= n; j++) {
      out += '<circle cx="' + xs(j / n).toFixed(1) + '" cy="' + mid + '" r="4.5" fill="#fff" stroke="#3b2314" stroke-width="1.5"/>';
    }
    return '<svg viewBox="0 0 ' + W + ' 80" aria-hidden="true">' + out + '</svg>';
  }

  /* The frets where harmonic n is still, in order along the string. */
  function stillFrets(n) {
    var list = [];
    for (var k = 1; k <= FRETS; k++) {
      if (Math.abs(Math.sin(n * Math.PI * touchNear(k))) < 1e-6) { list.push(k); }
    }
    return list;
  }

  function joinAnd(list) {
    if (list.length < 2) { return list.join(''); }
    return list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
  }

  function buildGraphs() {
    var open = document.getElementById('hv-spectrum-open');
    var touched = document.getElementById('hv-spectrum-12');
    var shapes = document.getElementById('hv-shapes');
    if (open) { open.innerHTML = spectrumSvg(null, 0); }
    if (touched) { touched.innerHTML = spectrumSvg(0.5, 0.3); }
    if (!shapes) { return; }
    var m = STRINGS[settings.string], f1 = hertz(m), html = '';
    for (var n = 1; n <= BARS; n++) {
      var h = harmonicNote(m, n), still = stillFrets(n);
      html += '<figure class="hv-shape">' +
        '<figcaption><b>Harmonic ' + n + '</b> <span class="hv-chip" style="background:' + h.color + ';color:' + letterOn(h.color) + '">' +
        h.name + '<sub>' + h.octave + '</sub></span> ' + Math.round(n * f1) + ' Hz</figcaption>' +
        shapeSvg(n, h.color) +
        '<p>' + n + (n === 1 ? ' hump' : ' humps') + '; ' +
        (n === 1 ? 'still only at the two ends' :
          still.length ? 'still over fret' + (still.length > 1 ? 's ' : ' ') + joinAnd(still) : 'no still point over a fret') +
        '</p></figure>';
    }
    shapes.innerHTML = html;
  }

  /* ---------- Taps ---------- */

  /* A touch counts as the fret wire on the bridge side of its space, as a
     guitarist counts frets, so a dot counts as its fret; a touch just past
     a wire counts as that wire. */
  function fingerAt(s) {
    if (settings.snap === 'anywhere') { return Math.max(0.005, Math.min(FRETBOARD_END, s)); }
    var k = 1;
    while (k < FRETS && fretAt(k) < s) { k++; }
    // the first quarter of a space, just past a wire, still counts as that wire
    var into = (s - fretAt(k - 1)) / (fretAt(k) - fretAt(k - 1));
    if (into < 0.25 && k > 1) { k--; }
    return touchNear(k);
  }

  /* A quick tap on the fretboard still touches the string for a quarter
     of a second, about as long as a guitarist's touch, so it stills the
     harmonics it should. */
  var MIN_TOUCH = 0.25;
  var fingerPointer = null, fingerDown = 0, liftTimer = null;

  /* Whether the string has gone quiet, or was never plucked: the same
     test the status line uses. */
  function quiet(t) {
    var total = 0;
    for (var k = 0; k < N; k++) { total += loudness(k, sizeNow(k, t)); }
    return total < LEVEL * 0.006;
  }

  /* A touch on a quiet string plucks it right there; on a ringing string
     it is a finger. */
  canvas.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    var box = canvas.getBoundingClientRect();
    if (Math.abs(box.width - W) > 0.5) { layout(); }
    var s = shareOf(e.clientX - box.left);
    if (s > FRETBOARD_END || (s >= 0 && quiet(now()))) {
      getAudio();
      pluck(Math.max(0.02, Math.min(0.97, s)));
      return;
    }
    if (s < 0) { return; }
    getAudio();
    fingerPointer = e.pointerId;
    fingerDown = now();
    clearTimeout(liftTimer);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not offered */ }
    setFinger(fingerAt(s));
  });
  canvas.addEventListener('pointermove', function (e) {
    if (e.pointerId !== fingerPointer) { return; }
    var box = canvas.getBoundingClientRect();
    var s = shareOf(e.clientX - box.left);
    setFinger(fingerAt(Math.min(s, FRETBOARD_END)));
  });
  function lift(e) {
    if (e.pointerId !== fingerPointer) { return; }
    fingerPointer = null;
    var wait = MIN_TOUCH - (now() - fingerDown);
    if (wait > 0) {
      liftTimer = setTimeout(function () { if (fingerPointer == null) { setFinger(null); } }, wait * 1000);
    } else {
      setFinger(null);
    }
  }
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);

  pluckButton.addEventListener('click', function () { pluck(DEFAULT_PLUCK); });
  muteButton.addEventListener('click', mute);
  document.addEventListener('keydown', function (e) {
    if (e.code === 'Space' && !e.repeat && !/^(INPUT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) {
      e.preventDefault();
      pluck(DEFAULT_PLUCK);
    }
  });

  /* ---------- Settings ---------- */

  function showSettings() {
    if (!options) { return; }
    options.querySelectorAll('[data-string]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.string === settings.string));
    });
    options.querySelectorAll('[data-note]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.note) === STRINGS[settings.string] % 12));
    });
    options.querySelectorAll('[data-snap]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.snap === settings.snap));
    });
    options.querySelectorAll('[data-parts]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.parts === settings.parts));
    });
    options.querySelectorAll('[data-sound]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.sound === settings.sound));
    });
  }

  if (options) {
    options.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { return; }
      if (b.dataset.string || b.dataset.note) {
        settings.string = b.dataset.string || stringFor(Number(b.dataset.note), settings.string);
        if (audio) { stopVoices(audio, audio.ctx.currentTime); }
        for (var k = 0; k < N; k++) { size[k] = 0; }
        born = 0;
        buildBars();
        buildGraphs();
      } else if (b.dataset.snap) {
        settings.snap = b.dataset.snap;
      } else if (b.dataset.parts) {
        settings.parts = b.dataset.parts;
      } else if (b.dataset.sound) {
        settings.sound = b.dataset.sound;
        if (audio) { audio.master.gain.setTargetAtTime(settings.sound === 'on' ? 1 : 0, audio.ctx.currentTime, 0.02); }
      } else {
        return;
      }
      save();
      showSettings();
    });
  }

  /* The string goes quiet when the page is hidden, as the sound does. */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      for (var k = 0; k < N; k++) { size[k] = 0; }
      voices = null;
    }
  });

  window.addEventListener('resize', layout);
  layout();
  buildBars();
  showSettings();
  // the graphs sit further down the page than this script
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildGraphs);
  } else {
    buildGraphs();
  }
  requestAnimationFrame(frame);
})();

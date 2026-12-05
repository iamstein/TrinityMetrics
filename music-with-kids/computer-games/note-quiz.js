/* Note Quiz: a whole note sits on a treble or bass staff, and the child names
   it before the clock runs out. The rules are in the pure functions at the
   top, which load in Node without a browser; the rest draws the staff and
   handles input. */
(function () {
  'use strict';

  var SHOW_ANSWER_AFTER = 3; // wrong tries on one note before its button glows
  var LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  var SOLFEGE = ['do', 're', 'mi', 'fa', 'so', 'la', 'ti'];
  /* The same colours as the bells in Pitch Quiz. */
  var COLORS = ['#e0352b', '#f08c25', '#f2d91c', '#8cc63f', '#1fa39a', '#6c4fb5', '#e0679f'];

  /* A note is a step count from C0: seven steps to the octave, so C4, middle
     C, is 28. Each clef names the note on its bottom line, the lowest and
     highest notes it can draw (three ledger lines past the staff either
     way), and the range each preset sets. */
  function step(letter, octave) { return 7 * octave + LETTERS.indexOf(letter); }

  var CLEFS = {
    treble: { bottom: step('E', 4),
              limits: [step('F', 3), step('E', 6)],
              staff: [step('E', 4), step('F', 5)],
              one: [step('C', 4), step('A', 5)],
              ledger: [step('A', 3), step('C', 6)] },
    bass:   { bottom: step('G', 2),
              limits: [step('A', 1), step('G', 4)],
              staff: [step('G', 2), step('A', 3)],
              one: [step('E', 2), step('C', 4)],
              ledger: [step('C', 2), step('E', 4)] }
  };
  /* The presets: notes on the staff only, out to one ledger line either
     way, or out to two. */
  var PRESETS = ['staff', 'one', 'ledger'];

  /* The ranges a preset sets, one [lowest, highest] per clef. */
  function presetRanges(preset) {
    return { treble: CLEFS.treble[preset].slice(), bass: CLEFS.bass[preset].slice() };
  }

  /* The preset whose ranges match the clefs in play, or '' for none. */
  function presetOf(ranges, clefs) {
    for (var i = 0; i < PRESETS.length; i++) {
      var p = PRESETS[i];
      if (clefs.every(function (c) {
        return ranges[c][0] === CLEFS[c][p][0] && ranges[c][1] === CLEFS[c][p][1];
      })) { return p; }
    }
    return '';
  }

  /* Moves one end of a clef's range by one note, keeping the lowest note no
     higher than the highest and both within the clef's limits. end is 0 for
     the lowest and 1 for the highest; by is +1 or -1. */
  function moveRange(ranges, clef, end, by) {
    var r = ranges[clef].slice();
    var lim = CLEFS[clef].limits;
    r[end] += by;
    if (r[end] < lim[0] || r[end] > lim[1] || r[0] > r[1]) { return ranges; }
    var out = { treble: ranges.treble.slice(), bass: ranges.bass.slice() };
    out[clef] = r;
    return out;
  }

  function nameOf(s) { return LETTERS[s % 7] + Math.floor(s / 7); }
  function letterOf(s) { return s % 7; }

  /* The next note: a clef drawn from settings.clefs and a step in that
     clef's range, never the same clef and step as the note before, unless
     the range holds only that one note. */
  function nextNote(settings, prev, rng) {
    rng = rng || Math.random;
    for (var t = 0; t < 50; t++) {
      var clef = settings.clefs[Math.floor(rng() * settings.clefs.length)];
      var r = settings.ranges[clef];
      var s = r[0] + Math.floor(rng() * (r[1] - r[0] + 1));
      if (!prev || prev.clef !== clef || prev.step !== s) {
        return { clef: clef, step: s };
      }
    }
    return { clef: clef, step: s };
  }

  /* Where a note sits: its offset in half staff-spaces above the bottom line,
     and the ledger lines it needs, as offsets of the same kind. Lines sit at
     even offsets; 0 to 8 are the staff. */
  function placement(note) {
    var off = note.step - CLEFS[note.clef].bottom;
    var ledgers = [];
    var i;
    for (i = -2; i >= off; i -= 2) { ledgers.push(i); }
    for (i = 10; i <= off; i += 2) { ledgers.push(i); }
    return { offset: off, ledgers: ledgers };
  }

  /* Missed notes, one entry per clef and step, most missed first. Each
     entry lists the first letter pressed every time that note was missed. */
  function groupMissed(missed) {
    var groups = {};
    var order = [];
    missed.forEach(function (m) {
      var k = m.note.clef + m.note.step;
      if (!groups[k]) { groups[k] = { note: m.note, said: [] }; order.push(k); }
      groups[k].said.push(m.said);
    });
    return order.map(function (k) { return groups[k]; })
      .sort(function (a, b) { return b.said.length - a.said.length; });
  }

  /* One star for a right answer on the first try, and none after a wrong
     one. */
  function starsFor(wrongTries) {
    return wrongTries === 0 ? 1 : 0;
  }

  function formatStars(n) {
    var whole = Math.floor(n);
    var half = n - whole >= 0.5;
    if (!half) { return String(whole); }
    return (whole ? whole : '') + '½';
  }

  var api = { LETTERS: LETTERS, CLEFS: CLEFS, step: step, nameOf: nameOf, letterOf: letterOf,
              presetRanges: presetRanges, presetOf: presetOf, moveRange: moveRange,
              nextNote: nextNote, placement: placement, groupMissed: groupMissed, starsFor: starsFor,
              formatStars: formatStars };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    return;
  }

  /* ---- The page ---- */

  var root = document.getElementById('nq-game');
  var opts = document.getElementById('nq-options');
  if (!root || !opts) { return; }

  /* seconds: the length of a game, or 0 for no clock, when the game runs
     until Stop is pressed. */
  var settings = { clefs: ['treble'], ranges: presetRanges('one'), seconds: 60 };
  var state;
  var timer = null;
  var PRAISE = ['Yes!', 'Nice!', 'You got it!', 'Great!', 'Right!', 'Super!'];

  var el = {
    clock: root.querySelector('.nq-clock'),
    score: root.querySelector('.nq-score'),
    best: root.querySelector('.nq-best'),
    stars: root.querySelector('.nq-stars'),
    staff: root.querySelector('.nq-staff'),
    status: root.querySelector('.nq-status'),
    keys: root.querySelector('.nq-keys'),
    review: root.querySelector('.nq-review'),
    start: root.querySelector('.nq-start'),
    stop: root.querySelector('.nq-stop'),
    ranges: opts.querySelector('.nq-ranges')
  };

  /* The staff, in SVG units: lines 12 apart, the bottom line at y = 92,
     with room for three ledger lines above and below. */
  var GAP = 12, BOTTOM = 92, NOTE_X = 150, HEIGHT = 140;

  function yOf(offset) { return BOTTOM - offset * GAP / 2; }

  /* An oval as an SVG path: centre (cx, cy), half-width rx, half-height ry,
     turned by deg degrees. */
  function ovalPath(cx, cy, rx, ry, deg) {
    var t = deg * Math.PI / 180;
    var dx = rx * Math.cos(t), dy = rx * Math.sin(t);
    var a = ' A ' + rx + ' ' + ry + ' ' + deg + ' 1 0 ';
    return 'M ' + (cx + dx) + ' ' + (cy + dy) + a + (cx - dx) + ' ' + (cy - dy) +
      a + (cx + dx) + ' ' + (cy + dy) + ' Z';
  }

  function staffSvg(note) {
    var html = '<svg viewBox="0 0 240 ' + HEIGHT + '" aria-hidden="true">';
    for (var i = 0; i < 5; i++) {
      var y = yOf(2 * i);
      html += '<line x1="8" x2="232" y1="' + y + '" y2="' + y + '" stroke="#222" stroke-width="1.4"/>';
    }
    var clef = note ? note.clef : settings.clefs[0];
    /* The treble clef curls round the G line, the second from the bottom;
       the bass clef's dots sit either side of the F line, the second from
       the top. */
    html += clef === 'treble'
      ? '<text class="nq-clef" x="12" y="' + yOf(-1.5) + '" font-size="115">𝄞</text>'
      : '<text class="nq-clef" x="12" y="' + yOf(1.5) + '" font-size="62">𝄢</text>';
    if (note) {
      var p = placement(note);
      p.ledgers.forEach(function (l) {
        var y = yOf(l);
        html += '<line x1="' + (NOTE_X - 15) + '" x2="' + (NOTE_X + 15) + '" y1="' + y +
          '" y2="' + y + '" stroke="#222" stroke-width="1.4"/>';
      });
      var cy = yOf(p.offset);
      /* A whole note: a filled oval with a tilted oval cut out of it, drawn
         as one shape whose inner outline leaves a real hole (the evenodd
         fill rule), so a staff or ledger line through the note shows in the
         middle, as it does in printed music. */
      html += '<path fill="#111" fill-rule="evenodd" d="' + ovalPath(NOTE_X, cy, 9.8, 6.6, 0) +
        ' ' + ovalPath(NOTE_X, cy, 5.6, 3.7, -55) + '"/>';
    }
    return html + '</svg>';
  }

  function drawKeys() {
    var html = '';
    LETTERS.forEach(function (l, i) {
      html += '<button type="button" data-letter="' + i + '" style="--nq-key:' + COLORS[i] +
        '" aria-label="' + l + ', ' + SOLFEGE[i] + ', ' + (i + 1) + '">' + l +
        '<span class="nq-num" aria-hidden="true">' + (i + 1) + '</span></button>';
    });
    el.keys.innerHTML = html;
  }

  /* The best score is kept for each mix of clefs, ranges and time. A game
     with no clock has no best, since its length is up to the player. */
  function bestKey() {
    return 'note-quiz-best:' + settings.clefs.slice().sort().map(function (c) {
      return c + '=' + settings.ranges[c].join('-');
    }).join('+') + ':' + settings.seconds;
  }

  function readBest() {
    if (!settings.seconds) { return 0; }
    try { return Number(localStorage.getItem(bestKey())) || 0; } catch (e) { return 0; }
  }

  function writeBest(n) {
    if (!settings.seconds) { return; }
    try { localStorage.setItem(bestKey(), String(n)); } catch (e) { /* private mode */ }
  }

  function clockText(s) {
    return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
  }

  /* Ready to start: the staff is empty and the clock shows the full time,
     or 0:00 for a game with no clock. */
  function reset() {
    stopClock();
    state = { running: false, done: false, left: settings.seconds, used: 0, note: null,
              wrong: 0, tried: [], marks: [], missed: [] };
    el.start.textContent = 'Start';
    el.start.hidden = false;
    el.stop.hidden = true;
    say(settings.seconds ? 'Press Start, then name each note as fast as you can.'
                         : 'Press Start, then name each note. Press Stop to finish.');
    draw();
  }

  /* A timed game counts down to 0:00 and ends there. A game with no clock
     counts up, and ends when Stop is pressed. */
  function start() {
    reset();
    state.running = true;
    state.note = nextNote(settings, null);
    el.start.hidden = true;
    el.stop.hidden = !!settings.seconds;
    say('What note is this?');
    var began = Date.now();
    timer = setInterval(function () {
      state.used = Math.floor((Date.now() - began) / 1000);
      state.left = Math.max(0, settings.seconds - Math.floor((Date.now() - began) / 1000));
      if (settings.seconds && Date.now() - began >= settings.seconds * 1000) { finish(); }
      else { drawClock(); }
    }, 200);
    draw();
  }

  function stopClock() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  function finish() {
    stopClock();
    state.running = false;
    state.done = true;
    state.note = null;
    var t = total();
    var best = readBest();
    var beat = t > best;
    if (beat) { writeBest(t); }
    el.stop.hidden = true;
    say((settings.seconds ? 'Time! ' : 'Done! ') + formatStars(t) + ' star' + (t === 1 ? '' : 's') + ' from ' +
        state.marks.length + ' note' + (state.marks.length === 1 ? '' : 's') + '.' +
        (beat && best > 0 ? ' A new best!' : ''));
    el.start.textContent = 'Play again';
    el.start.hidden = false;
    draw();
  }

  function total() {
    return state.marks.reduce(function (a, b) { return a + b; }, 0);
  }

  function drawClock() {
    el.clock.textContent = clockText(settings.seconds ? state.left : state.used);
    el.clock.classList.toggle('is-low', !!settings.seconds && state.running && state.left <= 10);
  }

  /* One row per clef in play: the lowest and highest note, each with a
     button to move it down a note and one to move it up. */
  function drawRanges() {
    var html = '';
    settings.clefs.forEach(function (c) {
      var r = settings.ranges[c];
      var lim = CLEFS[c].limits;
      var stepper = function (end) {
        return '<span class="nq-step">' +
          '<button type="button" data-move="' + c + ':' + end + ':-1" aria-label="' +
          (end ? 'Highest' : 'Lowest') + ' ' + c + ' note down"' +
          (r[end] - 1 < (end ? r[0] : lim[0]) ? ' disabled' : '') + '>−</button>' +
          '<span class="nq-end">' + nameOf(r[end]) + '</span>' +
          '<button type="button" data-move="' + c + ':' + end + ':1" aria-label="' +
          (end ? 'Highest' : 'Lowest') + ' ' + c + ' note up"' +
          (r[end] + 1 > (end ? lim[1] : r[1]) ? ' disabled' : '') + '>+</button></span>';
      };
      html += '<div class="nq-row" role="group" aria-label="' + c + ' range">' +
        '<span class="nq-label">' + (c === 'treble' ? 'Treble' : 'Bass') + '</span>' +
        stepper(0) + '<span class="nq-to">to</span>' + stepper(1) + '</div>';
    });
    el.ranges.innerHTML = html;
    pick('range', presetOf(settings.ranges, settings.clefs));
  }

  function draw() {
    drawClock();
    var t = total();
    el.score.textContent = '★ ' + formatStars(t);
    var best = readBest();
    el.best.textContent = best ? 'Best ' + formatStars(best) : '';
    var html = '';
    state.marks.forEach(function (m) {
      html += '<span class="nq-slot' + (m === 1 ? ' is-full' : '') + '">★</span>';
    });
    el.stars.innerHTML = html;
    el.staff.innerHTML = staffSvg(state.note);
    el.staff.setAttribute('aria-label', state.note
      ? 'A whole note on the ' + state.note.clef + ' staff' : 'An empty staff');
    root.querySelectorAll('[data-letter]').forEach(function (b) {
      var i = Number(b.dataset.letter);
      b.disabled = !state.running;
      b.classList.toggle('is-tried', state.tried.indexOf(i) >= 0);
      b.classList.toggle('is-glowing', !!state.note && state.wrong >= SHOW_ANSWER_AFTER &&
        i === letterOf(state.note.step));
    });
    drawReview();
  }

  /* After the clock runs out: every note not named on the first try, once
     each, with the letter pressed if it was missed once and the count if
     more. */
  function drawReview() {
    el.review.hidden = !state.done;
    if (!state.done) { return; }
    if (!state.marks.length) { el.review.innerHTML = ''; return; }
    if (!state.missed.length) {
      el.review.innerHTML = '<p>Every note right on the first try!</p>';
      return;
    }
    var html = '<p>To practice:</p><ul>';
    groupMissed(state.missed).forEach(function (g) {
      html += '<li><span class="nq-fact">' + nameOf(g.note.step) + '</span> on the ' +
        g.note.clef + ' staff <span class="nq-said">' +
        (g.said.length === 1 ? 'you said ' + LETTERS[g.said[0]]
                             : 'missed ' + g.said.length + ' times') + '</span></li>';
    });
    el.review.innerHTML = html + '</ul>';
  }

  function say(text) { el.status.textContent = text; }

  function guess(i) {
    if (!state.running) { return; }
    var note = state.note;
    if (i === letterOf(note.step)) {
      var mark = starsFor(state.wrong);
      state.marks.push(mark);
      say(mark === 1 ? PRAISE[Math.floor(Math.random() * PRAISE.length)]
                     : 'You got it! No star for that one.');
      state.note = nextNote(settings, note);
      state.wrong = 0;
      state.tried = [];
      draw();
      el.staff.classList.remove('is-new');
      void el.staff.offsetWidth; // restart the animation
      el.staff.classList.add('is-new');
    } else {
      if (state.wrong === 0) { state.missed.push({ note: note, said: i }); }
      if (state.tried.indexOf(i) < 0) { state.tried.push(i); }
      state.wrong += 1;
      say(state.wrong >= SHOW_ANSWER_AFTER
        ? 'It’s ' + LETTERS[letterOf(note.step)] + '. Press the glowing letter.'
        : 'Not quite. Try again.');
      draw();
      el.staff.classList.remove('is-shaking');
      void el.staff.offsetWidth;
      el.staff.classList.add('is-shaking');
    }
  }

  /* Single-choice buttons: each group holds one pressed button. */
  function pick(group, value) {
    opts.querySelectorAll('[data-' + group + ']').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset[group] === value));
    });
  }

  function onClick(e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) { return; }
    if (b.dataset.letter !== undefined) { guess(Number(b.dataset.letter)); }
    else if (b === el.start) { start(); }
    else if (b === el.stop) { finish(); }
    else if (b.dataset.clef) {
      settings.clefs = b.dataset.clef === 'both' ? ['treble', 'bass'] : [b.dataset.clef];
      pick('clef', b.dataset.clef);
      drawRanges();
      reset();
    } else if (b.dataset.range) {
      settings.ranges = presetRanges(b.dataset.range);
      drawRanges();
      reset();
    } else if (b.dataset.move) {
      var m = b.dataset.move.split(':');
      settings.ranges = moveRange(settings.ranges, m[0], Number(m[1]), Number(m[2]));
      drawRanges();
      reset();
    } else if (b.dataset.seconds !== undefined) {
      settings.seconds = Number(b.dataset.seconds);
      pick('seconds', b.dataset.seconds);
      reset();
    }
  }

  root.addEventListener('click', onClick);
  opts.addEventListener('click', onClick);

  /* On a computer the letter keys answer, and so do the number keys, each
     note by its place in the scale of C: 1 for C (do) up to 7 for B (ti).
     Enter or the space bar starts. */
  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea, select')) { return; }
    if (e.metaKey || e.ctrlKey || e.altKey) { return; }
    var i = LETTERS.indexOf(e.key.toUpperCase());
    if (i >= 0 && e.key.length === 1) { guess(i); return; }
    if (/^[1-7]$/.test(e.key)) { guess(Number(e.key) - 1); return; }
    if ((e.key === 'Enter' || e.key === ' ') && !state.running) {
      if (e.target.closest && e.target.closest('button')) { return; }
      start();
      e.preventDefault();
    }
  });

  drawKeys();
  drawRanges();
  reset();
})();

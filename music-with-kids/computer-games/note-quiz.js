/* Note Quiz: a whole note sits on a treble or bass staff, and the child names
   it before the clock runs out. The rules are in the pure functions at the
   top, which load in Node without a browser; the rest draws the staff and
   handles input. */
(function () {
  'use strict';

  var SHOW_ANSWER_AFTER = 3; // wrong tries on one note before its button glows
  var LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  /* The same colours as the bells in Pitch Quiz. */
  var COLORS = ['#e0352b', '#f08c25', '#f2d91c', '#8cc63f', '#1fa39a', '#6c4fb5', '#e0679f'];

  /* A note is a step count from C0: seven steps to the octave, so C4, middle
     C, is 28. Each clef names the note on its bottom line and, for each
     range, the lowest and highest note drawn. */
  function step(letter, octave) { return 7 * octave + LETTERS.indexOf(letter); }

  var CLEFS = {
    treble: { bottom: step('E', 4),
              staff: [step('E', 4), step('F', 5)],
              ledger: [step('A', 3), step('C', 6)] },
    bass:   { bottom: step('G', 2),
              staff: [step('G', 2), step('A', 3)],
              ledger: [step('C', 2), step('E', 4)] }
  };

  function nameOf(s) { return LETTERS[s % 7] + Math.floor(s / 7); }
  function letterOf(s) { return s % 7; }

  /* The next note: a clef drawn from settings.clefs and a step in that
     clef's range, never the same clef and step as the note before. */
  function nextNote(settings, prev, rng) {
    rng = rng || Math.random;
    for (var t = 0; t < 50; t++) {
      var clef = settings.clefs[Math.floor(rng() * settings.clefs.length)];
      var r = CLEFS[clef][settings.range];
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

  function starsFor(wrongTries) {
    return wrongTries === 0 ? 1 : 0.5;
  }

  function formatStars(n) {
    var whole = Math.floor(n);
    var half = n - whole >= 0.5;
    if (!half) { return String(whole); }
    return (whole ? whole : '') + '½';
  }

  var api = { LETTERS: LETTERS, CLEFS: CLEFS, step: step, nameOf: nameOf, letterOf: letterOf,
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

  var settings = { clefs: ['treble'], range: 'staff', seconds: 60 };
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
    start: root.querySelector('.nq-start')
  };

  /* The staff, in SVG units: lines 12 apart, the bottom line at y = 92. */
  var GAP = 12, BOTTOM = 92, NOTE_X = 150;

  function yOf(offset) { return BOTTOM - offset * GAP / 2; }

  function staffSvg(note) {
    var html = '<svg viewBox="0 0 240 132" aria-hidden="true">';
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
      /* A whole note: a filled oval with a tilted oval cut out of it. */
      html += '<ellipse cx="' + NOTE_X + '" cy="' + cy + '" rx="9.5" ry="6.4" fill="#111"/>' +
        '<ellipse cx="' + NOTE_X + '" cy="' + cy + '" rx="4.4" ry="3.2" fill="#fff" ' +
        'transform="rotate(-50 ' + NOTE_X + ' ' + cy + ')"/>';
    }
    return html + '</svg>';
  }

  function drawKeys() {
    var html = '';
    LETTERS.forEach(function (l, i) {
      html += '<button type="button" data-letter="' + i + '" style="--nq-key:' + COLORS[i] +
        '">' + l + '</button>';
    });
    el.keys.innerHTML = html;
  }

  function bestKey() {
    return 'note-quiz-best:' + settings.clefs.slice().sort().join('+') + ':' +
      settings.range + ':' + settings.seconds;
  }

  function readBest() {
    try { return Number(localStorage.getItem(bestKey())) || 0; } catch (e) { return 0; }
  }

  function writeBest(n) {
    try { localStorage.setItem(bestKey(), String(n)); } catch (e) { /* private mode */ }
  }

  function clockText(s) {
    return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
  }

  /* Ready to start: the staff is empty and the clock shows the full time. */
  function reset() {
    stopClock();
    state = { running: false, done: false, left: settings.seconds, note: null,
              wrong: 0, tried: [], marks: [], missed: [] };
    el.start.textContent = 'Start';
    el.start.hidden = false;
    say('Press Start, then name each note as fast as you can.');
    draw();
  }

  function start() {
    reset();
    state.running = true;
    state.note = nextNote(settings, null);
    el.start.hidden = true;
    say('What note is this?');
    var ends = Date.now() + settings.seconds * 1000;
    timer = setInterval(function () {
      state.left = Math.max(0, Math.ceil((ends - Date.now()) / 1000));
      if (state.left === 0) { finish(); } else { drawClock(); }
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
    say('Time! ' + formatStars(t) + ' star' + (t === 1 ? '' : 's') + ' from ' +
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
    el.clock.textContent = clockText(state.left);
    el.clock.classList.toggle('is-low', state.running && state.left <= 10);
  }

  function draw() {
    drawClock();
    var t = total();
    el.score.textContent = '★ ' + formatStars(t);
    var best = readBest();
    el.best.textContent = best ? 'Best ' + formatStars(best) : '';
    var html = '';
    state.marks.forEach(function (m) {
      html += '<span class="nq-slot' + (m === 1 ? ' is-full' : ' is-half') + '">★</span>';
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
                     : 'You got it! Half a star for that one.');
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
    else if (b.dataset.clef) {
      settings.clefs = b.dataset.clef === 'both' ? ['treble', 'bass'] : [b.dataset.clef];
      pick('clef', b.dataset.clef);
      reset();
    } else if (b.dataset.range) {
      settings.range = b.dataset.range;
      pick('range', b.dataset.range);
      reset();
    } else if (b.dataset.seconds) {
      settings.seconds = Number(b.dataset.seconds);
      pick('seconds', b.dataset.seconds);
      reset();
    }
  }

  root.addEventListener('click', onClick);
  opts.addEventListener('click', onClick);

  /* On a computer the letter keys answer, and Enter or the space bar starts. */
  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea, select')) { return; }
    if (e.metaKey || e.ctrlKey || e.altKey) { return; }
    var i = LETTERS.indexOf(e.key.toUpperCase());
    if (i >= 0 && e.key.length === 1) { guess(i); return; }
    if ((e.key === 'Enter' || e.key === ' ') && !state.running) {
      if (e.target.closest && e.target.closest('button')) { return; }
      start();
      e.preventDefault();
    }
  });

  drawKeys();
  reset();
})();

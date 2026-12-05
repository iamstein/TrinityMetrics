/* Pitch Quiz: a bell rings one note, and the child picks its name from a row
   of bells. The rules are in the pure functions at the top, which load in
   Node without a browser; the rest draws the page, rings the bells and
   handles input. */
(function () {
  'use strict';

  var NOTES_PER_GAME = 30;
  var SHOW_ANSWER_AFTER = 3; // wrong tries on one note before its bell glows

  /* The twelve notes from C, as pitch classes 0 to 11, and 12 for the C at
     the top of the octave. Each bell carries the colour of its note, red for
     C round to pink for B, with each sharp between its neighbours. `word` is
     what the game calls a note where its name alone would be unclear. */
  var NOTES = [
    { name: 'C',  alt: '',   color: '#e0352b' },
    { name: 'C♯', alt: 'D♭', color: '#e8622a' },
    { name: 'D',  alt: '',   color: '#f08c25' },
    { name: 'D♯', alt: 'E♭', color: '#f5b51f' },
    { name: 'E',  alt: '',   color: '#f2d91c' },
    { name: 'F',  alt: '',   color: '#8cc63f' },
    { name: 'F♯', alt: 'G♭', color: '#3fae5a' },
    { name: 'G',  alt: '',   color: '#1fa39a' },
    { name: 'G♯', alt: 'A♭', color: '#2b7fc4' },
    { name: 'A',  alt: '',   color: '#6c4fb5' },
    { name: 'A♯', alt: 'B♭', color: '#a24bb0' },
    { name: 'B',  alt: '',   color: '#e0679f' },
    { name: 'C',  alt: '',   color: '#e0352b', word: 'high C' }
  ];

  function wordOf(pc) { return NOTES[pc].word || NOTES[pc].name; }

  var WHITE = [0, 2, 4, 5, 7, 9, 11, 12];
  var ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  var OCTAVES = [2, 3, 4, 5, 6];

  /* Each level sets which notes ring and in which octaves, and every level
     runs from C up to the C above. Octave 4 is the one starting at middle C,
     so its high C is C5. */
  var LEVELS = [
    { notes: [0, 7, 12],          octaves: [4] },
    { notes: [0, 4, 7, 12],       octaves: [4] },
    { notes: [0, 2, 4, 7, 9, 12], octaves: [4] },
    { notes: WHITE,           octaves: [4] },
    { notes: WHITE,           octaves: [3, 4, 5] },
    { notes: ALL,             octaves: [4] },
    { notes: ALL,             octaves: [3, 4, 5] },
    { notes: ALL,             octaves: [2, 3, 4, 5, 6] }
  ];

  /* MIDI numbering: middle C, C4, is 60, and A4 is 440 Hz. */
  function midiOf(pc, octave) { return 12 * (octave + 1) + pc; }
  function freqOf(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  function sameSet(a, b) {
    return a.length === b.length && a.every(function (x) { return b.indexOf(x) >= 0; });
  }

  /* The level whose notes and octaves match the settings, or 0 for none. */
  function levelOf(notes, octaves) {
    for (var i = 0; i < LEVELS.length; i++) {
      if (sameSet(LEVELS[i].notes, notes) && sameSet(LEVELS[i].octaves, octaves)) { return i + 1; }
    }
    return 0;
  }

  function shuffle(list, rng) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  /* A game of `length` notes. The notes are dealt from shuffled passes
     through the chosen ones, so each note comes up about equally often, and
     each note's octave is drawn at random. The same pitch never rings twice
     in a row: a repeat gets a new octave, or with one octave, swaps places
     with the next note in the pass. */
  function makeGame(notes, octaves, length, rng) {
    rng = rng || Math.random;
    var game = [];
    var pass = [];
    var drawOctave = function () { return octaves[Math.floor(rng() * octaves.length)]; };
    while (game.length < length) {
      if (!pass.length) { pass = shuffle(notes, rng); }
      var pc = pass.pop();
      var oct = drawOctave();
      var prev = game[game.length - 1];
      for (var t = 0; prev && midiOf(pc, oct) === prev.midi && t < 50; t++) {
        if (octaves.length > 1) {
          oct = drawOctave();
        } else if (pass.length) {
          var swap = pass.pop();
          pass.unshift(pc);
          pc = swap;
        } else {
          pass = shuffle(notes, rng);
          pc = pass.pop();
        }
      }
      game.push({ pc: pc, octave: oct, midi: midiOf(pc, oct) });
    }
    return game;
  }

  /* Whether a bell names the note. Over one octave, C and high C are
     different notes. Over several, the high C of one octave is the C of the
     next, so either C bell names any C. */
  function isRight(pc, note, octaves) {
    if (pc === note.pc) { return true; }
    return octaves.length > 1 && pc % 12 === 0 && note.pc % 12 === 0;
  }

  /* One star for a right answer on the first try, half a star after that,
     and none for a note skipped. */
  function starsFor(wrongTries, skipped) {
    if (skipped) { return 0; }
    return wrongTries === 0 ? 1 : 0.5;
  }

  function formatStars(n) {
    var whole = Math.floor(n);
    var half = n - whole >= 0.5;
    if (!half) { return String(whole); }
    return (whole ? whole : '') + '½';
  }

  /* For the end of a game: each note heard, how many times it rang, and how
     many of those were named on the first try. */
  function tally(game, marks) {
    var rows = {};
    game.forEach(function (n, i) {
      if (i >= marks.length) { return; }
      var r = rows[n.pc] || (rows[n.pc] = { pc: n.pc, rang: 0, first: 0 });
      r.rang += 1;
      if (marks[i] === 1) { r.first += 1; }
    });
    return Object.keys(rows).map(function (k) { return rows[k]; })
      .sort(function (a, b) { return a.pc - b.pc; });
  }

  var api = { NOTES: NOTES, LEVELS: LEVELS, OCTAVES: OCTAVES, midiOf: midiOf, freqOf: freqOf,
              levelOf: levelOf, makeGame: makeGame, isRight: isRight, starsFor: starsFor,
              wordOf: wordOf,
              formatStars: formatStars, tally: tally, shuffle: shuffle };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    return;
  }

  /* ---- The sound ---- */

  /* A bell made from sine waves. The note itself, its octave and the twelfth
     above it (three times the frequency) ring longest, as in a tuned
     handbell, so the pitch is clear. Three partials that are not whole
     multiples give the strike its clang and die away within half a second. */
  var PARTIALS = [
    { ratio: 1,    gain: 1.0,  decay: 2.4 },
    { ratio: 2,    gain: 0.3,  decay: 1.4 },
    { ratio: 3,    gain: 0.35, decay: 1.1 },
    { ratio: 4.17, gain: 0.12, decay: 0.45 },
    { ratio: 5.43, gain: 0.08, decay: 0.3 },
    { ratio: 6.79, gain: 0.05, decay: 0.2 }
  ];

  var audio = null;

  function getAudio() {
    if (!audio) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) { return null; }
      var ctx = new Ctx();
      var comp = ctx.createDynamicsCompressor();
      var master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(comp);
      comp.connect(ctx.destination);
      audio = { ctx: ctx, out: master };
    }
    if (audio.ctx.state === 'suspended') { audio.ctx.resume(); }
    return audio;
  }

  function ring(midi) {
    var a = getAudio();
    if (!a) { return; }
    var ctx = a.ctx;
    var f0 = freqOf(midi);
    var now = ctx.currentTime + 0.02;
    /* High bells ring shorter, as real ones do. */
    var shorten = Math.min(1, Math.pow(523 / f0, 0.35));
    /* Low notes lean on their upper partials, since a phone speaker plays
       little below 150 Hz. */
    var lowBoost = f0 < 150 ? 1.6 : 1;
    PARTIALS.forEach(function (p) {
      var f = f0 * p.ratio;
      if (f > 12000) { return; }
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      var peak = p.gain * (p.ratio > 1 ? lowBoost : 1) * 0.35;
      var decay = p.decay * shorten;
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(peak, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      osc.connect(g);
      g.connect(a.out);
      osc.start(now);
      osc.stop(now + decay + 0.05);
    });
  }

  /* ---- The page ---- */

  var root = document.getElementById('pq-game');
  var opts = document.getElementById('pq-options');
  if (!root || !opts) { return; }

  var START_LEVEL = 4; // the white keys, C to high C, around middle C
  var settings = { notes: LEVELS[START_LEVEL - 1].notes.slice(),
                   octaves: LEVELS[START_LEVEL - 1].octaves.slice() };
  var state;
  var PRAISE = ['Yes!', 'Nice!', 'You got it!', 'Great!', 'Right!', 'Super!'];

  var el = {
    stars: root.querySelector('.pq-stars'),
    count: root.querySelector('.pq-count'),
    tries: root.querySelector('.pq-tries'),
    mystery: root.querySelector('.pq-mystery'),
    listen: root.querySelector('.pq-listen'),
    skip: root.querySelector('.pq-skip'),
    bells: root.querySelector('.pq-bells'),
    status: root.querySelector('.pq-status'),
    review: root.querySelector('.pq-review'),
    again: root.querySelector('.pq-new'),
    noteButtons: opts.querySelector('.pq-note-buttons'),
    octaveButtons: opts.querySelector('.pq-octave-buttons'),
    levelButtons: opts.querySelector('.pq-level-buttons'),
    range: opts.querySelector('.pq-range')
  };

  /* A bell drawn in SVG: a knob on top that carries the note's name, a body
     in the note's colour, and a face. */
  function bellSvg(color, label, face) {
    var eyes = face
      ? '<circle cx="40" cy="58" r="3.5" fill="#3b2314"/><circle cx="60" cy="58" r="3.5" fill="#3b2314"/>' +
        '<path d="M41 70 Q50 79 59 70" stroke="#3b2314" stroke-width="3" fill="none" stroke-linecap="round"/>'
      : '';
    return '<svg viewBox="0 0 100 110" aria-hidden="true">' +
      '<path d="M50 24 C30 24 27 46 24 64 C22 76 12 80 12 92 C12 102 30 106 50 106 ' +
      'C70 106 88 102 88 92 C88 80 78 76 76 64 C73 46 70 24 50 24 Z" fill="' + color + '"/>' +
      '<path d="M22 94 Q26 100 34 101" stroke="rgba(255,255,255,0.55)" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      eyes +
      '<circle cx="50" cy="16" r="13" fill="#fff" stroke="' + color + '" stroke-width="3"/>' +
      '<text x="50" y="21.5" text-anchor="middle" font-size="' + (label.length > 1 ? 13 : 16) +
      '" font-weight="700" fill="#3b2314">' + label + '</text>' +
      '</svg>';
  }

  function drawSettings() {
    var html = '';
    /* The note buttons sit like piano keys, as the bells do. */
    NOTES.forEach(function (n, pc) {
      html += '<button type="button" data-note="' + pc + '" aria-pressed="' +
        (settings.notes.indexOf(pc) >= 0) + '"' +
        (n.alt ? ' class="is-sharp"' : pc === 12 ? ' class="is-high"' : '') +
        ' style="grid-column: ' + START_COLUMN[pc] + ' / span 2; grid-row: ' +
        (n.alt ? 1 : 2) + '">' + (pc === 12 ? 'High C' : n.name) + '</button>';
    });
    el.noteButtons.innerHTML = html;
    html = '';
    OCTAVES.forEach(function (o) {
      html += '<button type="button" data-octave="' + o + '" aria-pressed="' +
        (settings.octaves.indexOf(o) >= 0) + '">' + o + '</button>';
    });
    el.octaveButtons.innerHTML = html;
    var level = levelOf(settings.notes, settings.octaves);
    html = '';
    LEVELS.forEach(function (l, i) {
      html += '<button type="button" data-level="' + (i + 1) + '" aria-pressed="' +
        (level === i + 1) + '">' + (i + 1) + '</button>';
    });
    el.levelButtons.innerHTML = html;
    var names = sorted(settings.notes).map(wordOf);
    var octs = sorted(settings.octaves);
    var top = octs[octs.length - 1];
    var lowest = 'C' + octs[0];
    var highest = settings.notes.indexOf(12) >= 0 ? 'C' + (top + 1) : 'B' + top;
    el.range.textContent = (level ? 'Level ' + level + ': ' : 'Your own mix: ') +
      names.length + ' notes (' + names.join(' ') + '), ' +
      'from ' + lowest + ' to ' + highest + '.';
  }

  function sorted(list) { return list.slice().sort(function (a, b) { return a - b; }); }

  function newGame() {
    state = {
      game: makeGame(settings.notes, settings.octaves, NOTES_PER_GAME),
      choices: sorted(settings.notes),
      at: 0,
      wrong: 0,
      tried: [],       // pitch classes guessed wrong on this note
      marks: [],       // stars earned on each note: 1, 0.5 or 0
      revealed: false, // the mystery bell shows its note, between notes
      done: false,
      heard: false     // the note has rung at least once
    };
    drawBells();
    say('Press Listen to hear the bell, then pick its note.');
    draw();
  }

  function drawBells() {
    var html = '';
    state.choices.forEach(function (pc, i) {
      var n = NOTES[pc];
      html += '<button type="button" class="pq-bell" data-pc="' + pc + '" aria-label="' +
        wordOf(pc) + (n.alt ? ' or ' + n.alt : '') + '">' + bellSvg(n.color, n.name, true) +
        (i < 9 ? '<span class="pq-key">' + (i + 1) + '</span>' : '') + '</button>';
    });
    el.bells.innerHTML = html;
    var piano = state.choices.some(function (pc) { return NOTES[pc].alt; });
    el.bells.classList.toggle('is-piano', piano);
    el.bells.style.setProperty('--pq-cols', state.choices.length);
    if (piano) { placeOnKeyboard(); }
  }

  /* With any sharp in play, the bells sit like the keys of a piano: the seven
     natural notes in a row along the bottom, in their places whether or not
     they are on, and each sharp a level up, between its two neighbours. The
     grid has sixteen columns, two per natural note with high C, and each
     bell spans two, starting at the column below. */
  var START_COLUMN = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 15];

  function placeOnKeyboard() {
    root.querySelectorAll('.pq-bell').forEach(function (b) {
      var pc = Number(b.dataset.pc);
      b.style.gridColumn = START_COLUMN[pc] + ' / span 2';
      b.style.gridRow = NOTES[pc].alt ? '1' : '2';
    });
  }

  function current() { return state.game[state.at]; }

  function total() {
    return state.marks.reduce(function (a, b) { return a + b; }, 0);
  }

  function draw() {
    drawStars();
    var playing = !state.done;
    el.listen.disabled = !playing;
    el.skip.disabled = !playing || state.revealed;
    el.count.textContent = state.done ? '' : 'Note ' + (state.at + 1) + ' of ' + state.game.length;
    var triesHtml = '';
    for (var i = 0; i < SHOW_ANSWER_AFTER; i++) {
      triesHtml += '<span class="pq-try' + (i < state.wrong ? ' is-used' : '') + '"></span>';
    }
    el.tries.innerHTML = state.done ? '' : triesHtml;
    var shown = state.revealed || state.done ? null : current();
    var reveal = state.revealed ? NOTES[current().pc] : null;
    el.mystery.innerHTML = reveal ? bellSvg(reveal.color, reveal.name, true)
                                  : bellSvg('#24304a', '?', false);
    el.mystery.setAttribute('aria-label', reveal ? 'The note was ' + wordOf(current().pc) : 'Mystery bell');
    root.querySelectorAll('.pq-bell').forEach(function (b) {
      var pc = Number(b.dataset.pc);
      b.disabled = state.done || state.revealed;
      b.classList.toggle('is-tried', state.tried.indexOf(pc) >= 0);
      b.classList.toggle('is-glowing', !!shown && state.wrong >= SHOW_ANSWER_AFTER && pc === shown.pc);
    });
    el.review.hidden = !state.done;
    if (state.done) { drawReview(); }
  }

  function drawStars() {
    var n = state.game.length;
    el.stars.setAttribute('aria-label', formatStars(total()) + ' of ' + n + ' stars');
    var html = '';
    for (var i = 0; i < n; i++) {
      var m = state.marks[i];
      html += '<span class="pq-slot' +
        (m === 1 ? ' is-full' : m === 0.5 ? ' is-half' : '') + '">★</span>';
    }
    el.stars.innerHTML = html;
  }

  function drawReview() {
    var rows = tally(state.game, state.marks);
    var html = '<p>Right on the first try:</p><ul>';
    rows.forEach(function (r) {
      var n = NOTES[r.pc];
      html += '<li><span class="pq-dot" style="background:' + n.color + '"></span>' +
        '<span class="pq-name">' + (r.pc === 12 ? 'High C' : n.name) + '</span>' +
        '<span class="pq-score' + (r.first < r.rang ? ' is-low' : '') + '">' +
        r.first + ' of ' + r.rang + '</span></li>';
    });
    el.review.innerHTML = html + '</ul>';
  }

  function say(text) { el.status.textContent = text; }

  function swing(node) {
    node.classList.remove('is-ringing');
    void node.offsetWidth; // restart the animation
    node.classList.add('is-ringing');
  }

  function listen() {
    if (state.done) { return; }
    ring(current().midi);
    swing(el.mystery);
    if (!state.heard) {
      state.heard = true;
      say('Which note is it?');
    }
  }

  function guess(pc) {
    if (state.done || state.revealed) { return; }
    if (!state.heard) { listen(); return; }
    var note = current();
    var bell = root.querySelector('.pq-bell[data-pc="' + pc + '"]');
    /* The guessed bell rings its own note in the octave the mystery note
       came from, so a wrong guess can be heard against the right one. */
    ring(midiOf(pc, note.octave));
    swing(bell);
    if (isRight(pc, note, settings.octaves)) {
      var mark = starsFor(state.wrong, false);
      state.marks.push(mark);
      say(mark === 1 ? PRAISE[Math.floor(Math.random() * PRAISE.length)]
                     : 'You got it! Half a star for that one.');
      reveal();
    } else {
      if (state.tried.indexOf(pc) < 0) { state.tried.push(pc); }
      state.wrong += 1;
      if (state.wrong >= SHOW_ANSWER_AFTER) {
        say('It’s ' + wordOf(note.pc) + '. Press the glowing bell.');
      } else {
        say('Not quite. Listen again and try another bell.');
      }
      draw();
    }
  }

  function skip() {
    if (state.done || state.revealed) { return; }
    state.marks.push(starsFor(state.wrong, true));
    say('That one was ' + wordOf(current().pc) + '.');
    ring(current().midi);
    reveal();
  }

  /* The mystery bell shows its note for a moment, then the next note rings
     by itself. */
  var NEXT_AFTER_MS = 1600;

  function reveal() {
    state.revealed = true;
    draw();
    swing(el.mystery);
    var at = state.at;
    var game = state.game;
    setTimeout(function () {
      if (state.game !== game || state.at !== at) { return; }
      state.at += 1;
      state.wrong = 0;
      state.tried = [];
      state.revealed = false;
      if (state.at >= state.game.length) {
        state.done = true;
        var t = total();
        say('You got ' + formatStars(t) + ' star' + (t === 1 ? '' : 's') + ' out of ' +
            state.game.length + '. Press New game to play again.');
        draw();
        return;
      }
      draw();
      listen();
    }, NEXT_AFTER_MS);
  }

  function setLevel(n) {
    settings.notes = LEVELS[n - 1].notes.slice();
    settings.octaves = LEVELS[n - 1].octaves.slice();
    drawSettings();
    newGame();
  }

  /* Note and octave buttons switch on and off. At least two notes and one
     octave stay on, since one note would be no quiz. */
  function toggle(list, value, keep) {
    var i = list.indexOf(value);
    if (i >= 0) {
      if (list.length <= keep) { return false; }
      list.splice(i, 1);
    } else {
      list.push(value);
    }
    return true;
  }

  function onClick(e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) { return; }
    if (b.dataset.pc !== undefined) { guess(Number(b.dataset.pc)); }
    else if (b === el.listen) { listen(); }
    else if (b === el.skip) { skip(); }
    else if (b === el.again) { newGame(); }
    else if (b.dataset.level) { setLevel(Number(b.dataset.level)); }
    else if (b.dataset.note !== undefined) {
      if (toggle(settings.notes, Number(b.dataset.note), 2)) { drawSettings(); newGame(); }
    } else if (b.dataset.octave) {
      if (toggle(settings.octaves, Number(b.dataset.octave), 1)) { drawSettings(); newGame(); }
    }
  }

  root.addEventListener('click', onClick);
  opts.addEventListener('click', onClick);

  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea, select')) { return; }
    if (/^[1-9]$/.test(e.key)) {
      var pc = state.choices[Number(e.key) - 1];
      if (pc !== undefined) { guess(pc); }
    } else if (e.key === ' ' || e.key === 'Enter') {
      if (e.target.closest && e.target.closest('button')) { return; }
      listen();
      e.preventDefault();
    }
  });

  drawSettings();
  newGame();
})();

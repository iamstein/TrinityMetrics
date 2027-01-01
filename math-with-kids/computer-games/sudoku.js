/* Sudoku: makes puzzles on a 4 by 4, 6 by 6 or 9 by 9 grid, at eight levels.
   The puzzle maker is in the functions at the top, which load without a
   browser; the rest draws the page and handles input.

   A grid is a flat list of numbers, row by row, with 0 for an empty square. */
(function () {
  'use strict';

  /* n: the size of the grid. rows, cols: the size of a box. blanks: how many
     squares are empty. skill: what it takes to finish the puzzle.
       1  every step is a square that only one number fits
       2  or a number that only one square in a row, column or box can take
       3  neither is enough, and guesses have to be compared across squares */
  var LEVELS = {
    1: { n: 4, rows: 2, cols: 2, blanks: 5, skill: 1 },
    2: { n: 4, rows: 2, cols: 2, blanks: 8, skill: 1 },
    3: { n: 4, rows: 2, cols: 2, blanks: 10, skill: 2 },
    4: { n: 6, rows: 2, cols: 3, blanks: 14, skill: 1 },
    5: { n: 6, rows: 2, cols: 3, blanks: 21, skill: 2 },
    6: { n: 9, rows: 3, cols: 3, blanks: 36, skill: 2 },
    7: { n: 9, rows: 3, cols: 3, blanks: 46, skill: 2 },
    8: { n: 9, rows: 3, cols: 3, blanks: 50, skill: 3 }
  };

  function shuffle(list, rng) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1)), t = out[i];
      out[i] = out[j]; out[j] = t;
    }
    return out;
  }
  function range(n) { var out = []; for (var i = 0; i < n; i++) { out.push(i); } return out; }

  /* The rows, columns and boxes of a grid, each a list of squares, and for
     each square the others it shares one with. */
  var shapes = {};
  function shapeOf(L) {
    if (shapes[L.n]) { return shapes[L.n]; }
    var n = L.n, units = [], names = [], r, c, b;
    for (r = 0; r < n; r++) { units.push(range(n).map(function (i) { return r * n + i; })); names.push('row'); }
    for (c = 0; c < n; c++) { units.push(range(n).map(function (i) { return i * n + c; })); names.push('column'); }
    for (b = 0; b < n; b++) {
      var top = Math.floor(b / L.rows) * L.rows, left = (b % L.rows) * L.cols;
      units.push(range(n).map(function (i) { return (top + Math.floor(i / L.cols)) * n + left + i % L.cols; }));
      names.push('box');
    }
    var peers = range(n * n).map(function (k) {
      var set = {};
      units.forEach(function (u) { if (u.indexOf(k) >= 0) { u.forEach(function (x) { if (x !== k) { set[x] = true; } }); } });
      return Object.keys(set).map(Number);
    });
    return (shapes[L.n] = { units: units, names: names, peers: peers });
  }

  /* What could go in each empty square, as a list of numbers. */
  function candidates(L, grid) {
    var S = shapeOf(L);
    return grid.map(function (v, k) {
      if (v) { return []; }
      return range(L.n).map(function (i) { return i + 1; }).filter(function (d) {
        return S.peers[k].every(function (p) { return grid[p] !== d; });
      });
    });
  }

  /* The next step that takes no guessing: { k, d } for a square that only one
     number fits, with unit added when it is instead the only square in a row,
     column or box that can take the number. Null when there is none. */
  function nextStep(L, grid, cand, skill) {
    var S = shapeOf(L), k, u, d;
    for (k = 0; k < grid.length; k++) {
      if (!grid[k] && cand[k].length === 1) { return { k: k, d: cand[k][0] }; }
    }
    if (skill < 2) { return null; }
    for (u = S.units.length - 1; u >= 0; u--) { // boxes first, the easiest to see
      for (d = 1; d <= L.n; d++) {
        var spots = S.units[u].filter(function (x) { return !grid[x] && cand[x].indexOf(d) >= 0; });
        if (spots.length === 1) { return { k: spots[0], d: d, unit: S.names[u] }; }
      }
    }
    return null;
  }

  function strike(cand, squares, digits) {
    var changed = false;
    squares.forEach(function (x) {
      var left = cand[x].filter(function (d) { return digits.indexOf(d) < 0; });
      if (left.length < cand[x].length) { cand[x] = left; changed = true; }
    });
    return changed;
  }

  /* Rules things out by comparing squares: two squares in a unit that share
     the same two numbers keep them from the rest of it, and a number whose
     squares in one unit all lie in a second is ruled out of the rest of the
     second. */
  function compare(L, grid, cand) {
    var S = shapeOf(L), changed = false;
    S.units.forEach(function (unit) {
      var open = unit.filter(function (x) { return !grid[x]; });
      open.forEach(function (a, i) {
        if (cand[a].length !== 2) { return; }
        open.slice(i + 1).forEach(function (b) {
          if (cand[b].join() !== cand[a].join()) { return; }
          var rest = open.filter(function (x) { return x !== a && x !== b; });
          if (strike(cand, rest, cand[a].slice())) { changed = true; }
        });
      });
      for (var d = 1; d <= L.n; d++) {
        var spots = open.filter(function (x) { return cand[x].indexOf(d) >= 0; });
        if (spots.length < 2) { continue; }
        S.units.forEach(function (other) {
          if (other === unit || !spots.every(function (x) { return other.indexOf(x) >= 0; })) { return; }
          var out = other.filter(function (x) { return !grid[x] && spots.indexOf(x) < 0; });
          if (strike(cand, out, [d])) { changed = true; }
        });
      }
    });
    return changed;
  }

  /* Whether these skills finish the puzzle. A puzzle they finish has only one
     answer, since every step was forced. */
  function solvable(L, start, skill) {
    var S = shapeOf(L), grid = start.slice(), cand = candidates(L, grid);
    var left = grid.filter(function (v) { return !v; }).length;
    while (left) {
      var s = nextStep(L, grid, cand, skill);
      if (s) {
        grid[s.k] = s.d;
        cand[s.k] = [];
        strike(cand, S.peers[s.k], [s.d]);
        left -= 1;
      } else if (skill < 3 || !compare(L, grid, cand)) {
        return false;
      }
    }
    return true;
  }

  /* A full grid, filled at random, always at the square with the fewest
     numbers left. */
  function fill(L, rng) {
    var grid = range(L.n * L.n).map(function () { return 0; });
    (function step() {
      var cand = candidates(L, grid), best = -1;
      for (var k = 0; k < grid.length; k++) {
        if (!grid[k] && (best < 0 || cand[k].length < cand[best].length)) { best = k; }
      }
      if (best < 0) { return true; }
      var tries = shuffle(cand[best], rng);
      for (var i = 0; i < tries.length; i++) {
        grid[best] = tries[i];
        if (step()) { return true; }
      }
      grid[best] = 0;
      return false;
    })();
    return grid;
  }

  /* Empties squares of a full grid one at a time, putting a number back when
     the puzzle can no longer be finished with the level's skill. */
  function makePuzzle(level, rng) {
    rng = rng || Math.random;
    var L = LEVELS[level];
    for (;;) {
      var answer = fill(L, rng), given = answer.slice(), blanks = 0;
      var order = shuffle(range(given.length), rng);
      for (var i = 0; i < order.length && blanks < L.blanks; i++) {
        given[order[i]] = 0;
        if (solvable(L, given, L.skill)) { blanks += 1; } else { given[order[i]] = answer[order[i]]; }
      }
      if (blanks === L.blanks && (L.skill < 3 || !solvable(L, given, 2))) {
        return { level: level, given: given, answer: answer };
      }
    }
  }

  var api = { LEVELS: LEVELS, shapeOf: shapeOf, candidates: candidates, solvable: solvable, makePuzzle: makePuzzle };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  if (typeof document === 'undefined') { globalThis.SUDOKU = api; return; }

  /* ---- The page ---- */

  var root = document.getElementById('sd-game');
  var opts = document.getElementById('sd-options');
  if (!root || !opts) { return; }

  var SAVE_KEY = 'sudoku-game';
  var CORNERS = 4;
  var CORNER_NAME = ['tl', 'tr', 'bl', 'br'];
  var CHEERS = ['You solved it!', 'Every number is right!', 'Sudoku star!', 'You did it!'];

  function q(sel) { return root.querySelector(sel); }
  var el = {
    grid: q('.sd-grid'), status: q('.sd-status'), pad: q('.sd-pad'), pen: q('[data-pen="number"]'),
    pencil: q('[data-pen="guess"]'), erase: q('.sd-erase'), undo: q('.sd-undo'), check: q('.sd-check'),
    hint: q('.sd-hint'), clear: q('.sd-clear'), fresh: q('.sd-new'), print: q('.sd-print'), note: opts.querySelector('.sd-note')
  };

  /* st.puzzle: the puzzle. st.values: the numbers now in the grid, given ones
     included. st.guesses: for each square, what is in its four corners, 0 for
     an empty one. st.wrong: squares marked by Check. st.past: earlier values
     and guesses, for Undo. */
  var st, sel = -1, guessing = false, hinted = -1;

  function L() { return LEVELS[st.puzzle.level]; }
  function say(text) { el.status.textContent = text; }
  function save() {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify({ puzzle: st.puzzle, values: st.values, guesses: st.guesses, done: st.done }));
    } catch (e) { /* private mode */ }
  }
  function load() {
    try {
      var s = JSON.parse(window.localStorage.getItem(SAVE_KEY));
      var size = LEVELS[s.puzzle.level].n * LEVELS[s.puzzle.level].n;
      if (s.puzzle.given.length !== size || s.puzzle.answer.length !== size ||
          s.values.length !== size || s.guesses.length !== size) { return null; }
      return { puzzle: s.puzzle, values: s.values, guesses: s.guesses, done: !!s.done, wrong: {}, past: [] };
    } catch (e) { return null; }
  }

  /* A mouse or trackpad means there is most likely a keyboard as well. */
  var TYPES = !!window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function begin(puzzle) {
    st = { puzzle: puzzle, values: puzzle.given.slice(), guesses: puzzle.given.map(function () { return [0, 0, 0, 0]; }),
           done: false, wrong: {}, past: [] };
    sel = -1;
    guessing = false;
    save();
    build();
    say(TYPES ? 'Click an empty square, then type a number or click one below.' : 'Tap an empty square, then tap a number.');
  }

  /* The page that Print prints: the puzzle as it came, without what has been
     filled in. */
  var sheet = document.createElement('div');
  sheet.id = 'sd-sheet';
  sheet.setAttribute('aria-hidden', 'true');
  document.body.appendChild(sheet);
  function drawSheet() {
    var n = L().n, squares = st.puzzle.given.map(function (v, k) {
      var r = Math.floor(k / n), c = k % n;
      var left = c ? (c % L().cols ? 'is-in-left ' : 'is-left ') : '', top = r ? (r % L().rows ? 'is-in-top' : 'is-top') : '';
      return '<span class="' + left + top + '">' + (v || '') + '</span>';
    });
    sheet.style.setProperty('--sd-n', n);
    sheet.style.setProperty('--sd-side', { 4: 3.2, 6: 2.5, 9: 1.75 }[n] + 'cm');
    sheet.innerHTML = '<h1>Sudoku</h1><p>Level ' + st.puzzle.level + '. Put 1 to ' + n + ' in every row, every column and every thick box.</p>' +
      '<div class="sd-paper">' + squares.join('') + '</div>';
  }

  /* The squares and the number buttons, made once for each puzzle. */
  function build() {
    var n = L().n;
    drawSheet();
    hinted = -1;
    el.grid.innerHTML = '';
    el.grid.style.setProperty('--sd-n', n);
    for (var k = 0; k < n * n; k++) {
      var b = document.createElement('button'), r = Math.floor(k / n), c = k % n;
      b.type = 'button';
      b.className = 'sd-cell' +
        (c % L().cols === 0 && c ? ' is-left' : '') + (r % L().rows === 0 && r ? ' is-top' : '');
      b.dataset.k = k;
      el.grid.appendChild(b);
    }
    el.pad.innerHTML = '';
    for (var d = 1; d <= n; d++) {
      var p = document.createElement('button');
      p.type = 'button';
      p.dataset.digit = d;
      p.textContent = d;
      el.pad.appendChild(p);
    }
    el.pad.style.setProperty('--sd-pad', n === 9 ? 5 : n);
    draw();
  }

  function draw() {
    var n = L().n, S = shapeOf(L()), cells = el.grid.children;
    var picked = sel >= 0 ? st.values[sel] : 0;
    for (var k = 0; k < cells.length; k++) {
      var b = cells[k], v = st.values[k], given = !!st.puzzle.given[k];
      var guesses = st.guesses[k].filter(Boolean);
      b.classList.toggle('is-given', given);
      b.classList.toggle('is-selected', k === sel);
      b.classList.toggle('is-near', sel >= 0 && k !== sel && S.peers[sel].indexOf(k) >= 0);
      b.classList.toggle('is-same', !!picked && k !== sel && v === picked);
      b.classList.toggle('is-wrong', !!st.wrong[k]);
      b.classList.toggle('is-hinted', k === hinted);
      b.innerHTML = '';
      if (v) {
        b.textContent = v;
      } else {
        st.guesses[k].forEach(function (g, i) {
          if (!g) { return; }
          var s = document.createElement('span');
          s.className = 'sd-guess is-' + CORNER_NAME[i];
          s.textContent = g;
          b.appendChild(s);
        });
      }
      b.setAttribute('aria-label', 'Row ' + (Math.floor(k / n) + 1) + ', column ' + (k % n + 1) + ': ' +
        (v ? v + (given ? ', given' : '') + (st.wrong[k] ? ', wrong' : '')
           : 'empty' + (guesses.length ? ', guesses ' + guesses.join(' and ') : '')));
    }
    root.classList.toggle('is-guessing', guessing);
    root.classList.toggle('is-done', st.done);
    el.pen.setAttribute('aria-pressed', String(!guessing));
    el.pencil.setAttribute('aria-pressed', String(guessing));
    el.pad.querySelectorAll('button').forEach(function (p) {
      var d = Number(p.dataset.digit), used = st.values.filter(function (v) { return v === d; }).length;
      p.classList.toggle('is-used-up', used >= n);
      p.disabled = st.done;
    });
    el.undo.disabled = st.done || !st.past.length;
    el.erase.disabled = el.check.disabled = el.hint.disabled = el.clear.disabled = st.done;
    opts.querySelectorAll('[data-level]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.level) === st.puzzle.level));
    });
    el.note.textContent = 'Level ' + st.puzzle.level + ': a ' + n + ' by ' + n + ' grid, numbers 1 to ' + n +
      ', ' + L().blanks + ' empty squares.';
  }

  function remember() {
    st.past.push({ values: st.values.slice(), guesses: st.guesses.map(function (g) { return g.slice(); }) });
  }

  /* Whether the picked square can be changed, with a message when it cannot. */
  function canChange() {
    if (st.done) { return false; }
    if (sel < 0) { say('First tap an empty square.'); return false; }
    if (st.puzzle.given[sel]) { say('That number came with the puzzle. Tap an empty square.'); return false; }
    return true;
  }

  function press(d) {
    if (!canChange()) { return; }
    if (guessing) { guess(d); return; }
    remember();
    st.values[sel] = st.values[sel] === d ? 0 : d; // the same number again takes it out
    delete st.wrong[sel];
    hinted = -1;
    say('');
    if (st.values.every(Boolean)) { full(); }
    save();
    draw();
  }

  /* A guess goes in the first free corner and stays in that corner. The same
     number again takes it out. */
  function guess(d) {
    if (st.values[sel]) { say('This square has a number. Erase it first to put in guesses.'); return; }
    var list = st.guesses[sel], at = list.indexOf(d);
    var free = list.indexOf(0);
    if (at < 0 && free < 0) { say('All ' + CORNERS + ' corners are full. Tap a guess’s number to take it out.'); return; }
    remember();
    if (at >= 0) { st.guesses[sel][at] = 0; } else { st.guesses[sel][free] = d; }
    say('');
    save();
    draw();
  }

  function full() {
    var right = st.values.every(function (v, k) { return v === st.puzzle.answer[k]; });
    if (right) {
      st.done = true;
      st.wrong = {};
      sel = -1;
      say('🎉 ' + CHEERS[Math.floor(Math.random() * CHEERS.length)] + ' Press New puzzle for another.');
    } else {
      say('The grid is full, but something is not right. Press Check to see what.');
    }
  }

  function erase() {
    if (!canChange()) { return; }
    if (!st.values[sel] && !st.guesses[sel].some(Boolean)) { return; }
    remember();
    if (st.values[sel]) { st.values[sel] = 0; } else { st.guesses[sel] = [0, 0, 0, 0]; }
    delete st.wrong[sel];
    say('');
    save();
    draw();
  }

  function undo() {
    if (st.done || !st.past.length) { return; }
    var p = st.past.pop();
    st.values.forEach(function (v, k) { if (v !== p.values[k]) { delete st.wrong[k]; } });
    st.values = p.values;
    st.guesses = p.guesses;
    hinted = -1;
    say('');
    save();
    draw();
  }

  /* Marks every wrong number and returns how many there are. Guesses are not
     checked. */
  function markWrong() {
    var count = 0;
    st.wrong = {};
    st.values.forEach(function (v, k) {
      if (v && v !== st.puzzle.answer[k]) { st.wrong[k] = true; count += 1; }
    });
    return count;
  }

  function check() {
    if (st.done) { return; }
    var filled = st.values.filter(function (v, k) { return v && !st.puzzle.given[k]; }).length;
    var left = st.values.filter(function (v) { return !v; }).length;
    var wrong = markWrong();
    hinted = -1;
    if (!filled) { say('Put in some numbers first, then press Check.'); }
    else if (wrong) { say(wrong === 1 ? 'One number is wrong. It is red.' : wrong + ' numbers are wrong. They are red.'); }
    else { say('All right so far! ' + left + ' to go.'); }
    draw();
  }

  /* Points at a square that can be worked out now and says where to look,
     without giving the number away. */
  function hint() {
    if (st.done) { return; }
    if (markWrong()) {
      hinted = -1;
      say('Fix the red numbers first.');
      draw();
      return;
    }
    var cand = candidates(L(), st.values), s = nextStep(L(), st.values, cand, 2);
    if (!s) {
      while (!s && compare(L(), st.values, cand)) { s = nextStep(L(), st.values, cand, 2); }
      if (!s) { return; }
      say('This one is tricky. Put guesses in the empty squares near the yellow one, and look for two squares with the same two guesses.');
    } else if (s.unit) {
      say('Look at the yellow square’s ' + s.unit + '. Where can the ' + s.d + ' go?');
    } else {
      say('Only one number fits in the yellow square. Look at its row, its column and its box.');
    }
    hinted = s.k;
    sel = s.k;
    draw();
  }

  function onClick(e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    if (b.dataset.k) {
      if (st.done) { return; }
      sel = Number(b.dataset.k);
      draw();
    } else if (b.dataset.digit) { press(Number(b.dataset.digit)); }
    else if (b.dataset.pen) {
      guessing = b.dataset.pen === 'guess';
      say(guessing ? 'Numbers now go in the corners, as guesses.' : 'Numbers now fill the square.');
      draw();
    }
    else if (b.dataset.level) { begin(makePuzzle(Number(b.dataset.level))); }
    else if (b === el.erase) { erase(); }
    else if (b === el.undo) { undo(); }
    else if (b === el.check) { check(); }
    else if (b === el.hint) { hint(); }
    else if (b === el.clear) {
      remember();
      st.values = st.puzzle.given.slice();
      st.guesses = st.puzzle.given.map(function () { return [0, 0, 0, 0]; });
      st.wrong = {};
      hinted = -1;
      say('Back to the start. Undo brings your numbers back.');
      save();
      draw();
    }
    else if (b === el.fresh) { begin(makePuzzle(st.puzzle.level)); }
    else if (b === el.print) { window.print(); }
  }
  root.addEventListener('click', onClick);
  el.print.hidden = !window.print; // some apps' built-in browsers can't print
  opts.addEventListener('click', onClick);

  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea, select')) { return; }
    if (e.metaKey || e.ctrlKey || e.altKey || st.done) { return; }
    var n = L().n, step = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) {
      if (sel < 0) { return; } // the arrows scroll the page until a square is picked
      e.preventDefault();
      var to = sel + step;
      if (to < 0 || to >= n * n || (Math.abs(step) === 1 && Math.floor(to / n) !== Math.floor(sel / n))) { return; }
      sel = to;
      draw();
      el.grid.children[sel].focus();
    } else if (/^[1-9]$/.test(e.key) && Number(e.key) <= n) { press(Number(e.key)); }
    else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); erase(); }
    else if (e.key === 'g' || e.key === 'G') { (guessing ? el.pen : el.pencil).click(); }
  });

  st = load();
  if (st && !st.done) {
    build();
    say('Here is the puzzle you were working on.' + (TYPES ? ' You can type the numbers.' : ''));
  } else {
    begin(makePuzzle(st ? st.puzzle.level : 1));
  }
})();

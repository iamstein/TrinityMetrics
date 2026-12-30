/* Robot Path: the child lines up arrow cards, presses Go, and WALL·E follows
   them to the plant. The rules are in the pure functions at the top, which
   load without a browser; the rest draws the page and handles input.

   A program is a list of items. An item is 'F' (forward), 'L' or 'R' (turn on
   the spot), or a repeat { n: 2 to 4, body: [cards] }. Repeats do not nest. */
(function () {
  'use strict';

  var SIZE = 5;            // the grid is SIZE by SIZE
  var ROUND = 5;           // puzzles in a round
  var HINT_AFTER = 2;      // wrong runs before the path shows by itself
  var DR = [-1, 0, 1, 0];  // row step for up, right, down, left
  var DC = [0, 1, 0, -1];

  /* cards: the fewest cards that solve a puzzle at this level, without a
     repeat. repeat: puzzles are made from a repeat, and the card limit is too
     small to do without one. spare: how many cards the limit allows beyond the
     solution the puzzle was made from. trash: piles off the path. */
  var LEVELS = {
    1: { cards: [2, 3], trash: 3, dirs: [1], note: '2 or 3 cards. WALL·E starts out facing right.' },
    2: { cards: [4, 7], trash: 6, dirs: [0, 1, 2, 3], note: '4 to 7 cards, and WALL·E can start out facing any way.' },
    3: { repeat: true, spare: 1, trash: 4, dirs: [0, 1, 2, 3],
         note: 'A repeat card, and a limit on cards that is too small without it. One card to spare.' },
    4: { repeat: true, spare: 0, trash: 8, dirs: [0, 1, 2, 3], minFlat: 7,
         note: 'A repeat card, more trash, and no cards to spare.' }
  };

  function randInt(lo, hi, rng) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function pickFrom(list, rng) { return list[Math.floor(rng() * list.length)]; }
  function cellKey(r, c) { return r * SIZE + c; }

  /* A repeat counts as one card plus the cards inside it. */
  function cost(program) {
    return program.reduce(function (n, it) { return n + (it.body ? 1 + it.body.length : 1); }, 0);
  }

  /* The program as single steps, each with the place of its card: at, the
     item's place in the program, and sub, its place inside a repeat (or -1). */
  function flatten(program) {
    var out = [];
    program.forEach(function (it, i) {
      if (!it.body) { out.push({ card: it, at: i, sub: -1 }); return; }
      for (var k = 0; k < it.n; k++) {
        it.body.forEach(function (c, j) { out.push({ card: c, at: i, sub: j }); });
      }
    });
    return out;
  }

  /* Runs a program. Returns the pose after each step and how it ended:
     'plant', 'trash', 'edge' or 'short' (ran out of cards). */
  function run(puzzle, program) {
    var r = puzzle.r, c = puzzle.c, d = puzzle.d;
    var steps = flatten(program), poses = [];
    for (var i = 0; i < steps.length; i++) {
      var s = steps[i];
      if (s.card === 'L') { d = (d + 3) % 4; }
      else if (s.card === 'R') { d = (d + 1) % 4; }
      else {
        var nr = r + DR[d], nc = c + DC[d];
        if (nr < 0 || nc < 0 || nr >= SIZE || nc >= SIZE) {
          return { poses: poses, end: 'edge', step: s };
        }
        r = nr; c = nc;
      }
      poses.push({ r: r, c: c, d: d, step: s });
      if (puzzle.trash[cellKey(r, c)]) { return { poses: poses, end: 'trash', step: s }; }
      if (cellKey(r, c) === puzzle.plant) { return { poses: poses, end: 'plant', step: s }; }
    }
    return { poses: poses, end: 'short', step: null };
  }

  /* The shortest solution made of single cards, by breadth-first search over
     square and direction, or null when the plant cannot be reached. */
  function shortest(puzzle) {
    var queue = [{ r: puzzle.r, c: puzzle.c, d: puzzle.d, path: [] }], seen = {};
    seen[cellKey(puzzle.r, puzzle.c) * 4 + puzzle.d] = true;
    while (queue.length) {
      var s = queue.shift();
      if (cellKey(s.r, s.c) === puzzle.plant) { return s.path; }
      ['F', 'L', 'R'].forEach(function (card) {
        var t = { r: s.r, c: s.c, d: s.d, path: s.path.concat(card) };
        if (card === 'F') { t.r += DR[s.d]; t.c += DC[s.d]; }
        else { t.d = (s.d + (card === 'L' ? 3 : 1)) % 4; }
        if (t.r < 0 || t.c < 0 || t.r >= SIZE || t.c >= SIZE) { return; }
        var k = cellKey(t.r, t.c);
        if (puzzle.trash[k] || seen[k * 4 + t.d]) { return; }
        seen[k * 4 + t.d] = true;
        queue.push(t);
      });
    }
    return null;
  }

  function randomCards(n, rng) {
    var out = [];
    while (out.length < n) {
      var last = out[out.length - 1];
      out.push(last === 'L' || last === 'R' ? 'F' : pickFrom(['F', 'F', 'L', 'R'], rng));
    }
    return out;
  }

  function randomProgram(L, rng) {
    if (!L.repeat) { return randomCards(randInt(L.cards[0], L.cards[1], rng), rng); }
    var rep = { n: randInt(2, 4, rng), body: randomCards(randInt(1, 4, rng), rng) };
    return randomCards(randInt(0, 2, rng), rng).concat(rep, randomCards(randInt(0, 2, rng), rng));
  }

  /* One attempt at a puzzle: follow a random program across an empty grid, put
     the plant where it ends and trash on squares it missed. Null when the
     result does not suit the level. */
  function tryPuzzle(L, rng) {
    var program = randomProgram(L, rng);
    var p = { r: randInt(0, SIZE - 1, rng), c: randInt(0, SIZE - 1, rng), d: pickFrom(L.dirs, rng),
              trash: {}, plant: -1 };
    var res = run(p, program);
    if (res.end !== 'short' || !res.poses.length) { return null; }
    var visited = {}, at = cellKey(p.r, p.c);
    visited[at] = true;
    for (var i = 0; i < res.poses.length; i++) {
      var k = cellKey(res.poses[i].r, res.poses[i].c);
      if (k !== at && visited[k]) { return null; } // the path crosses itself
      visited[k] = true;
      at = k;
    }
    if (res.poses[res.poses.length - 1].step.card !== 'F') { return null; }
    p.plant = at;
    var free = [];
    for (var j = 0; j < SIZE * SIZE; j++) { if (!visited[j]) { free.push(j); } }
    for (var t = 0; t < L.trash && free.length; t++) {
      p.trash[free.splice(Math.floor(rng() * free.length), 1)[0]] = true;
    }
    var flat = shortest(p);
    p.solution = program;
    if (L.repeat) {
      p.limit = cost(program) + L.spare;
      if (flat.length <= p.limit || flat.length < (L.minFlat || 0)) { return null; }
    } else {
      if (flat.length !== program.length || (program.length > 2 && flat.indexOf('L') < 0 && flat.indexOf('R') < 0)) {
        return null;
      }
      p.limit = 12;
    }
    return p;
  }

  function makePuzzle(level, rng) {
    rng = rng || Math.random;
    for (;;) {
      var p = tryPuzzle(LEVELS[level], rng);
      if (p) { p.level = level; return p; }
    }
  }

  function signature(p) {
    return [p.r, p.c, p.d, p.plant, Object.keys(p.trash).join('.')].join('|');
  }

  /* A round of puzzles, no two alike. */
  function makeRound(level, rng) {
    var out = [], seen = {};
    while (out.length < ROUND) {
      var p = makePuzzle(level, rng), s = signature(p);
      if (!seen[s]) { seen[s] = true; out.push(p); }
    }
    return out;
  }

  var api = { SIZE: SIZE, LEVELS: LEVELS, cost: cost, flatten: flatten, run: run, shortest: shortest,
              makePuzzle: makePuzzle, makeRound: makeRound };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  if (typeof document === 'undefined') { globalThis.ROBOT_PATH = api; return; }

  /* ---- The page ---- */

  var root = document.getElementById('rp-game');
  var opts = document.getElementById('rp-options');
  if (!root || !opts) { return; }

  var LEVEL_KEY = 'robot-path-level';
  var FACE_WORD = ['up', 'right', 'down', 'left'];
  var ICON = { F: '↑', L: '↰', R: '↱' };
  var NAME = { F: 'Forward', L: 'Turn left', R: 'Turn right' };
  var PRAISE = ['WALL·E found the plant!', 'EVE will be so happy!', 'What a plan!', 'You did it!'];

  function q(sel) { return root.querySelector(sel); }
  var el = {
    stars: q('.rp-stars'), count: q('.rp-count'), grid: q('.rp-grid'), status: q('.rp-status'),
    program: q('.rp-program'), left: q('.rp-left'), cards: q('.rp-cards'), repeat: q('[data-card="repeat"]'),
    edit: q('.rp-edit'), go: q('.rp-go'), next: q('.rp-next'), hint: q('.rp-hint'), clear: q('.rp-clear'),
    fresh: q('.rp-new'), note: opts.querySelector('.rp-note')
  };
  var level = 1;
  try { level = Number(window.localStorage.getItem(LEVEL_KEY)) || 1; } catch (e) { /* private mode */ }
  if (!LEVELS[level]) { level = 1; }
  var state, timer = null, robot = null;

  function say(text) { el.status.textContent = text; }
  function puzzle() { return state.round[state.at]; }

  function newRound() {
    state = { round: makeRound(level), at: 0, marks: [], done: false };
    startPuzzle();
  }

  /* open: the repeat now being filled, or -1. sel: the card picked to change,
     as { at, sub }, or null. before: the next card goes in front of sel. */
  function startPuzzle() {
    window.clearTimeout(timer);
    state.program = [];
    state.open = -1;
    state.sel = null;
    state.before = false;
    state.wrong = 0;
    state.hint = false;
    state.solved = false;
    state.running = false;
    drawGrid();
    draw();
    say('Tap the cards to make a plan, then press Go.');
  }

  function drawGrid() {
    var p = puzzle();
    el.grid.innerHTML = '';
    for (var k = 0; k < SIZE * SIZE; k++) {
      var cell = document.createElement('div');
      cell.className = 'rp-cell';
      if (p.trash[k]) { cell.textContent = '🗑️'; }
      if (p.plant === k) { cell.textContent = '🌱'; cell.classList.add('is-plant'); }
      el.grid.appendChild(cell);
    }
    robot = document.createElement('div');
    robot.className = 'rp-robot';
    robot.innerHTML = '<span class="rp-turn"><span class="rp-nose"></span></span><span class="rp-face">🤖</span>';
    el.grid.appendChild(robot);
    state.angle = p.d * 90;
    place(p);
    var where = function (key) { return 'row ' + (Math.floor(key / SIZE) + 1) + ', column ' + (key % SIZE + 1); };
    el.grid.setAttribute('aria-label', 'A grid of 5 rows and 5 columns. WALL·E is at ' +
      where(cellKey(p.r, p.c)) + ', facing ' + FACE_WORD[p.d] + '. The plant is at ' + where(p.plant) +
      '. Trash is at ' + Object.keys(p.trash).map(function (t) { return where(Number(t)); }).join('; ') + '.');
  }

  /* The angle only ever moves by a quarter turn at a time, so the pointer
     does not spin the long way round between left and up. */
  function place(pose) {
    robot.style.transform = 'translate(' + pose.c * 100 + '%,' + pose.r * 100 + '%)';
    var diff = ((pose.d * 90 - state.angle) % 360 + 540) % 360 - 180;
    state.angle += diff;
    robot.querySelector('.rp-turn').style.transform = 'rotate(' + state.angle + 'deg)';
  }

  function resetRobot() {
    robot.classList.remove('is-stuck', 'is-happy');
    place(puzzle());
  }

  function drawPath() {
    var cells = el.grid.querySelectorAll('.rp-cell');
    cells.forEach(function (c) { c.classList.remove('is-path'); });
    if (!state.hint) { return; }
    var p = puzzle();
    cells[cellKey(p.r, p.c)].classList.add('is-path');
    run(p, p.solution).poses.forEach(function (s) { cells[cellKey(s.r, s.c)].classList.add('is-path'); });
  }

  function cardButton(card, at, sub) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'rp-card is-' + card;
    b.dataset.at = at;
    b.dataset.sub = sub;
    b.textContent = ICON[card];
    b.setAttribute('aria-label', NAME[card]);
    var on = state.sel && state.sel.at === at && state.sel.sub === sub;
    b.setAttribute('aria-pressed', String(!!on));
    return b;
  }

  function drawProgram() {
    el.program.innerHTML = '';
    if (!state.program.length) {
      var empty = document.createElement('span');
      empty.className = 'rp-empty';
      empty.textContent = 'Your cards go here';
      el.program.appendChild(empty);
      return;
    }
    state.program.forEach(function (it, i) {
      if (!it.body) { el.program.appendChild(cardButton(it, i, -1)); return; }
      var box = document.createElement('span');
      box.className = 'rp-loop' + (state.open === i ? ' is-open' : '');
      var n = document.createElement('button');
      n.type = 'button';
      n.className = 'rp-times';
      n.dataset.times = i;
      n.textContent = '🔁 ' + it.n + '×';
      n.setAttribute('aria-label', 'Repeat ' + it.n + ' times. Tap to change the number.');
      box.appendChild(n);
      it.body.forEach(function (c, j) { box.appendChild(cardButton(c, i, j)); });
      var end = document.createElement('button');
      end.type = 'button';
      end.className = 'rp-end';
      if (state.open === i) {
        end.dataset.close = i;
        end.textContent = 'Done';
        end.setAttribute('aria-label', 'Done with this repeat');
      } else {
        end.dataset.reopen = i;
        end.textContent = '+';
        end.setAttribute('aria-label', 'Add cards to this repeat');
      }
      box.appendChild(end);
      el.program.appendChild(box);
    });
  }

  function draw() {
    var p = puzzle(), used = cost(state.program), locked = state.running || state.solved || state.done;
    var got = state.marks.reduce(function (a, b) { return a + b; }, 0);
    el.stars.innerHTML = '';
    for (var i = 0; i < ROUND; i++) {
      var s = document.createElement('span');
      s.className = 'rp-slot' + (state.marks[i] ? ' is-full' : '');
      s.textContent = '★';
      el.stars.appendChild(s);
    }
    el.stars.setAttribute('aria-label', got + ' of ' + ROUND + ' stars');
    el.count.textContent = 'Puzzle ' + (state.at + 1) + ' of ' + ROUND;
    drawProgram();
    drawPath();
    el.left.textContent = LEVELS[p.level].repeat
      ? 'Cards: ' + used + ' of ' + p.limit + '. The repeat card counts as one.' : '';
    el.repeat.hidden = !LEVELS[p.level].repeat;
    var full = used >= p.limit;
    el.cards.querySelectorAll('button').forEach(function (b) {
      var replacing = state.sel && !state.before && b !== el.repeat;
      b.disabled = locked || (full && !replacing) || (b === el.repeat && state.open >= 0);
    });
    el.program.classList.toggle('is-off', locked);
    el.edit.hidden = !state.sel || locked;
    el.edit.querySelector('[data-edit="before"]').setAttribute('aria-pressed', String(state.before));
    el.go.hidden = state.solved || state.done;
    el.go.disabled = state.running || !flatten(state.program).length;
    el.next.hidden = !state.solved || state.done;
    el.next.textContent = state.at === ROUND - 1 ? 'See the stars' : 'Next';
    el.hint.disabled = locked;
    el.hint.setAttribute('aria-pressed', String(state.hint));
    el.clear.disabled = locked || !state.program.length;
    opts.querySelectorAll('[data-level]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.level) === level));
    });
    el.note.textContent = 'Level ' + level + ': ' + LEVELS[level].note;
  }

  /* A card goes in place of the picked card, in front of it, into the open
     repeat, or at the end, in that order. */
  function addCard(card) {
    resetRobot();
    var sel = state.sel;
    if (card === 'repeat') {
      state.program.push({ n: 2, body: [] });
      state.open = state.program.length - 1;
      state.sel = null;
      state.before = false;
      say('Put cards in the repeat, then tap Done. Tap 2× to change the number.');
    } else if (sel) {
      var list = sel.sub < 0 ? state.program : state.program[sel.at].body;
      var i = sel.sub < 0 ? sel.at : sel.sub;
      list.splice(i, state.before ? 0 : 1, card);
      if (state.before && sel.sub < 0 && state.open >= sel.at) { state.open += 1; }
      state.sel = null;
      state.before = false;
      say('Changed. Press Go to try the plan.');
    } else if (state.open >= 0) {
      state.program[state.open].body.push(card);
    } else {
      state.program.push(card);
    }
    draw();
  }

  function removeAt(at, sub) {
    if (sub >= 0) {
      state.program[at].body.splice(sub, 1);
    } else {
      state.program.splice(at, 1);
      if (state.open === at) { state.open = -1; } else if (state.open > at) { state.open -= 1; }
    }
    state.sel = null;
    state.before = false;
    resetRobot();
    draw();
  }

  function lightUp(step) {
    el.program.querySelectorAll('.is-now').forEach(function (b) { b.classList.remove('is-now'); });
    if (!step) { return; }
    var b = el.program.querySelector('[data-at="' + step.at + '"][data-sub="' + step.sub + '"]');
    if (b) { b.classList.add('is-now'); }
  }

  function go() {
    if (state.running || state.solved || state.done || !flatten(state.program).length) { return; }
    state.program = state.program.filter(function (it) { return !it.body || it.body.length; });
    state.open = -1;
    state.sel = null;
    state.before = false;
    state.running = true;
    resetRobot();
    draw();
    say('Off he goes…');
    var res = run(puzzle(), state.program), i = 0;
    (function step() {
      if (i < res.poses.length) {
        lightUp(res.poses[i].step);
        place(res.poses[i]);
        i += 1;
        timer = window.setTimeout(step, 520);
      } else {
        finish(res);
      }
    })();
  }

  function finish(res) {
    state.running = false;
    if (res.end === 'plant') {
      state.solved = true;
      state.marks.push(state.wrong ? 0 : 1);
      robot.classList.add('is-happy');
      draw();
      say(PRAISE[Math.floor(Math.random() * PRAISE.length)] +
        (state.wrong ? '' : ' A star for getting there on the first Go.'));
      return;
    }
    state.wrong += 1;
    if (state.wrong >= HINT_AFTER) { state.hint = true; }
    if (res.step) {
      robot.classList.add('is-stuck');
      state.sel = { at: res.step.at, sub: res.step.sub };
    }
    draw();
    say((res.end === 'trash' ? 'Oh no, trash! ' : res.end === 'edge' ? 'Stop! That is the edge. ' : '') +
      (res.step ? 'Fix the orange card, or tap a different one.'
                : 'WALL·E ran out of cards before the plant. Fix the plan and press Go.') +
      (state.wrong === HINT_AFTER ? ' The yellow squares show a way to go.' : ''));
  }

  function next() {
    if (state.at < ROUND - 1) { state.at += 1; startPuzzle(); return; }
    state.done = true;
    draw();
    var got = state.marks.reduce(function (a, b) { return a + b; }, 0);
    say('You got ' + got + ' star' + (got === 1 ? '' : 's') + ' out of ' + ROUND + '. Press New round to play again.');
  }

  function onClick(e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    var d = b.dataset;
    if (d.level) {
      level = Number(d.level);
      try { window.localStorage.setItem(LEVEL_KEY, level); } catch (err) { /* private mode */ }
      newRound();
      return;
    }
    if (b === el.fresh) { newRound(); return; }
    if (b === el.next) { next(); return; }
    if (state.running || state.solved || state.done) { return; }
    if (d.card) { addCard(d.card); }
    else if (b === el.go) { go(); }
    else if (b === el.hint) { state.hint = !state.hint; draw(); }
    else if (b === el.clear) { state.program = []; state.open = -1; state.sel = null; state.before = false; resetRobot(); draw(); }
    else if (d.edit === 'remove') { removeAt(state.sel.at, state.sel.sub); }
    else if (d.edit === 'before') { state.before = !state.before; draw(); }
    else if (d.times) {
      var it = state.program[Number(d.times)];
      it.n = it.n === 4 ? 2 : it.n + 1;
      resetRobot();
      draw();
    } else if (d.close) {
      var i = Number(d.close);
      state.open = -1;
      if (!state.program[i].body.length) { removeAt(i, -1); } else { draw(); }
    } else if (d.reopen) { state.open = Number(d.reopen); state.sel = null; state.before = false; draw(); }
    else if (d.at) {
      var same = state.sel && state.sel.at === Number(d.at) && state.sel.sub === Number(d.sub);
      state.sel = same ? null : { at: Number(d.at), sub: Number(d.sub) };
      state.before = false;
      draw();
      if (state.sel) { say('Tap a new card to swap it in, or pick a button below.'); }
    }
  }
  root.addEventListener('click', onClick);
  opts.addEventListener('click', onClick);

  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea, select')) { return; }
    if (e.metaKey || e.ctrlKey || e.altKey) { return; }
    var card = { ArrowUp: 'F', ArrowLeft: 'L', ArrowRight: 'R' }[e.key];
    if (card) {
      e.preventDefault();
      var b = el.cards.querySelector('[data-card="' + card + '"]');
      if (!b.disabled) { addCard(card); }
    } else if (e.key === 'Backspace' && !state.running && !state.solved && !state.done && state.program.length) {
      e.preventDefault();
      if (state.sel) { removeAt(state.sel.at, state.sel.sub); return; }
      var last = state.open >= 0 ? state.open : state.program.length - 1, it = state.program[last];
      removeAt(last, it.body && it.body.length ? it.body.length - 1 : -1);
    } else if (e.key === 'Enter' && !(e.target.closest && e.target.closest('button, a'))) {
      e.preventDefault();
      if (state.solved && !state.done) { next(); } else { go(); }
    }
  });

  newRound();
})();

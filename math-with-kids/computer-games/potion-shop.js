/* Potion Shop: a customer orders a number of drops, and the child pours from
   bottles to hit it exactly. The rules are in the pure functions at the top,
   which load without a browser; the rest draws the page and handles input. */
(function () {
  'use strict';

  var ROUND = 6;       // orders in a round
  var HINT_AFTER = 2;  // misses on one order before the hint shows by itself

  /* target: the smallest and largest order. bottles: how many are on the
     shelf. sizes: the smallest and largest bottle. start: the cauldron already
     holds some drops. equal: every pour is from the same bottle, and the
     number of pours is set. */
  var LEVELS = {
    1: { target: [5, 10], sizes: [1, 6], bottles: 4, note: 'Orders of 5 to 10 drops.' },
    2: { target: [11, 20], sizes: [2, 10], bottles: 4, note: 'Orders of 11 to 20 drops.' },
    3: { target: [8, 20], sizes: [1, 9], bottles: 4, start: true,
         note: 'The cauldron already has some drops. Orders of 8 to 20.' },
    4: { target: [6, 30], sizes: [2, 6], bottles: 4, equal: [2, 5],
         note: 'The same bottle every time, 2 to 5 pours.' }
  };

  function randInt(lo, hi, rng) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function shuffle(list, rng) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1)), t = out[i];
      out[i] = out[j]; out[j] = t;
    }
    return out;
  }
  function range(lo, hi) {
    var out = [];
    for (var i = lo; i <= hi; i++) { out.push(i); }
    return out;
  }
  function sum(list) { return list.reduce(function (a, b) { return a + b; }, 0); }

  /* The fewest pours that make n from these bottles, each used as often as
     needed, or null when no set of pours does. */
  function solve(n, bottles) {
    var best = [[]];
    for (var i = 1; i <= n; i++) {
      best[i] = null;
      bottles.forEach(function (b) {
        if (b <= i && best[i - b] && (!best[i] || best[i - b].length + 1 < best[i].length)) {
          best[i] = best[i - b].concat(b);
        }
      });
    }
    return best[n];
  }

  /* One order. solution: a list of pours that fills it. */
  function makeOrder(level, rng) {
    rng = rng || Math.random;
    var L = LEVELS[level];
    var sizes = shuffle(range(L.sizes[0], L.sizes[1]), rng).slice(0, L.bottles)
      .sort(function (a, b) { return a - b; });
    if (L.equal) {
      var size = sizes[randInt(0, sizes.length - 1, rng)], pours = randInt(L.equal[0], L.equal[1], rng);
      if (size * pours < L.target[0]) { return makeOrder(level, rng); }
      return { level: level, target: size * pours, start: 0, pours: pours, bottles: sizes,
               solution: range(1, pours).map(function () { return size; }) };
    }
    var target = randInt(L.target[0], L.target[1], rng);
    var start = L.start ? randInt(2, target - 3, rng) : 0;
    var need = target - start;
    var solution = solve(need, sizes);
    /* Two pours or more, so an order is never one bottle that already matches.
       Level 3 may be one pour, since finding the gap is the work there. */
    if (!solution || solution.length > 4 || (!L.start && (solution.length < 2 || sizes.indexOf(need) >= 0))) {
      return makeOrder(level, rng);
    }
    return { level: level, target: target, start: start, pours: 0, bottles: sizes, solution: solution };
  }

  function makeRound(level, rng) {
    var out = [], seen = {};
    while (out.length < ROUND) {
      var o = makeOrder(level, rng), k = o.target + '|' + o.start + '|' + o.pours;
      if (!seen[k]) { seen[k] = true; out.push(o); }
    }
    return out;
  }

  /* What is wrong with the pours when the child serves them, or 'right'. */
  function judge(order, poured) {
    var total = order.start + sum(poured);
    if (total > order.target) { return 'over'; }
    if (total < order.target) { return 'under'; }
    return order.pours && poured.length !== order.pours ? 'pours' : 'right';
  }

  function hintFor(order, poured) {
    var total = order.start + sum(poured), left = order.target - total;
    if (order.pours) {
      if (!poured.length) {
        return 'Pick a bottle and count by it ' + order.pours + ' times. For a bottle of ' + order.bottles[0] +
          ', that is ' + range(1, order.pours).map(function (i) { return i * order.bottles[0]; }).join(', ') + '.';
      }
      return poured.length + (poured.length === 1 ? ' pour' : ' pours') + ' so far makes ' + total + '. ' +
        (order.pours - poured.length) + ' to go.';
    }
    if (!left) { return 'The cauldron has ' + total + '. Serve it!'; }
    var stuck = !solve(left, order.bottles);
    return 'The cauldron has ' + total + '. It needs ' + left + ' more.' +
      (stuck ? ' No bottles make ' + left + ', so take back a pour.' : '');
  }

  var api = { LEVELS: LEVELS, solve: solve, makeOrder: makeOrder, makeRound: makeRound, judge: judge, hintFor: hintFor };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  if (typeof document === 'undefined') { globalThis.POTION_SHOP = api; return; }

  /* ---- The page ---- */

  var root = document.getElementById('ps-game');
  var opts = document.getElementById('ps-options');
  if (!root || !opts) { return; }

  var LEVEL_KEY = 'potion-shop-level';
  var CUSTOMERS = [['Harry', '⚡'], ['Ron', '♟️'], ['Hermione', '📚'], ['Hagrid', '🧔'], ['Luna', '🌙'],
                   ['Dobby', '🧦'], ['Neville', '🌱'], ['Ginny', '🧹'], ['Hedwig', '🦉']];
  /* A potion, and what the customer looks like after drinking it. */
  var POTIONS = [['Giggle Potion', '😂'], ['Sleepy Potion', '😴'], ['Frog Potion', '🐸'], ['Flying Potion', '🎈'],
                 ['Tiny Potion', '🐜'], ['Dragon Potion', '🐉'], ['Rainbow Potion', '🌈'], ['Ghost Potion', '👻'],
                 ['Cat Potion', '🐱'], ['Cold Potion', '🥶'], ['Star Potion', '🤩']];
  var COLOURS = ['#7b4fd6', '#d6336c', '#2e9e5b', '#e8590c'];

  function q(sel) { return root.querySelector(sel); }
  var el = {
    stars: q('.ps-stars'), count: q('.ps-count'), who: q('.ps-who'), order: q('.ps-order'), target: q('.ps-target'),
    cauldron: q('.ps-cauldron'), sum: q('.ps-sum'), status: q('.ps-status'), hintBox: q('.ps-hint-box'),
    shelf: q('.ps-shelf'), undo: q('.ps-undo'), serve: q('.ps-serve'), next: q('.ps-next'), hint: q('.ps-hint'),
    fresh: q('.ps-new'), note: opts.querySelector('.ps-note')
  };
  var level = 1, state;
  try { level = Number(window.localStorage.getItem(LEVEL_KEY)) || 1; } catch (e) { /* private mode */ }
  if (!LEVELS[level]) { level = 1; }

  function say(text) { el.status.textContent = text; }
  function drops(n) { return n + (n === 1 ? ' drop' : ' drops'); }

  function newRound() {
    var who = shuffle(CUSTOMERS, Math.random), what = shuffle(POTIONS, Math.random);
    state = { round: makeRound(level), at: 0, marks: [], done: false, hintOn: state ? state.hintOn : false,
              who: who, what: what };
    startOrder();
  }

  function startOrder() {
    state.poured = [];
    state.misses = 0;
    state.autoHint = false;
    state.served = false;
    draw();
    say(state.round[state.at].pours ? 'Pick one bottle. Every pour comes from it.' : 'Tap a bottle to pour it in.');
  }

  /* The drops in the cauldron, in frames of ten, or in one row a pour at the
     level with equal pours. Each pour has its bottle's colour. */
  function drawDrops(order) {
    var list = [], html = '', i;
    for (i = 0; i < order.start; i++) { list.push('#8a97a3'); }
    state.poured.forEach(function (n) {
      for (var k = 0; k < n; k++) { list.push(COLOURS[order.bottles.indexOf(n)]); }
    });
    function dot(c) { return '<span class="ps-dot"' + (c ? ' style="background:' + c + '"' : '') + '></span>'; }
    if (order.pours) {
      for (i = 0; i < order.pours; i++) {
        var n = state.poured[i] || 0, row = '';
        for (var k = 0; k < n; k++) { row += dot(COLOURS[order.bottles.indexOf(n)]); }
        html += '<div class="ps-pour"><span class="ps-pour-n">' + (i + 1) + '</span>' + row + '</div>';
      }
    } else {
      for (i = 0; i < order.target; i += 10) {
        var frame = '';
        for (var j = i; j < i + 10; j++) { frame += dot(list[j]); }
        html += '<div class="ps-frame">' + frame + '</div>';
      }
    }
    el.cauldron.innerHTML = html;
    el.cauldron.className = 'ps-cauldron' + (order.pours ? ' is-rows' : '');
    el.cauldron.setAttribute('aria-label', 'The cauldron: ' +
      ((order.start ? [order.start + ' to start'] : []).concat(state.poured).join(', then ') || 'empty'));
  }

  function draw() {
    var order = state.round[state.at], locked = state.served || state.done;
    var got = sum(state.marks), who = state.who[state.at], what = state.what[state.at];
    el.stars.innerHTML = '';
    for (var i = 0; i < ROUND; i++) {
      var s = document.createElement('span');
      s.className = 'ps-slot' + (state.marks[i] ? ' is-full' : '');
      s.textContent = '★';
      el.stars.appendChild(s);
    }
    el.stars.setAttribute('aria-label', got + ' of ' + ROUND + ' stars');
    el.count.textContent = 'Customer ' + (state.at + 1) + ' of ' + ROUND;
    el.who.textContent = state.served ? what[1] : who[1];
    el.who.classList.toggle('is-changed', state.served);
    el.order.textContent = who[0] + ' wants a ' + what[0] + '.';
    el.target.textContent = drops(order.target) + (order.pours ? ' in ' + order.pours + ' pours' : '');
    drawDrops(order);
    var parts = (order.start ? [order.start] : []).concat(state.poured);
    el.sum.textContent = parts.length ? parts.join(' + ') + (state.served ? ' = ' + order.target : '') : '';

    el.shelf.innerHTML = '';
    order.bottles.forEach(function (n, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ps-bottle';
      b.dataset.pour = n;
      b.style.setProperty('--ps-bottle', COLOURS[i]);
      b.innerHTML = '<span class="ps-size">' + n + '</span>';
      b.setAttribute('aria-label', 'Pour ' + drops(n));
      b.disabled = locked || !!(order.pours && state.poured.length &&
        (state.poured[0] !== n || state.poured.length >= order.pours));
      el.shelf.appendChild(b);
    });
    el.undo.disabled = locked || !state.poured.length;
    el.serve.hidden = locked;
    el.serve.disabled = !state.poured.length;
    el.next.hidden = !state.served || state.done;
    el.next.textContent = state.at === ROUND - 1 ? 'See the stars' : 'Next customer';
    var show = !locked && (state.hintOn || state.autoHint);
    el.hint.disabled = locked;
    el.hint.setAttribute('aria-pressed', String(show || state.hintOn));
    el.hintBox.hidden = !show;
    el.hintBox.textContent = show ? hintFor(order, state.poured) : '';
    opts.querySelectorAll('[data-level]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.level) === level));
    });
    el.note.textContent = 'Level ' + level + ': ' + LEVELS[level].note;
  }

  function miss(text) {
    state.misses += 1;
    if (state.misses >= HINT_AFTER) { state.autoHint = true; }
    draw();
    say(text);
    el.cauldron.classList.remove('is-shaking');
    void el.cauldron.offsetWidth; // restart the animation
    el.cauldron.classList.add('is-shaking');
  }

  function pour(n) {
    var order = state.round[state.at];
    if (state.served || state.done) { return; }
    var b = el.shelf.querySelector('[data-pour="' + n + '"]');
    if (!b || b.disabled) { return; }
    /* A pour that would go over spills and is not kept, so the child can carry
       on from the drops already there. */
    if (judge(order, state.poured.concat(n)) === 'over') {
      miss('Fizz! ' + drops(n) + ' would be too many, so they spilled.' +
        (order.pours ? ' Take back the pours to try another bottle.' : ''));
      return;
    }
    state.poured.push(n);
    draw();
    say(order.pours && state.poured.length === order.pours ? 'That is ' + order.pours + ' pours. Is it ready to serve?'
                                                           : 'Pour more, or serve it.');
  }

  function serve() {
    var order = state.round[state.at];
    if (state.served || state.done || !state.poured.length) { return; }
    var verdict = judge(order, state.poured);
    if (verdict === 'right') {
      state.served = true;
      state.marks.push(state.misses ? 0 : 1);
      draw();
      say('Perfect! ' + state.who[state.at][0] + ' drinks it up.' + (state.misses ? '' : ' A star for you.'));
    } else if (verdict === 'pours') {
      miss('That is ' + order.target + ', but it has to be ' + order.pours + ' pours. Try another bottle.');
    } else {
      miss('Not enough yet. The order is ' + drops(order.target) + '.');
    }
  }

  function next() {
    if (state.at < ROUND - 1) { state.at += 1; startOrder(); return; }
    state.done = true;
    draw();
    var got = sum(state.marks);
    say('The shop is closed. You got ' + got + ' star' + (got === 1 ? '' : 's') + ' out of ' + ROUND +
      '. Press New round to play again.');
  }

  function undo() {
    if (state.served || state.done || !state.poured.length) { return; }
    state.poured.pop();
    draw();
    say('Took back the last pour.');
  }

  function onClick(e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    if (b.dataset.pour) { pour(Number(b.dataset.pour)); }
    else if (b.dataset.level) {
      level = Number(b.dataset.level);
      try { window.localStorage.setItem(LEVEL_KEY, level); } catch (err) { /* private mode */ }
      newRound();
    }
    else if (b === el.undo) { undo(); }
    else if (b === el.serve) { serve(); }
    else if (b === el.next) { next(); }
    else if (b === el.fresh) { newRound(); }
    else if (b === el.hint) {
      state.hintOn = !(state.hintOn || state.autoHint);
      state.autoHint = false;
      draw();
    }
  }
  root.addEventListener('click', onClick);
  opts.addEventListener('click', onClick);

  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea, select')) { return; }
    if (e.metaKey || e.ctrlKey || e.altKey) { return; }
    if (/^[0-9]$/.test(e.key)) { pour(e.key === '0' ? 10 : Number(e.key)); }
    else if (e.key === 'Backspace') { e.preventDefault(); undo(); }
    else if (e.key === 'Enter' && !(e.target.closest && e.target.closest('button, a'))) {
      e.preventDefault();
      if (state.served && !state.done) { next(); } else { serve(); }
    }
  });

  newRound();
})();

/* Flash cards: one adding, taking-away, times or dividing fact at a time, and
   the child types the answer. The rules are in the pure functions at the top,
   which load in Node without a browser; the rest draws the page and handles
   input. */
(function () {
  'use strict';

  var SHOW_ANSWER_AFTER = 3; // wrong tries on one card before the answer shows
  var TRIES_FOR_NEW = 50;    // attempts at a card not yet used this round

  var SIGN = { add: '+', sub: '−', mul: '×', div: '÷' };

  /* The numbers each level draws from. Taking away undoes an adding fact and
     dividing undoes a times fact, so no answer is negative or a fraction.
     add, sub: the two numbers that are added, or that make up the total.
     mul, div: the two factors; for div the second is the divisor. */
  var LEVELS = {
    1: { add: [[0, 5], [0, 5]],   mul: [[1, 5], [1, 5]] },
    2: { add: [[0, 10], [0, 10]], mul: [[0, 10], [1, 10]] },
    3: { add: [[10, 89], [1, 10]], mul: [[2, 12], [2, 12]] }
  };

  /* What each level covers, in words, for the line under the settings. */
  var RANGES = {
    1: { add: 'adding within 10', sub: 'taking away within 10',
         mul: 'times tables to 5 × 5', div: 'dividing up to 25 ÷ 5' },
    2: { add: 'adding within 20', sub: 'taking away within 20',
         mul: 'times tables to 10 × 10', div: 'dividing up to 100 ÷ 10' },
    3: { add: 'adding within 100', sub: 'taking away within 100',
         mul: 'times tables to 12 × 12', div: 'dividing up to 144 ÷ 12' }
  };

  function randInt(lo, hi, rng) {
    return lo + Math.floor(rng() * (hi - lo + 1));
  }

  function pickFrom(list, rng) {
    return list[Math.floor(rng() * list.length)];
  }

  /* At level 3 the second number added runs up to 99 minus the first, so the
     total stays within 100. */
  function addPair(level, rng) {
    var r = LEVELS[level].add;
    var a = randInt(r[0][0], r[0][1], rng);
    var b = level === 3 ? randInt(r[1][0], 99 - a, rng) : randInt(r[1][0], r[1][1], rng);
    return rng() < 0.5 ? [a, b] : [b, a];
  }

  function makeCard(op, level, rng) {
    var m = LEVELS[level].mul;
    var p;
    if (op === 'add') {
      p = addPair(level, rng);
      return { op: op, a: p[0], b: p[1], answer: p[0] + p[1] };
    }
    if (op === 'sub') {
      p = addPair(level, rng);
      return { op: op, a: p[0] + p[1], b: p[1], answer: p[0] };
    }
    var x = randInt(m[0][0], m[0][1], rng);
    var y = randInt(m[1][0], m[1][1], rng);
    if (op === 'mul') {
      return rng() < 0.5
        ? { op: op, a: x, b: y, answer: x * y }
        : { op: op, a: y, b: x, answer: x * y };
    }
    return { op: 'div', a: x * y, b: y, answer: x };
  }

  function cardText(card) {
    return card.a + ' ' + SIGN[card.op] + ' ' + card.b;
  }

  /* settings.ops: a list of 'add', 'sub', 'mul', 'div', at least one.
     settings.level: 1, 2 or 3. settings.length: cards in a round.
     Each card's operation is drawn at random from settings.ops, and a round
     does not repeat a card while there are new ones left to draw. */
  function makeDeck(settings, rng) {
    rng = rng || Math.random;
    var deck = [];
    var seen = {};
    for (var i = 0; i < settings.length; i++) {
      var card;
      for (var t = 0; t < TRIES_FOR_NEW; t++) {
        card = makeCard(pickFrom(settings.ops, rng), settings.level, rng);
        if (!seen[cardText(card)]) { break; }
      }
      seen[cardText(card)] = true;
      deck.push(card);
    }
    return deck;
  }

  function shuffle(list, rng) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  var DOTS_UP_TO = 20;  // adding and taking away draw dots up to this many
  var GRID_UP_TO = 100; // times and dividing draw a grid up to this many dots

  function tens(n) { return n - n % 10; }

  function dotWord(n) { return n + (n === 1 ? ' dot' : ' dots'); }

  /* The hint for a card. Small cards get a picture to count, and big ones a
     way to break the sum into easier steps. The hint never states the answer.
     text: what the hint says.
     dots: for adding and taking away, a list of 'a', 'b' or 'x' (crossed out).
     grid: for times and dividing, { rows, cols }. */
  function hintFor(card) {
    var a = card.a, b = card.b;
    var big = Math.max(a, b), small = Math.min(a, b);
    var dots = [];
    var i;
    if (card.op === 'add') {
      if (card.answer <= DOTS_UP_TO) {
        for (i = 0; i < a; i++) { dots.push('a'); }
        for (i = 0; i < b; i++) { dots.push('b'); }
        return { text: dotWord(a) + ' and ' + b + ' more. Count them all.', dots: dots };
      }
      if (small < 10) {
        return { text: 'Start at ' + big + ' and count on ' + small + '.' };
      }
      return { text: 'Add the tens: ' + tens(big) + ' + ' + tens(small) + ' = ' +
               (tens(big) + tens(small)) + '. Then add the ones: ' +
               (big % 10) + ' + ' + (small % 10) + '.' };
    }
    if (card.op === 'sub') {
      if (a <= DOTS_UP_TO) {
        for (i = 0; i < a - b; i++) { dots.push('a'); }
        for (i = 0; i < b; i++) { dots.push('x'); }
        return { text: dotWord(a) + ', and ' + (b ? b : 'none') +
                 ' crossed out. How many are left?', dots: dots };
      }
      if (b < 10) {
        return { text: 'Start at ' + a + ' and count back ' + b + '.' };
      }
      return { text: 'Take away the tens first: ' + a + ' − ' + tens(b) + ' = ' +
               (a - tens(b)) + '.' +
               (b % 10 ? ' Then take away ' + (b % 10) + ' more.' : '') };
    }
    if (card.op === 'mul') {
      if (a === 0 || b === 0) {
        return { text: a === 0 ? 'Zero groups of ' + b + '. How many is that?'
                               : a + ' groups of zero. How many is that?' };
      }
      if (card.answer <= GRID_UP_TO) {
        /* Laid out wider than tall, so a card like 10 × 1 does not push the
           keypad off a phone screen. */
        return { text: a + ' groups of ' + b + '. Count the dots, or count by ' + b + 's.',
                 grid: { rows: small, cols: big } };
      }
      return b > 10
        ? { text: a + ' × ' + b + ' is ' + a + ' × 10 plus ' + a + ' × ' + (b - 10) + '.' }
        : { text: a + ' × ' + b + ' is 10 × ' + b + ' plus ' + (a - 10) + ' × ' + b + '.' };
    }
    if (a === 0) {
      return { text: 'No dots at all. How many groups of ' + b + ' can you make?' };
    }
    if (a <= GRID_UP_TO) {
      return { text: dotWord(a) + ' in rows of ' + b + '. How many rows?',
               grid: { rows: card.answer, cols: b } };
    }
    return { text: 'Count by ' + b + 's until you reach ' + a + ': ' + b + ', ' +
             2 * b + ', ' + 3 * b + ', …' };
  }

  /* One star for a right answer on the first try, half a star after that. */
  function starsFor(wrongTries) {
    return wrongTries === 0 ? 1 : 0.5;
  }

  function formatStars(n) {
    var whole = Math.floor(n);
    var half = n - whole >= 0.5;
    if (!half) { return String(whole); }
    return (whole ? whole : '') + '½';
  }

  var api = { LEVELS: LEVELS, RANGES: RANGES, makeCard: makeCard, makeDeck: makeDeck,
              cardText: cardText, hintFor: hintFor, shuffle: shuffle, starsFor: starsFor,
              formatStars: formatStars };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    return;
  }

  /* ---- The page ---- */

  var root = document.getElementById('fc-game');
  var opts = document.getElementById('fc-options');
  if (!root || !opts) { return; }

  var settings = { ops: ['add'], level: 1, length: 10 };
  var state;
  var PRAISE = ['Yes!', 'Nice!', 'You got it!', 'Great!', 'Right!', 'Super!'];

  var el = {
    range: opts.querySelector('.fc-range'),
    stars: root.querySelector('.fc-stars'),
    card: root.querySelector('.fc-card'),
    count: root.querySelector('.fc-count'),
    status: root.querySelector('.fc-status'),
    review: root.querySelector('.fc-review'),
    hintBox: root.querySelector('.fc-hint-box'),
    keypad: root.querySelector('.fc-keypad'),
    hint: root.querySelector('.fc-hint'),
    retry: root.querySelector('.fc-retry'),
    again: root.querySelector('.fc-new')
  };

  /* A round from a given deck, used both for a fresh round and for trying
     the missed cards again. */
  function start(deck, retrying) {
    state = {
      deck: deck,
      at: 0,
      typed: '',
      wrong: 0,
      firstWrong: null, // the first wrong answer typed on this card
      hintOn: state ? state.hintOn : false, // Hint button: stays on from card to card
      autoHint: false,  // shown after two wrong tries, for this card only
      marks: [],        // stars earned on each card: 1 or 0.5
      missed: [],       // { card, said } for each card not right first time
      retrying: retrying,
      done: false,
      flipped: false
    };
    say(retrying ? 'These are the ones to practice.' : 'Type the answer, then press Check.');
    draw();
  }

  function newRound() {
    start(makeDeck(settings), false);
  }

  function drawRange() {
    var r = RANGES[settings.level];
    var words = ['add', 'sub', 'mul', 'div']
      .filter(function (op) { return settings.ops.indexOf(op) >= 0; })
      .map(function (op) { return r[op]; });
    var text = words.join(', ');
    el.range.textContent = text.charAt(0).toUpperCase() + text.slice(1) + '.';
  }

  function draw() {
    drawStars();
    el.keypad.classList.toggle('is-off', state.done);
    el.retry.hidden = !(state.done && state.missed.length);
    el.hint.disabled = state.done;
    el.hint.setAttribute('aria-pressed', String(state.hintOn));
    drawHint();
    if (state.done) {
      el.card.hidden = true;
      el.count.textContent = '';
      drawReview();
      return;
    }
    var card = state.deck[state.at];
    el.card.hidden = false;
    el.review.hidden = true;
    el.card.innerHTML = '<span class="fc-problem">' + cardText(card) + ' =</span> ' +
      '<span class="fc-answer">' + (state.typed || '?') + '</span>';
    el.card.setAttribute('aria-label', cardText(card) + ' equals ' + (state.typed || 'what?'));
    el.card.classList.toggle('is-flipping', state.flipped);
    state.flipped = false;
    el.count.textContent = 'Card ' + (state.at + 1) + ' of ' + state.deck.length;
  }

  function drawHint() {
    var show = !state.done && (state.hintOn || state.autoHint);
    el.hintBox.hidden = !show;
    if (!show) { el.hintBox.innerHTML = ''; return; }
    var h = hintFor(state.deck[state.at]);
    var html = '';
    if (h.dots) {
      /* Adding draws each number as its own block, with a plus between them.
         Taking away draws one block, since the crossed-out dots are part of
         the number at the start. */
      var block = function (list) {
        return '<div class="fc-dots">' + list.map(function (d) {
          return '<span class="fc-dot is-' + d + '"></span>';
        }).join('') + '</div>';
      };
      var first = h.dots.filter(function (d) { return d !== 'b'; });
      var second = h.dots.filter(function (d) { return d === 'b'; });
      html += '<div class="fc-blocks" aria-hidden="true">' + block(first) +
        (second.length ? '<span class="fc-plus">+</span>' + block(second) : '') + '</div>';
    } else if (h.grid) {
      html += '<div class="fc-grid" aria-hidden="true" style="grid-template-columns: repeat(' +
        h.grid.cols + ', 1fr)">' +
        new Array(h.grid.rows * h.grid.cols + 1).join('<span class="fc-dot is-a"></span>') +
        '</div>';
    }
    el.hintBox.innerHTML = html + '<p>' + h.text + '</p>';
  }

  function total() {
    return state.marks.reduce(function (a, b) { return a + b; }, 0);
  }

  function drawStars() {
    var n = state.deck.length;
    el.stars.setAttribute('aria-label', formatStars(total()) + ' of ' + n + ' stars');
    var html = '';
    for (var i = 0; i < n; i++) {
      var m = state.marks[i];
      html += '<span class="fc-slot' +
        (m === 1 ? ' is-full' : m === 0.5 ? ' is-half' : '') + '">★</span>';
    }
    el.stars.innerHTML = html;
  }

  /* The end of a round lists every card that was not right on the first try,
     with the right answer and the first answer the child typed. */
  function drawReview() {
    el.review.hidden = false;
    if (!state.missed.length) {
      el.review.innerHTML = '<p>Every card right on the first try!</p>';
      return;
    }
    var html = '<p>To practice:</p><ul>';
    state.missed.forEach(function (m) {
      html += '<li><span class="fc-fact">' + cardText(m.card) + ' = ' + m.card.answer +
        '</span> <span class="fc-said">you said ' + m.said + '</span></li>';
    });
    el.review.innerHTML = html + '</ul>';
  }

  function say(text) {
    el.status.textContent = text;
  }

  function press(key) {
    if (state.done) { return; }
    if (key === 'back') {
      state.typed = state.typed.slice(0, -1);
    } else if (key === 'go') {
      check();
      return;
    } else if (state.typed.length < 3) {
      state.typed = state.typed === '0' ? key : state.typed + key;
    }
    draw();
  }

  function check() {
    if (state.typed === '') { return; }
    var card = state.deck[state.at];
    if (Number(state.typed) === card.answer) {
      state.marks.push(starsFor(state.wrong));
      if (state.wrong) { state.missed.push({ card: card, said: state.firstWrong }); }
      var half = state.wrong > 0;
      state.at += 1;
      state.typed = '';
      state.wrong = 0;
      state.firstWrong = null;
      state.autoHint = false;
      state.flipped = true;
      if (state.at >= state.deck.length) {
        state.done = true;
        var t = total();
        say('You got ' + formatStars(t) + ' star' + (t === 1 ? '' : 's') +
            ' out of ' + state.deck.length + '.' +
            (state.missed.length ? ' Press Try these again to practice the ones below.'
                                 : ' Press New round to play again.'));
      } else if (half) {
        say('You got it! Half a star for that one.');
      } else {
        say(PRAISE[Math.floor(Math.random() * PRAISE.length)]);
      }
    } else {
      if (state.firstWrong === null) { state.firstWrong = state.typed; }
      state.wrong += 1;
      state.typed = '';
      if (state.wrong >= SHOW_ANSWER_AFTER) {
        say('It’s ' + card.answer + '. Type ' + card.answer + ' to go on.');
      } else if (state.wrong === 2) {
        state.autoHint = true;
        say('Not quite. Here is a hint.');
      } else {
        say('Not quite. Try again.');
      }
      el.card.classList.remove('is-shaking');
      void el.card.offsetWidth; // restart the animation
      el.card.classList.add('is-shaking');
    }
    draw();
  }

  /* Single-choice buttons: each group holds one pressed button. */
  function pick(group, value) {
    opts.querySelectorAll('[data-' + group + ']').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset[group] === value));
    });
  }

  /* Operation buttons switch on and off, and the last one on stays on. */
  function toggleOp(b) {
    var op = b.dataset.op;
    var i = settings.ops.indexOf(op);
    if (i >= 0) {
      if (settings.ops.length === 1) { return; }
      settings.ops.splice(i, 1);
    } else {
      settings.ops.push(op);
    }
    b.setAttribute('aria-pressed', String(i < 0));
    drawRange();
    newRound();
  }

  function onClick(e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    if (b.dataset.key) { press(b.dataset.key); }
    else if (b.dataset.op) { toggleOp(b); }
    else if (b.dataset.level) {
      settings.level = Number(b.dataset.level);
      pick('level', b.dataset.level);
      drawRange();
      newRound();
    } else if (b.dataset.length) {
      settings.length = Number(b.dataset.length);
      pick('length', b.dataset.length);
      newRound();
    } else if (b === el.hint) {
      state.hintOn = !(state.hintOn || state.autoHint);
      state.autoHint = false;
      draw();
    } else if (b === el.retry) {
      start(shuffle(state.missed.map(function (m) { return m.card; }), Math.random), true);
    } else if (b === el.again) {
      newRound();
    }
  }

  root.addEventListener('click', onClick);
  opts.addEventListener('click', onClick);

  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea, select')) { return; }
    if (/^[0-9]$/.test(e.key)) { press(e.key); }
    else if (e.key === 'Backspace') { press('back'); e.preventDefault(); }
    else if (e.key === 'Enter') { press('go'); e.preventDefault(); }
  });

  drawRange();
  newRound();
})();

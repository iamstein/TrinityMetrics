/* Skip-counting hop: a character hops along a row of stones, and the child
   types the number on the next stone. The rules are in the pure functions at
   the top, which load in Node without a browser; the rest draws the page and
   handles input. */
(function () {
  'use strict';

  var CHARACTERS = [
    { emoji: '🐸', name: 'frog' },
    { emoji: '🐰', name: 'bunny' },
    { emoji: '🦘', name: 'kangaroo' },
    { emoji: '🐢', name: 'turtle' },
    { emoji: '🦖', name: 'dinosaur' },
    { emoji: '🐱', name: 'cat' },
    { emoji: '🤖', name: 'robot' },
    { emoji: '🐝', name: 'bee' },
    { emoji: '🦄', name: 'unicorn' },
    { emoji: '🐧', name: 'penguin' },
    { emoji: '🐶', name: 'puppy' },
    { emoji: '🐙', name: 'octopus' }
  ];
  var GIVEN = 3;          // numbers already on the stones when a round starts
  var DOWN_HOPS = [8, 12]; // a count-down round lasts this many hops, at random
  var ANY_START_MAX = 20; // highest random starting number when counting up
  var SHOW_ANSWER_AFTER = 3; // wrong tries on one stone before the answer shows
  var VISIBLE = 5;        // stones on screen: the last four numbers and the blank

  function randInt(lo, hi, rng) {
    return lo + Math.floor(rng() * (hi - lo + 1));
  }

  /* settings.size: 1 to 9, or 0 for a random size.
     settings.direction: 'up', 'down' or 'both'.
     settings.timesTable: start at the size when counting up, and land on 0
     when counting down, so every number is in that times table. */
  function makeRound(settings, rng) {
    rng = rng || Math.random;
    var size = settings.size || randInt(1, 9, rng);
    var dir = settings.direction === 'both'
      ? (rng() < 0.5 ? 'up' : 'down')
      : settings.direction;
    var start;
    if (dir === 'up') {
      start = settings.timesTable ? size : randInt(0, ANY_START_MAX, rng);
    } else {
      var hops = randInt(DOWN_HOPS[0], DOWN_HOPS[1], rng);
      start = size * hops + (settings.timesTable ? 0 : randInt(0, size - 1, rng));
    }
    return {
      size: size,
      step: dir === 'up' ? size : -size,
      start: start,
      character: CHARACTERS[randInt(0, CHARACTERS.length - 1, rng)]
    };
  }

  function term(round, i) {
    return round.start + i * round.step;
  }

  /* A count-down round ends when the next number would be below zero. A
     count-up round goes on as long as the child wants. */
  function isFinished(round, filled) {
    return round.step < 0 && term(round, filled) < 0;
  }

  var api = { makeRound: makeRound, term: term, isFinished: isFinished,
              GIVEN: GIVEN, CHARACTERS: CHARACTERS };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    return;
  }

  /* ---- The page ---- */

  var root = document.getElementById('hop-game');
  if (!root) { return; }

  var settings = { size: 0, direction: 'up', timesTable: false };
  var state;
  var PRAISE = ['Yes!', 'Hop!', 'Nice!', 'You got it!', 'Boing!', 'Great counting!'];

  var el = {
    track: root.querySelector('.hop-track'),
    status: root.querySelector('.hop-status'),
    stars: root.querySelector('.hop-stars'),
    rule: root.querySelector('.hop-rule'),
    keypad: root.querySelector('.hop-keypad'),
    hint: root.querySelector('.hop-hint'),
    again: root.querySelector('.hop-new')
  };

  function newRound() {
    state = {
      round: makeRound(settings),
      filled: GIVEN,
      typed: '',
      wrong: 0,
      hint: false,
      stars: 0,
      done: false,
      hopped: false
    };
    say('Here comes a ' + state.round.character.name +
        '! What number comes next?');
    draw();
  }

  function stepLabel() {
    return (state.round.step > 0 ? '+' : '−') + state.round.size;
  }

  function draw() {
    var r = state.round;
    var last = state.done ? state.filled - 1 : state.filled;
    var first = Math.max(0, last - (VISIBLE - 1));
    var html = '';
    for (var i = first; i <= last; i++) {
      if (i > first) {
        html += '<span class="hop-jump" aria-hidden="true">' +
          (state.hint ? stepLabel() : '') + '</span>';
      }
      var blank = i === state.filled && !state.done;
      var here = i === state.filled - 1;
      html += '<span class="hop-stone' + (blank ? ' is-blank' : '') + '">';
      if (here) {
        html += '<span class="hop-char' + (state.hopped ? ' is-hopping' : '') +
          '" aria-hidden="true">' + r.character.emoji + '</span>';
      }
      html += '<span class="hop-num">' +
        (blank ? (state.typed || '?') : term(r, i)) + '</span></span>';
    }
    el.track.innerHTML = html;
    el.track.setAttribute('aria-label', 'Numbers so far: ' +
      Array.from({ length: state.filled }, function (_, i) { return term(r, i); })
        .slice(-VISIBLE).join(', '));
    el.stars.textContent = state.stars ? '⭐ ' + state.stars : '';
    el.rule.textContent = state.hint
      ? 'Each hop is ' + stepLabel() + '.'
      : '';
    el.keypad.classList.toggle('is-off', state.done);
    el.hint.disabled = state.done;
    state.hopped = false;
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
    } else if (state.typed.length < 4) {
      state.typed = state.typed === '0' ? key : state.typed + key;
    }
    draw();
  }

  function check() {
    if (state.typed === '') { return; }
    var want = term(state.round, state.filled);
    if (Number(state.typed) === want) {
      state.filled += 1;
      state.stars += 1;
      state.typed = '';
      state.wrong = 0;
      state.hopped = true;
      if (isFinished(state.round, state.filled)) {
        state.done = true;
        say('You hopped all the way down! Press New round to play again.');
      } else if (state.stars % 10 === 0) {
        say(state.stars + ' in a row! Keep going?');
      } else {
        say(PRAISE[Math.floor(Math.random() * PRAISE.length)]);
      }
    } else {
      state.wrong += 1;
      state.typed = '';
      if (state.wrong >= SHOW_ANSWER_AFTER) {
        state.hint = true;
        say('It’s ' + want + '. Type ' + want + ' to keep hopping.');
      } else if (state.wrong === 2) {
        state.hint = true;
        say('Look at the hops. Each one is ' + stepLabel() + '.');
      } else {
        say('Not quite. How much does it change each time?');
      }
      el.track.classList.remove('is-shaking');
      void el.track.offsetWidth; // restart the animation
      el.track.classList.add('is-shaking');
    }
    draw();
  }

  /* Choice buttons: each group holds one pressed button. */
  function pick(group, value) {
    root.querySelectorAll('[data-' + group + ']').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset[group] === value));
    });
  }

  root.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    if (b.dataset.key) { press(b.dataset.key); }
    else if (b.dataset.size !== undefined) {
      settings.size = Number(b.dataset.size);
      pick('size', b.dataset.size);
      newRound();
    } else if (b.dataset.direction) {
      settings.direction = b.dataset.direction;
      pick('direction', b.dataset.direction);
      newRound();
    } else if (b === el.hint) {
      state.hint = !state.hint;
      draw();
    } else if (b === el.again) {
      newRound();
    }
  });

  root.querySelector('.hop-times').addEventListener('change', function (e) {
    settings.timesTable = e.target.checked;
    newRound();
  });

  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea, select')) { return; }
    if (/^[0-9]$/.test(e.key)) { press(e.key); }
    else if (e.key === 'Backspace') { press('back'); e.preventDefault(); }
    else if (e.key === 'Enter') { press('go'); e.preventDefault(); }
  });

  newRound();
})();

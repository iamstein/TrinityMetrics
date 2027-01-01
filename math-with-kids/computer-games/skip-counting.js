/* Skip-counting hop: a character hops along a row of stones, and the child
   types the number on the next stone. The rules are in the pure functions at
   the top, which load in Node without a browser; the rest draws the page and
   handles input. */
(function () {
  'use strict';

  /* The characters, names and story parts are in skip-counting-stories.js,
     which the page loads first. */
  var STORIES = (typeof module !== 'undefined' && module.exports)
    ? require('./skip-counting-stories.js')
    : window.HOP_STORIES;

  function pickFrom(list, rng) {
    return list[Math.floor(rng() * list.length)];
  }

  function fill(text, character) {
    return text.replace(/\{name\}/g, character.name)
      .replace(/\{animal\}/g, character.animal)
      .replace(/\{move\}/g, character.move);
  }

  /* A character for one round: an emoji, a random name, and one of the places
     it can go, which decides how it moves and which stories fit. */
  function makeCharacter(dir, rng) {
    var c = pickFrom(STORIES.characters, rng);
    var place = pickFrom(Object.keys(c[2]), rng);
    var character = { emoji: c[0], animal: c[1], name: pickFrom(STORIES.names, rng),
                      place: place, move: c[2][place] };
    var story = pickFrom(STORIES.stories[place][dir], rng);
    return { character: character,
             story: [fill(story[0], character), fill(story[1], character)] };
  }

  var GIVEN = 3;          // numbers already on the stones when a round starts
  var DOWN_HOPS = [8, 12]; // with no limit, a count-down round lasts this many hops, at random
  var ANY_START_MAX = 20; // highest random starting number when counting up
  var SHOW_ANSWER_AFTER = 3; // wrong tries on one stone before the answer shows
  var VISIBLE = 5;        // stones on screen: the last four numbers and the blank

  function randInt(lo, hi, rng) {
    return lo + Math.floor(rng() * (hi - lo + 1));
  }

  /* settings.sizes: the sizes to pick from, each 1 to 9, or an empty list for
     any of them.
     settings.direction: 'up', 'down' or 'both'.
     settings.timesTable: start at the size when counting up, and land on 0
     when counting down, so every number is in that times table.
     settings.length: answers in a round, or 0 for no limit. A count-down
     round with a limit starts high enough to last exactly that many. */
  function makeRound(settings, rng) {
    rng = rng || Math.random;
    var size = settings.sizes.length ? pickFrom(settings.sizes, rng) : randInt(1, 9, rng);
    var length = settings.length || 0;
    var dir = settings.direction === 'both'
      ? (rng() < 0.5 ? 'up' : 'down')
      : settings.direction;
    var cast = makeCharacter(dir, rng);
    var start;
    if (dir === 'up') {
      start = settings.timesTable ? size : randInt(0, ANY_START_MAX, rng);
    } else {
      var hops = length ? length + GIVEN - 1 : randInt(DOWN_HOPS[0], DOWN_HOPS[1], rng);
      start = size * hops + (settings.timesTable ? 0 : randInt(0, size - 1, rng));
    }
    return {
      size: size,
      step: dir === 'up' ? size : -size,
      start: start,
      length: length,
      character: cast.character,
      story: cast.story
    };
  }

  function term(round, i) {
    return round.start + i * round.step;
  }

  /* A round ends after its set number of answers. A count-down round with no
     limit ends when the next number would be below zero, and a count-up round
     with no limit goes on as long as the child wants. */
  function isFinished(round, filled) {
    if (round.length && filled - GIVEN >= round.length) { return true; }
    return round.step < 0 && term(round, filled) < 0;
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

  var api = { makeRound: makeRound, term: term, isFinished: isFinished,
              starsFor: starsFor, formatStars: formatStars,
              fill: fill, GIVEN: GIVEN, STORIES: STORIES };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    return;
  }

  /* ---- The page ---- */

  var root = document.getElementById('hop-game');
  if (!root) { return; }
  /* The settings sit further down the page, under their own heading. */
  var options = document.getElementById('hop-options') || root;

  var settings = { sizes: [], direction: 'both', timesTable: true, length: 10 };
  var state;
  var PRAISE = ['Yes!', 'Hop!', 'Nice!', 'You got it!', 'Boing!', 'Great counting!',
                'Keep going, NAME!', 'NAME is on the way!'];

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
      marks: [],   // stars earned on each answer: 1 or 0
      done: false,
      hopped: false
    };
    say(state.round.story[0] + ' What number comes next?');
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
    drawStars();
    el.rule.textContent = state.hint
      ? 'Each hop is ' + stepLabel() + '.'
      : '';
    el.keypad.classList.toggle('is-off', state.done);
    el.hint.disabled = state.done;
    state.hopped = false;
  }

  function total() {
    return state.marks.reduce(function (a, b) { return a + b; }, 0);
  }

  /* With a set round length, one slot per answer: full or empty. With
     no limit, a running count. */
  function drawStars() {
    var n = state.round.length;
    var label = formatStars(total()) + (n ? ' of ' + n : '') + ' stars';
    el.stars.setAttribute('aria-label', label);
    if (!n) {
      el.stars.innerHTML = state.marks.length
        ? '<span class="hop-slot is-full">★</span> ' + formatStars(total())
        : '';
      return;
    }
    var html = '';
    for (var i = 0; i < n; i++) {
      var m = state.marks[i];
      html += '<span class="hop-slot' +
        (m === 1 ? ' is-full' : '') + '">★</span>';
    }
    el.stars.innerHTML = html;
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
      state.marks.push(starsFor(state.wrong));
      state.filled += 1;
      state.typed = '';
      state.wrong = 0;
      state.hopped = true;
      var got = state.marks[state.marks.length - 1] === 1
        ? '' : ' No star for that one.';
      if (isFinished(state.round, state.filled)) {
        state.done = true;
        say(state.round.story[1] + ' ' +
            'You got ' + formatStars(total()) + ' star' + (total() === 1 ? '' : 's') +
            (state.round.length ? ' out of ' + state.round.length : '') +
            '. Press New round to play again.');
      } else if (!state.round.length && state.marks.length % 10 === 0) {
        say(state.round.character.name + ' has hopped ' + state.marks.length +
            ' times! Keep going?' + got);
      } else if (got) {
        say('You got it!' + got);
      } else {
        say(PRAISE[Math.floor(Math.random() * PRAISE.length)]
          .replace('NAME', state.round.character.name));
      }
    } else {
      state.wrong += 1;
      state.typed = '';
      if (state.wrong >= SHOW_ANSWER_AFTER) {
        state.hint = true;
        say('It’s ' + want + '. Type ' + want + ' to help ' +
            state.round.character.name + ' keep hopping.');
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
    options.querySelectorAll('[data-' + group + ']').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset[group] === value));
    });
  }

  /* Hop sizes turn on and off one by one, and each round uses one of those
     that are on. None on means Any. A round that is under way goes on if its
     size is still allowed, so a second size can be added without losing
     stars. */
  function pickSize(size) {
    var i = settings.sizes.indexOf(size);
    if (size === 0) { settings.sizes = []; }
    else if (i >= 0) { settings.sizes.splice(i, 1); }
    else { settings.sizes.push(size); }
    options.querySelectorAll('[data-size]').forEach(function (b) {
      var n = Number(b.dataset.size);
      b.setAttribute('aria-pressed', String(
        n ? settings.sizes.indexOf(n) >= 0 : !settings.sizes.length));
    });
    var allowed = !settings.sizes.length || settings.sizes.indexOf(state.round.size) >= 0;
    if (state.done || !state.marks.length || !allowed) { newRound(); }
  }

  function onClick(e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    if (b.dataset.key) { press(b.dataset.key); }
    else if (b.dataset.size !== undefined) {
      pickSize(Number(b.dataset.size));
    } else if (b.dataset.direction) {
      settings.direction = b.dataset.direction;
      pick('direction', b.dataset.direction);
      newRound();
    } else if (b.dataset.length) {
      settings.length = Number(b.dataset.length);
      pick('length', b.dataset.length);
      newRound();
    } else if (b === el.hint) {
      state.hint = !state.hint;
      draw();
    } else if (b === el.again) {
      newRound();
    }
  }

  root.addEventListener('click', onClick);
  if (options !== root) { options.addEventListener('click', onClick); }

  /* A browser can restore a checkbox from an earlier visit, so set it from
     the settings rather than trusting the page. */
  options.querySelector('.hop-times').checked = settings.timesTable;
  options.querySelector('.hop-times').addEventListener('change', function (e) {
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

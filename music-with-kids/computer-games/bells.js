/* Bells: 37 singing bells to play, from C3 to C6, on three shelves. The
   grandmas and grandpas sing the low octave, the grown-ups the middle one,
   and the babies the high one. Sound, the computer keyboard and the
   recorder come from music-toys.js. */
(function () {
  'use strict';

  var NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  var COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
                '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];
  /* Each bell's column on a grid of sixteen, two per white key, so a sharp
     sits between its neighbours as a black key does. */
  var START_COLUMN = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 15];

  var SHELVES = [
    { octave: 5, group: 'baby', name: 'Babies', top: true },
    { octave: 4, group: 'adult', name: 'Grown-ups' },
    { octave: 3, group: 'grand', name: 'Grandmas and grandpas' }
  ];

  var INK = '#3b2314';
  var GREY = '#ececf1', GREY_LINE = '#9d9da8';

  function eyes(r) {
    return '<circle cx="40" cy="58" r="' + r + '" fill="' + INK + '"/>' +
      '<circle cx="60" cy="58" r="' + r + '" fill="' + INK + '"/>';
  }
  var SMILE = '<path d="M41 70 Q50 79 59 70" stroke="' + INK + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
  var CHEEKS = '<circle cx="31" cy="68" r="5" fill="#ff7f97" opacity="0.45"/>' +
    '<circle cx="69" cy="68" r="5" fill="#ff7f97" opacity="0.45"/>';
  var GLASSES = '<circle cx="40" cy="58" r="8" fill="rgba(255,255,255,0.3)" stroke="' + INK + '" stroke-width="2.2"/>' +
    '<circle cx="60" cy="58" r="8" fill="rgba(255,255,255,0.3)" stroke="' + INK + '" stroke-width="2.2"/>' +
    '<path d="M48 57 Q50 55 52 57" stroke="' + INK + '" stroke-width="2.2" fill="none"/>';

  /* The face and hair for a bell, by shelf; `n` counts along the shelf so
     neighbours differ. */
  function face(group, n) {
    if (group === 'grand') {
      if (n % 2 === 0) {
        // A grandma: a cap of grey curls, and glasses on every other one.
        var curls = [[30, 47], [34, 36], [42, 29], [58, 29], [66, 36], [70, 47]].map(function (c) {
          return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="8.5" fill="' + GREY + '" stroke="' + GREY_LINE + '" stroke-width="1.5"/>';
        }).join('');
        return curls + CHEEKS + eyes(3.5) + (n % 4 === 0 ? GLASSES : '') + SMILE;
      }
      // A grandpa: grey tufts over the ears, bushy eyebrows and a moustache.
      return '<ellipse cx="26" cy="49" rx="6.5" ry="10" fill="' + GREY + '" stroke="' + GREY_LINE + '" stroke-width="1.5"/>' +
        '<ellipse cx="74" cy="49" rx="6.5" ry="10" fill="' + GREY + '" stroke="' + GREY_LINE + '" stroke-width="1.5"/>' +
        '<path d="M42 35 Q48 32 54 34" stroke="rgba(255,255,255,0.5)" stroke-width="3" fill="none" stroke-linecap="round"/>' +
        eyes(3.5) + (n % 4 === 3 ? GLASSES : '') +
        '<path d="M33 49 L46 50" stroke="' + GREY + '" stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="M54 50 L67 49" stroke="' + GREY + '" stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="M50 76 Q45 80 41 76" stroke="' + INK + '" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
        '<path d="M36 71 Q43 63 50 68 Q57 63 64 71 Q57 75 50 72 Q43 75 36 71 Z" fill="' + GREY + '" stroke="' + GREY_LINE + '" stroke-width="1.5"/>';
    }
    if (group === 'baby') {
      // A baby: one curl, big shiny eyes, pink cheeks, and now and then a dummy.
      var big = '<circle cx="40" cy="59" r="5" fill="' + INK + '"/><circle cx="60" cy="59" r="5" fill="' + INK + '"/>' +
        '<circle cx="38.3" cy="57.2" r="1.8" fill="#fff"/><circle cx="58.3" cy="57.2" r="1.8" fill="#fff"/>';
      var curl = '<path d="M50 31 C43 31 43 40 50 40 C55 40 55 34 51 34" stroke="' + INK + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
      var mouth = n % 3 === 1
        ? '<circle cx="50" cy="74" r="6.5" fill="#fff" stroke="#5bb5e0" stroke-width="2.5"/>' +
          '<circle cx="50" cy="74" r="2.2" fill="#5bb5e0"/>'
        : '<path d="M45 71 Q50 76.5 55 71" stroke="' + INK + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
      return curl + CHEEKS + big + mouth;
    }
    return eyes(3.5) + SMILE;
  }

  function bellSvg(color, label, group, n) {
    return '<svg viewBox="0 0 100 110" aria-hidden="true">' +
      '<path d="M50 24 C30 24 27 46 24 64 C22 76 12 80 12 92 C12 102 30 106 50 106 ' +
      'C70 106 88 102 88 92 C88 80 78 76 76 64 C73 46 70 24 50 24 Z" fill="' + color + '"/>' +
      '<path d="M22 94 Q26 100 34 101" stroke="rgba(255,255,255,0.55)" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      face(group, n) +
      '<circle cx="50" cy="16" r="13" fill="#fff" stroke="' + color + '" stroke-width="3"/>' +
      '<text class="bl-name" x="50" y="21.5" text-anchor="middle" font-size="' + (label.length > 1 ? 13 : 16) +
      '" font-weight="700" fill="' + INK + '">' + label + '</text>' +
      '</svg>';
  }

  var root = document.getElementById('bl-game');
  var opts = document.getElementById('bl-options');
  if (!root) { return; }
  var keys = root.querySelector('.bl-shelves');
  var sharps = true;   // whether the sharp bells are out

  function draw() {
    keys.innerHTML = SHELVES.map(function (s) {
      var count = s.top ? 13 : 12;
      var html = '<div class="bl-shelf is-' + s.group + '"><div class="bl-label">' + s.name + '</div>' +
        '<div class="bl-row">';
      for (var pc = 0; pc < count; pc++) {
        var midi = 12 * (s.octave + 1) + pc;
        var name = NAMES[pc % 12];
        var sharp = name.length > 1;
        if (sharp && !sharps) { continue; }
        html += '<button type="button" class="bl-bell' + (sharp ? ' is-sharp' : '') + '" data-midi="' + midi +
          '" style="grid-column: ' + START_COLUMN[pc] + ' / span 2; grid-row: ' + (sharp ? 1 : 2) +
          '" aria-label="' + name.replace('♯', ' sharp') + ' ' + (pc === 12 ? s.octave + 1 : s.octave) + '">' +
          bellSvg(COLORS[pc % 12], name, s.group, pc) + '</button>';
      }
      return html + '</div></div>';
    }).join('');
  }

  function show(midi, down) {
    var b = keys.querySelector('[data-midi="' + midi + '"]');
    if (!b) { return; }
    if (down) {
      b.classList.remove('is-ringing');
      void b.offsetWidth; // start the swing again
      b.classList.add('is-ringing');
    }
  }

  draw();

  /* Hiding the sharps takes their bells off the shelves altogether, so
     neither a tap nor a key can ring one; the other bells keep their
     places. */
  if (opts) {
    opts.addEventListener('click', function (e) {
      var b = e.target.closest('[data-names], [data-sharps]');
      if (!b) { return; }
      if (b.dataset.names) {
        root.classList.toggle('hide-names', b.dataset.names === 'hide');
      } else {
        sharps = b.dataset.sharps === 'show';
        draw();
      }
      var attr = b.dataset.names ? 'data-names' : 'data-sharps';
      opts.querySelectorAll('[' + attr + ']').forEach(function (x) {
        x.setAttribute('aria-pressed', String(x === b));
      });
    });
  }

  window.MusicToys.start({
    app: 'bells',
    title: 'bells',
    keys: keys,
    recorder: root.querySelector('.bl-recorder'),
    show: show,
    hold: false,
    lowest: function () { return 48; },
    received: function (name) {
      var p = root.querySelector('.bl-received');
      if (p) { p.textContent = 'Someone sent you a song: ' + name + '. Press Play to hear it.'; p.hidden = false; }
    }
  });
})();

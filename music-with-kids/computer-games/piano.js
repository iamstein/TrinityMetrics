/* Piano: a keyboard to play, one to three octaves wide, with the recorded
   Salamander grand piano. Sound, the computer keyboard and the recorder
   come from music-toys.js. */
(function () {
  'use strict';

  var LETTERS = ['C', '', 'D', '', 'E', 'F', '', 'G', '', 'A', '', 'B'];
  var LOW = 36, HIGH = 96;   // the lowest and highest C a keyboard may reach

  var root = document.getElementById('pn-game');
  var opts = document.getElementById('pn-options');
  if (!root) { return; }
  var keys = root.querySelector('.pn-keys');
  var pedalButton = root.querySelector('.pn-pedal');

  /* As many octaves as fit at about 36 pixels a white key, from 1 to 3. */
  var fit = Math.floor((root.clientWidth || 600) / (7 * 36));
  var settings = { octaves: Math.max(1, Math.min(3, fit)), names: true, pedal: false };
  settings.lowest = settings.octaves === 1 ? 60 : 48;

  function isBlack(midi) { return LETTERS[midi % 12] === ''; }

  function draw() {
    var top = settings.lowest + 12 * settings.octaves;
    var whites = [];
    for (var m = settings.lowest; m <= top; m++) { if (!isBlack(m)) { whites.push(m); } }
    var w = 100 / whites.length;
    var html = '';
    whites.forEach(function (m, i) {
      var label = LETTERS[m % 12] + (m % 12 === 0 ? '<sub>' + (m / 12 - 1) + '</sub>' : '');
      html += '<button type="button" class="pn-white' + (m === 60 ? ' is-middle' : '') + '" data-midi="' + m +
        '" style="left:' + (i * w) + '%;width:' + w + '%" aria-label="' + LETTERS[m % 12] + (Math.floor(m / 12) - 1) +
        '"><span class="pn-name">' + label + '</span></button>';
      if (m < top && isBlack(m + 1)) {
        var name = LETTERS[m % 12] + '♯';
        html += '<button type="button" class="pn-black" data-midi="' + (m + 1) + '" style="left:' +
          ((i + 1) * w - w * 0.31) + '%;width:' + (w * 0.62) + '%" aria-label="' + LETTERS[m % 12] +
          ' sharp ' + (Math.floor(m / 12) - 1) + '"></button>';
      }
    });
    keys.innerHTML = html;
    root.classList.toggle('hide-names', !settings.names);
    pedalButton.setAttribute('aria-pressed', String(settings.pedal));
    pedalButton.textContent = settings.pedal ? 'Pedal: on' : 'Pedal: off';
    if (opts) {
      opts.querySelectorAll('[data-octaves]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(Number(b.dataset.octaves) === settings.octaves));
      });
      opts.querySelectorAll('[data-names]').forEach(function (b) {
        b.setAttribute('aria-pressed', String((b.dataset.names === 'show') === settings.names));
      });
      opts.querySelector('.pn-range').textContent = 'C' + (settings.lowest / 12 - 1) + ' to C' + (top / 12 - 1);
      opts.querySelector('[data-move="-1"]').disabled = settings.lowest <= LOW;
      opts.querySelector('[data-move="1"]').disabled = top >= HIGH;
    }
  }

  function show(midi, down) {
    var k = keys.querySelector('[data-midi="' + midi + '"]');
    if (k) { k.classList.toggle('is-down', down); }
  }

  pedalButton.addEventListener('click', function () {
    settings.pedal = !settings.pedal;
    draw();
  });

  if (opts) {
    opts.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { return; }
      if (b.dataset.octaves) {
        settings.octaves = Number(b.dataset.octaves);
        while (settings.lowest + 12 * settings.octaves > HIGH) { settings.lowest -= 12; }
      } else if (b.dataset.move) {
        var next = settings.lowest + 12 * Number(b.dataset.move);
        if (next >= LOW && next + 12 * settings.octaves <= HIGH) { settings.lowest = next; }
      } else if (b.dataset.names) {
        settings.names = b.dataset.names === 'show';
      }
      draw();
    });
  }

  draw();

  window.MusicToys.start({
    app: 'piano',
    title: 'piano',
    keys: keys,
    recorder: root.querySelector('.pn-recorder'),
    show: show,
    hold: true,
    pedal: function () { return settings.pedal; },
    lowest: function () { return settings.lowest; },
    received: function (name) {
      var p = root.querySelector('.pn-received');
      if (p) { p.textContent = 'Someone sent you a song: ' + name + '. Press Play to hear it.'; p.hidden = false; }
    }
  });
})();

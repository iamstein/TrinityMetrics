/* Shared by Bells and Piano: the recorded sounds, the computer keyboard,
   and the recorder, with saved songs and links to send them.

   A page calls MusicToys.start({ ... }) once its keys are drawn. */
(function () {
  'use strict';

  /* ---------- Songs as text ---------- */

  /* A song is a list of notes, each [start, midi, length], times in
     hundredths of a second, length 0 for a note left to ring. As text, each
     note is three base-36 numbers joined by '.': the time since the last
     note, the MIDI note number and the length, and the notes are joined by
     '_'. Every character is safe in a link. */
  function encodeSong(notes) {
    var last = 0;
    return notes.map(function (n) {
      var s = (n[0] - last).toString(36) + '.' + n[1].toString(36) + '.' + n[2].toString(36);
      last = n[0];
      return s;
    }).join('_');
  }

  function decodeSong(text) {
    var at = 0;
    var out = [];
    String(text || '').split('_').forEach(function (part) {
      var p = part.split('.');
      if (p.length !== 3) { return; }
      var d = parseInt(p[0], 36), m = parseInt(p[1], 36), len = parseInt(p[2], 36);
      if (!isFinite(d) || !isFinite(m) || !isFinite(len) || m < 21 || m > 108) { return; }
      at += d;
      out.push([at, m, len]);
    });
    return out;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { encodeSong: encodeSong, decodeSong: decodeSong };
  }
  if (typeof document === 'undefined') { return; }

  /* ---------- Sound ---------- */

  /* The recordings Pitch Quiz uses, one every three semitones from A1 to C7,
     each with its measured tuning in cents, as in pitch-quiz.js. A note
     between two recordings plays the nearest one a little faster or
     slower. */
  var LOWEST = 33, HIGHEST = 96, STEP = 3;
  var SHARP_NAMES = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B'];
  var TUNING = {
    bells: [10, 8, 5, 7, 8, 5, 2, 0, -1, -14, -11, 4, 2, 1, 1, 0, 0, 10, 11, 3, 3, 7],
    piano: [6, 4, 3, 0, 5, -3, 4, 1, 6, 5, 8, 3, 7, 10, 13, 5, 9, 9, 12, 15, 13, 24]
  };
  var LEVEL = { bells: 1.6, piano: 0.75 };

  var audio = null;

  function silentWav() {
    var n = 800;
    var bytes = [82, 73, 70, 70];
    var word = function (v, len) {
      for (var i = 0; i < len; i++) { bytes.push((v >> (8 * i)) & 255); }
    };
    word(36 + n, 4);
    bytes.push(87, 65, 86, 69, 102, 109, 116, 32);
    word(16, 4); word(1, 2); word(1, 2); word(8000, 4); word(8000, 4); word(1, 2); word(8, 2);
    bytes.push(100, 97, 116, 97);
    word(n, 4);
    for (var i = 0; i < n; i++) { bytes.push(128); }
    return 'data:audio/wav;base64,' + btoa(String.fromCharCode.apply(null, bytes));
  }

  /* Made on the first tap or key, as a phone asks. Playing a moment of
     silence through an audio element lets an iPhone play sound with its
     silent switch on. */
  function getAudio() {
    if (!audio) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) { return null; }
      try {
        if (navigator.audioSession) { navigator.audioSession.type = 'playback'; }
      } catch (e) { /* not offered */ }
      try {
        var el = new Audio(silentWav());
        el.setAttribute('playsinline', '');
        var played = el.play();
        if (played && played.catch) { played.catch(function () {}); }
      } catch (e) { /* no audio element */ }
      var ctx = new Ctx();
      var comp = ctx.createDynamicsCompressor();
      var master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(comp);
      comp.connect(ctx.destination);
      var tick = ctx.createBufferSource();
      tick.buffer = ctx.createBuffer(1, 1, 22050);
      tick.connect(ctx.destination);
      tick.start(0);
      audio = { ctx: ctx, out: master, buffers: {} };
    }
    if (audio.ctx.state !== 'running') { audio.ctx.resume(); }
    return audio;
  }

  function nearest(midi) {
    var g = LOWEST + STEP * Math.round((midi - LOWEST) / STEP);
    return Math.max(LOWEST, Math.min(HIGHEST, g));
  }

  function buffer(a, inst, g) {
    var key = inst + g;
    if (!a.buffers[key]) {
      var url = 'sounds/' + inst + '/' + SHARP_NAMES[g % 12] + (Math.floor(g / 12) - 1) + '.mp3';
      a.buffers[key] = fetch(url)
        .then(function (r) { if (!r.ok) { throw new Error('no recording'); } return r.arrayBuffer(); })
        .then(function (data) {
          return new Promise(function (ok, bad) { a.ctx.decodeAudioData(data, ok, bad); });
        });
      a.buffers[key].catch(function () {});
    }
    return a.buffers[key];
  }

  function preload(a, inst) {
    for (var g = LOWEST; g <= HIGHEST; g += STEP) { buffer(a, inst, g); }
  }

  /* Starts a note and returns a voice that stop() can fade out. */
  function startNote(inst, midi) {
    var a = getAudio();
    if (!a) { return null; }
    var voice = { stopped: false, gain: null, src: null };
    var g = nearest(midi);
    buffer(a, inst, g).then(function (buf) {
      if (voice.stopped) { return; }
      var ctx = a.ctx;
      var now = ctx.currentTime + 0.01;
      var cents = TUNING[inst][(g - LOWEST) / STEP] || 0;
      var src = ctx.createBufferSource();
      var gain = ctx.createGain();
      src.buffer = buf;
      src.playbackRate.value = Math.pow(2, (midi - g - cents / 100) / 12);
      gain.gain.value = LEVEL[inst];
      src.connect(gain);
      gain.connect(a.out);
      src.start(now);
      voice.src = src;
      voice.gain = gain;
    }, function () {});
    preload(a, inst);
    return voice;
  }

  function stopNote(voice) {
    if (!voice || voice.stopped) { return; }
    voice.stopped = true;
    if (!voice.gain) { return; }
    var t = audio.ctx.currentTime;
    voice.gain.gain.cancelScheduledValues(t);
    voice.gain.gain.setValueAtTime(voice.gain.gain.value, t);
    voice.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    voice.src.stop(t + 0.35);
  }

  /* ---------- The computer keyboard ---------- */

  /* Two rows of letters play like two octaves of a piano, from the lowest
     C shown: Z to M are the white keys of the first octave, with S, D, G, H
     and J as its black keys; Q to U are the second, with 2, 3, 5, 6 and 7.
     The row keeps going past each end. Shift plays an octave higher. */
  var KEYS = {
    KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9,
    KeyJ: 10, KeyM: 11, Comma: 12, KeyL: 13, Period: 14, Semicolon: 15, Slash: 16,
    KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18, KeyT: 19,
    Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23, KeyI: 24, Digit9: 25, KeyO: 26, Digit0: 27, KeyP: 28
  };

  /* ---------- Starting a toy ---------- */

  /* o.app        'bells' or 'piano', for the sound and the saved songs
     o.keys       the element holding the keys, each with data-midi
     o.recorder   the element for the recorder buttons
     o.show       function (midi, down) to light a key up or let it go
     o.hold       true if a key's note stops when it is let go
     o.lowest     function giving the MIDI note of the lowest C shown
     o.title      what the song is called when it is sent */
  function start(o) {
    o.pedal = o.pedal || function () { return false; };
    var held = {};       // pointer or key -> { midi, voice, rec }
    var rec = { on: false, t0: 0, notes: [] };
    var song = [];       // the last recording, or a song opened from a link
    var songName = '';
    var playing = [];    // timers while a song plays back
    var STORE = 'music-toys-songs-' + o.app;

    function now() { return Math.round(performance.now() / 10); }

    function press(id, midi) {
      if (held[id]) { release(id); }
      var voice = startNote(o.app, midi);
      var r = null;
      if (rec.on) {
        r = [now() - rec.t0, midi, 0];
        rec.notes.push(r);
      }
      held[id] = { midi: midi, voice: voice, rec: r, at: now() };
      o.show(midi, true);
    }

    function release(id) {
      var h = held[id];
      if (!h) { return; }
      delete held[id];
      if (o.hold && !o.pedal()) { stopNote(h.voice); }
      if (h.rec && o.hold && !o.pedal()) { h.rec[2] = Math.max(1, now() - h.at); }
      o.show(h.midi, false);
    }

    /* Taps and clicks. A finger or mouse sliding to another key plays it. */
    function keyAt(x, y) {
      var t = document.elementFromPoint(x, y);
      var k = t && t.closest ? t.closest('[data-midi]') : null;
      return k && o.keys.contains(k) ? k : null;
    }
    o.keys.addEventListener('pointerdown', function (e) {
      var k = e.target.closest('[data-midi]');
      if (!k) { return; }
      e.preventDefault();
      press('p' + e.pointerId, Number(k.dataset.midi));
    });
    o.keys.addEventListener('pointermove', function (e) {
      var h = held['p' + e.pointerId];
      if (!h) { return; }
      var k = keyAt(e.clientX, e.clientY);
      if (k && Number(k.dataset.midi) !== h.midi) { press('p' + e.pointerId, Number(k.dataset.midi)); }
    });
    ['pointerup', 'pointercancel'].forEach(function (type) {
      window.addEventListener(type, function (e) { release('p' + e.pointerId); });
    });
    o.keys.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    document.addEventListener('keydown', function (e) {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) { return; }
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) { return; }
      if (!(e.code in KEYS)) { return; }
      e.preventDefault();
      var midi = o.lowest() + KEYS[e.code] + (e.shiftKey ? 12 : 0);
      if (o.keys.querySelector('[data-midi="' + midi + '"]')) { press('k' + e.code, midi); }
    });
    document.addEventListener('keyup', function (e) { release('k' + e.code); });

    /* ----- The recorder ----- */

    function saved() {
      try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch (e) { return []; }
    }
    function store(list) {
      try { localStorage.setItem(STORE, JSON.stringify(list)); } catch (e) { /* full or off */ }
    }

    function linkFor(name, notes) {
      return location.origin + location.pathname + '#song=' + encodeURIComponent(name) + '~' + encodeSong(notes);
    }

    function stopPlayback() {
      playing.forEach(clearTimeout);
      playing = [];
    }

    function playSong(notes) {
      stopPlayback();
      if (!notes.length) { return; }
      getAudio();
      notes.forEach(function (n) {
        playing.push(setTimeout(function () {
          var v = startNote(o.app, n[1]);
          o.show(n[1], true);
          var len = n[2] ? n[2] * 10 : 250;
          playing.push(setTimeout(function () {
            o.show(n[1], false);
            if (n[2] && o.hold) { stopNote(v); }
          }, len));
        }, n[0] * 10 + 60));
      });
      var end = notes[notes.length - 1];
      playing.push(setTimeout(function () { playing = []; draw(); }, end[0] * 10 + (end[2] || 25) * 10 + 400));
      draw();
    }

    function nextName() {
      var names = saved().map(function (s) { return s.name; });
      for (var i = 1; ; i++) {
        if (names.indexOf('My song ' + i) < 0) { return 'My song ' + i; }
      }
    }

    function share(name, notes) {
      var url = linkFor(name, notes);
      var text = 'Listen to ' + name + ', played on the ' + o.title + '.';
      if (navigator.share) {
        navigator.share({ title: name, text: text, url: url }).catch(function () {});
        return;
      }
      location.href = 'mailto:?subject=' + encodeURIComponent(name) +
        '&body=' + encodeURIComponent(text + '\n\n' + url);
    }

    function copy(name, notes, button) {
      var url = linkFor(name, notes);
      var done = function () { button.textContent = 'Copied!'; setTimeout(draw, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link:', url); });
      } else {
        window.prompt('Copy this link:', url);
      }
    }

    function esc(s) {
      return String(s).replace(/[&<>"]/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
      });
    }

    function seconds(notes) {
      if (!notes.length) { return 0; }
      var end = notes[notes.length - 1];
      return Math.max(1, Math.round((end[0] + end[2]) / 100));
    }

    function draw() {
      var html = '<div class="mt-bar">';
      if (rec.on) {
        html += '<button type="button" class="mt-rec is-on" data-act="stop">■ Stop</button>' +
          '<span class="mt-live">● Recording…</span>';
      } else {
        html += '<button type="button" class="mt-rec" data-act="rec">● Record</button>';
        if (song.length) {
          html += playing.length
            ? '<button type="button" data-act="halt">■ Stop</button>'
            : '<button type="button" data-act="play">▶ Play</button>';
          html += '<input class="mt-name" type="text" maxlength="40" aria-label="Song name" value="' +
            esc(songName) + '">' +
            '<button type="button" data-act="save">Save</button>' +
            '<button type="button" data-act="send">Send…</button>' +
            '<button type="button" data-act="copy">Copy link</button>';
        } else {
          html += '<span class="mt-hint">Press Record, play a tune, then press Stop.</span>';
        }
      }
      html += '</div>';
      var list = saved();
      if (list.length) {
        html += '<details class="mt-saved"><summary>My songs (' + list.length + ')</summary><ul>' +
          list.map(function (s, i) {
            return '<li><span class="mt-song">' + esc(s.name) + '</span>' +
              '<span class="mt-len">' + seconds(decodeSong(s.data)) + ' s</span>' +
              '<button type="button" data-act="open" data-i="' + i + '">▶ Play</button>' +
              '<button type="button" data-act="sendsaved" data-i="' + i + '">Send…</button>' +
              '<button type="button" data-act="delete" data-i="' + i + '" aria-label="Delete ' +
              esc(s.name) + '">✕</button></li>';
          }).join('') + '</ul></details>';
      }
      var open = o.recorder.querySelector('.mt-saved');
      var wasOpen = open && open.open;
      o.recorder.innerHTML = html;
      if (wasOpen && o.recorder.querySelector('.mt-saved')) { o.recorder.querySelector('.mt-saved').open = true; }
    }

    function nameNow() {
      var input = o.recorder.querySelector('.mt-name');
      var n = input ? input.value.trim() : songName;
      return n || nextName();
    }

    o.recorder.addEventListener('input', function (e) {
      if (e.target.classList.contains('mt-name')) { songName = e.target.value; }
    });

    o.recorder.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) { return; }
      var act = b.dataset.act;
      var list = saved();
      var item = b.dataset.i !== undefined ? list[Number(b.dataset.i)] : null;
      if (act === 'rec') {
        getAudio();
        stopPlayback();
        rec = { on: true, t0: now(), notes: [] };
      } else if (act === 'stop') {
        rec.on = false;
        if (rec.notes.length) {
          var first = rec.notes[0][0];
          song = rec.notes.map(function (n) { return [n[0] - first, n[1], n[2]]; });
          songName = nextName();
        }
      } else if (act === 'play') {
        playSong(song);
        return;
      } else if (act === 'halt') {
        stopPlayback();
      } else if (act === 'save') {
        songName = nameNow();
        list = list.filter(function (s) { return s.name !== songName; });
        list.unshift({ name: songName, data: encodeSong(song) });
        store(list.slice(0, 40));
        b.textContent = 'Saved!';
        setTimeout(draw, 1200);
        return;
      } else if (act === 'send') {
        songName = nameNow();
        share(songName, song);
      } else if (act === 'copy') {
        songName = nameNow();
        copy(songName, song, b);
        return;
      } else if (act === 'open' && item) {
        song = decodeSong(item.data);
        songName = item.name;
        playSong(song);
        return;
      } else if (act === 'sendsaved' && item) {
        share(item.name, decodeSong(item.data));
      } else if (act === 'delete' && item) {
        if (!window.confirm('Delete ' + item.name + '?')) { return; }
        list.splice(Number(b.dataset.i), 1);
        store(list);
      }
      draw();
    });

    /* A song sent as a link opens ready to play. */
    var m = location.hash.match(/^#song=([^~]*)~(.*)$/);
    if (m) {
      song = decodeSong(m[2]);
      try { songName = decodeURIComponent(m[1]); } catch (e) { songName = 'A song'; }
      if (song.length && o.received) { o.received(songName); }
    }
    draw();
  }

  window.MusicToys = { start: start };
})();

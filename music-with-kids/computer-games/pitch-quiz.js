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

  /* One star for a right answer on the first try, and none after a wrong
     one or for a note skipped. */
  function starsFor(wrongTries, skipped) {
    if (skipped) { return 0; }
    return wrongTries === 0 ? 1 : 0;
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

  /* Each instrument plays recordings from the sounds folder, one recorded
     note every three semitones from A1 to C7. A note between two recordings
     plays the nearest one a little faster or slower, at most one semitone,
     and each recording is shifted by its measured tuning error as well, so
     every note sounds exactly in tune. If a recording cannot be loaded, the
     instrument falls back to a sound made in the browser from oscillators
     and noise. INSTRUMENTS lists them in the order the buttons show. */
  var INSTRUMENTS = [
    { id: 'bells',   name: 'Bells' },
    { id: 'piano',   name: 'Piano' },
    { id: 'guitar',  name: 'Guitar' },
    { id: 'trumpet', name: 'Trumpet' },
    { id: 'flute',   name: 'Flute' }
  ];
  var instrument = 'bells';

  var audio = null;

  /* Phones need sound started inside a tap. The first tap that makes a sound
     sets everything up, and does three things for iPhones and iPads:
     - it asks for the playback audio session (Safari 17 and later), which
       plays sound with the silent switch on, as a video would;
     - it plays a moment of silence through an ordinary audio element, the
       older way to get the same session;
     - it plays one silent sample through the sound engine, which older
       versions need before they play anything. */
  function silentWav() {
    var n = 800; // a tenth of a second at 8000 samples a second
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
      master.gain.value = 0.5;
      master.connect(comp);
      comp.connect(ctx.destination);
      var tick = ctx.createBufferSource();
      tick.buffer = ctx.createBuffer(1, 1, 22050);
      tick.connect(ctx.destination);
      tick.start(0);
      audio = { ctx: ctx, out: master, noise: null, waves: {}, plucks: {}, recordings: {} };
    }
    return audio;
  }

  /* Two seconds of white noise, made once and shared. */
  function noiseBuffer(a) {
    if (!a.noise) {
      var len = 2 * a.ctx.sampleRate;
      a.noise = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
      var d = a.noise.getChannelData(0);
      for (var i = 0; i < len; i++) { d[i] = Math.random() * 2 - 1; }
    }
    return a.noise;
  }

  /* A sine wave at frequency f, shaped by a gain envelope: a list of
     [time from now, level] points, joined by exponential ramps. */
  function partial(a, f, now, env, type) {
    var osc = a.ctx.createOscillator();
    var g = a.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = f;
    g.gain.setValueAtTime(0.0001, now);
    env.forEach(function (p) { g.gain.exponentialRampToValueAtTime(Math.max(p[1], 0.0001), now + p[0]); });
    osc.connect(g);
    g.connect(a.out);
    osc.start(now);
    osc.stop(now + env[env.length - 1][0] + 0.05);
    return osc;
  }

  /* A bell: the note itself, its octave and the twelfth above it (three
     times the frequency) ring longest, as in a tuned handbell, so the pitch
     is clear. Three partials that are not whole multiples give the strike
     its clang and die away within half a second. High bells ring shorter,
     and low ones lean on their upper partials, since a phone speaker plays
     little below 150 Hz. */
  var BELL = [
    { ratio: 1,    gain: 1.0,  decay: 2.4 },
    { ratio: 2,    gain: 0.3,  decay: 1.4 },
    { ratio: 3,    gain: 0.35, decay: 1.1 },
    { ratio: 4.17, gain: 0.12, decay: 0.45 },
    { ratio: 5.43, gain: 0.08, decay: 0.3 },
    { ratio: 6.79, gain: 0.05, decay: 0.2 }
  ];

  function bells(a, f0, now) {
    var shorten = Math.min(1, Math.pow(523 / f0, 0.35));
    var lowBoost = f0 < 150 ? 1.6 : 1;
    BELL.forEach(function (p) {
      var f = f0 * p.ratio;
      if (f > 12000) { return; }
      var peak = p.gain * (p.ratio > 1 ? lowBoost : 1) * 0.35;
      partial(a, f, now, [[0.006, peak], [p.decay * shorten, 0.0001]]);
    });
  }

  /* A piano: ten harmonics, the upper ones dying away faster. Each upper
     harmonic is a shade sharper than a whole multiple, as a stiff steel
     string's are; the stretch is kept small and the note itself exact, so
     the piano does not sound sharp. A short click of filtered noise stands
     for the hammer. */
  function piano(a, f0, now) {
    var ring = 3.2 * Math.min(1.3, Math.pow(262 / f0, 0.4));
    var stiff = 0.00008;
    for (var n = 1; n <= 10; n++) {
      var f = n * f0 * Math.sqrt((1 + stiff * n * n) / (1 + stiff));
      if (f > 12000) { break; }
      var peak = 0.32 / Math.pow(n, f0 < 150 ? 0.7 : 1.1);
      partial(a, f, now, [[0.004, peak], [0.08, peak * 0.6], [ring / (1 + 0.4 * (n - 1)), 0.0001]]);
    }
    var hit = a.ctx.createBufferSource();
    var band = a.ctx.createBiquadFilter();
    var g = a.ctx.createGain();
    hit.buffer = noiseBuffer(a);
    band.type = 'bandpass';
    band.frequency.value = Math.min(4000, f0 * 6);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    hit.connect(band); band.connect(g); g.connect(a.out);
    hit.start(now); hit.stop(now + 0.05);
  }

  /* A guitar: a plucked string simulated sample by sample (the
     Karplus-Strong method). A burst of noise runs round a loop one period
     long, and blending each sample with its neighbour on every pass takes
     the high harmonics out first, as a real string loses them. High notes
     go round the loop thousands of times a second, so they blend less, or
     they would die away at once. The loop can only be a whole number of
     samples long, so the result is played back a touch faster or slower to
     land exactly on the note. Each note is made once and kept. */
  function guitar(a, f0, now) {
    var ctx = a.ctx;
    var sr = ctx.sampleRate;
    var key = Math.round(f0 * 100);
    var made = a.plucks[key];
    if (!made) {
      var blend = f0 < 200 ? 0.5 : Math.max(0.06, 0.5 * Math.pow(200 / f0, 0.9));
      var w = 2 * Math.PI * f0 / sr;
      /* How far the blend delays the note, in samples. */
      var lag = Math.atan2(blend * Math.sin(w), 1 - blend + blend * Math.cos(w)) / w;
      var period = Math.max(2, Math.round(sr / f0 - lag));
      var seconds = 2.5;
      var len = Math.floor(sr * seconds);
      var buf = ctx.createBuffer(1, len, sr);
      var d = buf.getChannelData(0);
      var ringFor = 2.8 * Math.min(1.2, Math.pow(196 / f0, 0.3));
      var keep = Math.pow(0.001, 1 / (ringFor * f0));
      var i;
      for (i = 0; i < period; i++) { d[i] = Math.random() * 2 - 1; }
      for (i = 1; i < period; i++) { d[i] = 0.5 * (d[i] + d[i - 1]); } // a softer pick
      d[period] = keep * d[0];
      for (i = period + 1; i < len; i++) {
        d[i] = keep * ((1 - blend) * d[i - period] + blend * d[i - period - 1]);
      }
      made = a.plucks[key] = { buffer: buf, rate: f0 * (period + lag) / sr };
    }
    var src = ctx.createBufferSource();
    var g = ctx.createGain();
    src.buffer = made.buffer;
    src.playbackRate.value = made.rate;
    g.gain.value = 0.9;
    src.connect(g);
    g.connect(a.out);
    src.start(now);
  }

  /* A wave shape from a list of harmonic strengths, made once and kept. */
  function wave(a, name, harmonics) {
    if (!a.waves[name]) {
      var real = new Float32Array(harmonics.length + 1);
      var imag = new Float32Array(harmonics.length + 1);
      harmonics.forEach(function (h, i) { imag[i + 1] = h; });
      a.waves[name] = a.ctx.createPeriodicWave(real, imag);
    }
    return a.waves[name];
  }

  /* A trumpet: a bright, brassy wave held for about a second, through a
     filter that opens quickly at the start of the note, as a brass note
     does when the lips begin to buzz. */
  function trumpet(a, f0, now) {
    var ctx = a.ctx;
    var osc = ctx.createOscillator();
    var filter = ctx.createBiquadFilter();
    var g = ctx.createGain();
    osc.setPeriodicWave(wave(a, 'trumpet', [1, 0.95, 0.85, 0.75, 0.6, 0.5, 0.4, 0.3, 0.22, 0.16, 0.11, 0.07]));
    osc.frequency.value = f0;
    filter.type = 'lowpass';
    filter.Q.value = 1.5;
    filter.frequency.setValueAtTime(f0 * 1.2, now);
    filter.frequency.exponentialRampToValueAtTime(Math.min(12000, f0 * 7), now + 0.07);
    filter.frequency.exponentialRampToValueAtTime(Math.min(12000, f0 * 5), now + 0.3);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.28, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.22, now + 0.15);
    g.gain.setValueAtTime(0.22, now + 0.95);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    osc.connect(filter); filter.connect(g); g.connect(a.out);
    osc.start(now);
    osc.stop(now + 1.2);
  }

  /* A flute: a nearly pure tone with a little breath noise around the note,
     a soft start, and a slight vibrato of a few cents that comes in after
     the note has begun. */
  function flute(a, f0, now) {
    var ctx = a.ctx;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.setPeriodicWave(wave(a, f0 < 200 ? 'flute-low' : 'flute',
      f0 < 200 ? [1, 0.5, 0.3, 0.15, 0.08] : [1, 0.22, 0.1, 0.04]));
    osc.frequency.value = f0;
    var lfo = ctx.createOscillator();
    var depth = ctx.createGain();
    lfo.frequency.value = 5;
    depth.gain.setValueAtTime(0, now);
    depth.gain.linearRampToValueAtTime(0, now + 0.25);
    depth.gain.linearRampToValueAtTime(f0 * 0.002, now + 0.5);
    lfo.connect(depth); depth.connect(osc.frequency);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.17, now + 0.08);
    g.gain.setValueAtTime(0.17, now + 1.0);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
    osc.connect(g); g.connect(a.out);
    osc.start(now); lfo.start(now);
    osc.stop(now + 1.3); lfo.stop(now + 1.3);
    var breath = ctx.createBufferSource();
    var band = ctx.createBiquadFilter();
    var bg = ctx.createGain();
    breath.buffer = noiseBuffer(a);
    band.type = 'bandpass';
    band.frequency.value = Math.min(10000, f0 * 2);
    band.Q.value = 2;
    bg.gain.setValueAtTime(0.0001, now);
    bg.gain.exponentialRampToValueAtTime(0.05, now + 0.05);
    bg.gain.exponentialRampToValueAtTime(0.015, now + 0.3);
    bg.gain.setValueAtTime(0.015, now + 1.0);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
    breath.connect(band); band.connect(bg); bg.connect(a.out);
    breath.start(now); breath.stop(now + 1.3);
  }

  var PLAY = { bells: bells, piano: piano, guitar: guitar, trumpet: trumpet, flute: flute };

  /* The recordings. LOWEST is A1 and each one after is three semitones
     higher, up to C7. TUNING gives, for each recording in that order, how
     many cents sharp it measured. LEVEL evens out how loud the instruments
     are, and HOLD is how long a note sounds before it fades. The bells are a
     celesta. */
  var LOWEST = 33, HIGHEST = 96, STEP = 3;
  var SHARP_NAMES = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B'];
  var TUNING = {
    bells: [10, 8, 5, 7, 8, 5, 2, 0, -1, -14, -11, 4, 2, 1, 1, 0, 0, 10, 11, 3, 3, 7],
    piano: [6, 4, 3, 0, 5, -3, 4, 1, 6, 5, 8, 3, 7, 10, 13, 5, 9, 9, 12, 15, 13, 24],
    guitar: [4, 4, 4, 3, 4, 4, 0, 7, 5, 4, 0, 0, 1, 0, -1, 1, 1, 1, 0, 0, 1, 1],
    trumpet: [-19, -17, -15, -13, -9, -7, -5, -3, -2, -1, -1, -1, -1, 3, 3, 2, 1, 4, 2, 0, 1, 1],
    flute: [2, -2, -3, 0, 3, 5, 7, 7, 8, 9, 8, 3, -3, 6, 6, 0, 2, 5, -1, -1, 0, 1]
  };
  var LEVEL = { bells: 1.9, piano: 0.8, guitar: 1.6, trumpet: 1.4, flute: 0.9 };
  var HOLD = { bells: 2.5, piano: 2.8, guitar: 2.5, trumpet: 1.3, flute: 1.3 };

  function nearestRecording(midi) {
    var g = LOWEST + STEP * Math.round((midi - LOWEST) / STEP);
    return Math.max(LOWEST, Math.min(HIGHEST, g));
  }

  function recordingUrl(inst, g) {
    return 'sounds/' + inst + '/' + SHARP_NAMES[g % 12] + (Math.floor(g / 12) - 1) + '.mp3';
  }

  /* Each recording is fetched and decoded once, and kept. */
  function recording(a, inst, g) {
    var key = inst + g;
    if (!a.recordings[key]) {
      a.recordings[key] = fetch(recordingUrl(inst, g))
        .then(function (r) {
          if (!r.ok) { throw new Error('no recording'); }
          return r.arrayBuffer();
        })
        .then(function (data) {
          return new Promise(function (resolve, reject) {
            a.ctx.decodeAudioData(data, resolve, reject);
          });
        });
      a.recordings[key].catch(function () {});
    }
    return a.recordings[key];
  }

  /* Starts fetching every recording of an instrument, so later notes play
     at once. */
  function preload(inst) {
    var a = audio;
    if (!a) { return; }
    for (var g = LOWEST; g <= HIGHEST; g += STEP) { recording(a, inst, g); }
  }

  function playRecording(a, inst, buffer, g, midi) {
    var ctx = a.ctx;
    var now = ctx.currentTime + 0.02;
    var cents = TUNING[inst][(g - LOWEST) / STEP] || 0;
    var src = ctx.createBufferSource();
    var gain = ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = Math.pow(2, (midi - g - cents / 100) / 12);
    gain.gain.setValueAtTime(LEVEL[inst], now);
    gain.gain.setValueAtTime(LEVEL[inst], now + HOLD[inst]);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + HOLD[inst] + 0.4);
    src.connect(gain);
    gain.connect(a.out);
    src.start(now);
    src.stop(now + HOLD[inst] + 0.5);
  }

  /* A phone can hold the sound engine paused until a tap resumes it, so a
     note waits for the engine to run before it is scheduled. */
  function ring(midi) {
    var a = getAudio();
    if (!a) { return; }
    var inst = instrument;
    var g = nearestRecording(midi);
    var play = function () {
      recording(a, inst, g).then(function (buffer) {
        playRecording(a, inst, buffer, g, midi);
      }, function () {
        PLAY[inst](a, freqOf(midi), a.ctx.currentTime + 0.03);
      });
      preload(inst);
    };
    if (a.ctx.state === 'running') { play(); return; }
    var resumed = a.ctx.resume();
    if (resumed && resumed.then) { resumed.then(play, play); } else { play(); }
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
    instrumentButtons: opts.querySelector('.pq-instrument-buttons'),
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
    el.instrumentButtons.innerHTML = INSTRUMENTS.map(function (ins) {
      return '<button type="button" data-instrument="' + ins.id + '" aria-pressed="' +
        (ins.id === instrument) + '">' + ins.name + '</button>';
    }).join('');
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
      marks: [],       // stars earned on each note: 1 or 0
      revealed: false, // the mystery bell shows its note, between notes
      done: false,
      heard: false     // the note has rung at least once
    };
    drawBells();
    say('Press Listen to hear a note, then pick its bell.');
    draw();
  }

  function drawBells() {
    var html = '';
    state.choices.forEach(function (pc, i) {
      var n = NOTES[pc];
      html += '<button type="button" class="pq-bell" data-pc="' + pc + '" aria-label="' +
        wordOf(pc) + (n.alt ? ' or ' + n.alt : '') + '">' +
        '<span class="pq-key">' + (i < 9 ? i + 1 : '&nbsp;') + '</span>' +
        bellSvg(n.color, n.name, true) + '</button>';
    });
    el.bells.innerHTML = html;
    var piano = state.choices.some(function (pc) { return NOTES[pc].alt; });
    el.bells.classList.toggle('is-piano', piano);
    placeOnKeyboard(piano);
  }

  /* The bells sit where the keys of a piano would, so they keep their places
     whatever the level: the eight natural notes from C to high C in a row,
     with a gap for each one that is off, and, with any sharp in play, each
     sharp a level up between its two neighbours. The grid has sixteen
     columns, two per natural note, and each bell spans two, starting at the
     column below. */
  var START_COLUMN = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 15];

  function placeOnKeyboard(piano) {
    root.querySelectorAll('.pq-bell').forEach(function (b) {
      var pc = Number(b.dataset.pc);
      b.style.gridColumn = START_COLUMN[pc] + ' / span 2';
      b.style.gridRow = NOTES[pc].alt ? '1' : piano ? '2' : '1';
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
        (m === 1 ? ' is-full' : '') + '">★</span>';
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
                     : 'You got it! No star for that one.');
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
    else if (b.dataset.instrument) {
      /* A new instrument keeps the game going, and rings the mystery note
         again on it if the note has been heard. */
      instrument = b.dataset.instrument;
      preload(instrument);
      drawSettings();
      if (state.heard && !state.done && !state.revealed) { listen(); }
    }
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

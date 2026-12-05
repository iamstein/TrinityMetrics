/* Rhythm Quiz: four ways to practise reading and hearing rhythm.

   Hear It      a rhythm plays, and the child picks its notation from three.
   Tap It       a rhythm is shown, and the child taps it after a count-in.
   Echo         a rhythm plays, and the child taps it back in the next bar.
   Fill the Bar a bar has a gap, and the child picks the note that fills it.

   A game is ten rhythms, with one star for each one right on the first try.
   The rhythm rules at the top are pure functions, exported for Node tests. */
(function () {
  'use strict';

  /* ---------- Rhythms ---------- */

  /* A cell is a group of notes and rests that fills whole beats; a bar is a
     row of cells. Times and lengths are in beats. `beams` names the notes a
     beam joins, by their place in the cell, and `half` the pairs under a
     second beam. An eighth note in no beam gets a flag. */
  var CELLS = {
    q:    { beats: 1, level: 1, weight: 6, events: [{ t: 0, d: 1, kind: 'q' }] },
    qr:   { beats: 1, level: 1, weight: 2, events: [{ t: 0, d: 1, kind: 'qr', rest: true }] },
    h:    { beats: 2, level: 1, weight: 3, events: [{ t: 0, d: 2, kind: 'h' }] },
    w:    { beats: 4, level: 1, weight: 1, events: [{ t: 0, d: 4, kind: 'w' }] },
    ee:   { beats: 1, level: 2, weight: 6,
            events: [{ t: 0, d: 0.5, kind: 'e' }, { t: 0.5, d: 0.5, kind: 'e' }],
            beams: [0, 1] },
    hd:   { beats: 3, level: 3, weight: 2, events: [{ t: 0, d: 3, kind: 'hd' }] },
    hr:   { beats: 2, level: 3, weight: 1, events: [{ t: 0, d: 2, kind: 'hr', rest: true }] },
    qde:  { beats: 2, level: 3, weight: 3,
            events: [{ t: 0, d: 1.5, kind: 'qd' }, { t: 1.5, d: 0.5, kind: 'e' }] },
    re:   { beats: 1, level: 3, weight: 2,
            events: [{ t: 0, d: 0.5, kind: 'er', rest: true }, { t: 0.5, d: 0.5, kind: 'e' }] },
    ssss: { beats: 1, level: 4, weight: 3,
            events: [{ t: 0, d: 0.25, kind: 's' }, { t: 0.25, d: 0.25, kind: 's' },
                     { t: 0.5, d: 0.25, kind: 's' }, { t: 0.75, d: 0.25, kind: 's' }],
            beams: [0, 3], half: [[0, 3]] },
    ess:  { beats: 1, level: 4, weight: 2,
            events: [{ t: 0, d: 0.5, kind: 'e' }, { t: 0.5, d: 0.25, kind: 's' },
                     { t: 0.75, d: 0.25, kind: 's' }],
            beams: [0, 2], half: [[1, 2]] },
    sse:  { beats: 1, level: 4, weight: 2,
            events: [{ t: 0, d: 0.25, kind: 's' }, { t: 0.25, d: 0.25, kind: 's' },
                     { t: 0.5, d: 0.5, kind: 'e' }],
            beams: [0, 2], half: [[0, 1]] }
  };

  var LEVELS = [
    { n: 1, text: 'quarter, half and whole notes, and quarter rests' },
    { n: 2, text: 'level 1 and pairs of eighth notes' },
    { n: 3, text: 'level 2 and dotted notes, half rests and eighth rests' },
    { n: 4, text: 'level 3 and sixteenth notes' }
  ];

  /* Where a cell may start, so the middle of a 4/4 bar stays visible: a
     two-beat cell starts on beat 1 or 3, and longer ones on beat 1. */
  function canStart(cell, pos, beats) {
    if (pos + cell.beats > beats) { return false; }
    if (cell.beats >= 3) { return pos === 0; }
    if (cell.beats === 2 && beats === 4) { return pos % 2 === 0; }
    return true;
  }

  function pickWeighted(list, rng) {
    var total = list.reduce(function (a, c) { return a + c.weight; }, 0);
    var r = rng() * total;
    for (var i = 0; i < list.length; i++) {
      r -= list[i].weight;
      if (r < 0) { return list[i]; }
    }
    return list[list.length - 1];
  }

  /* Fills beats [from, to) of a bar with random cells of the level. */
  function fillBeats(level, beats, from, to, rng) {
    var out = [];
    var pos = from;
    while (pos < to) {
      var options = [];
      Object.keys(CELLS).forEach(function (id) {
        var c = CELLS[id];
        if (c.level <= level && canStart(c, pos, beats) && pos + c.beats <= to) {
          options.push({ id: id, weight: c.weight });
        }
      });
      var pick = pickWeighted(options, rng);
      out.push({ id: pick.id, at: pos });
      pos += CELLS[pick.id].beats;
    }
    return out;
  }

  /* Every note and rest in a bar, in order, each with its start in the bar,
     and the cell it came from. A gap is a note left out for Fill the Bar. */
  function barEvents(bar) {
    var out = [];
    bar.cells.forEach(function (c, ci) {
      var evs = c.gap ? c.events : CELLS[c.id].events;
      evs.forEach(function (e, i) {
        out.push({ t: c.at + e.t, d: e.d, kind: e.kind, rest: !!e.rest, gap: !!e.gap,
                   cell: ci, index: i });
      });
    });
    return out;
  }

  function onsets(bar) {
    return barEvents(bar).filter(function (e) { return !e.rest && !e.gap; })
      .map(function (e) { return e.t; });
  }

  /* What a rhythm sounds like: each note's start and length. Two bars with
     the same signature can't be told apart by ear. */
  function signature(bar) {
    return barEvents(bar).filter(function (e) { return !e.rest; })
      .map(function (e) { return e.t + ':' + e.d; }).join(' ');
  }

  function soundsOk(bar) {
    var notes = onsets(bar).length;
    var rests = barEvents(bar).filter(function (e) { return e.rest; }).length;
    return notes >= 1 && rests <= 2;
  }

  function makeBar(level, beats, rng, avoid) {
    for (var tries = 0; tries < 50; tries++) {
      var bar = { beats: beats, cells: fillBeats(level, beats, 0, beats, rng) };
      if (soundsOk(bar) && (!avoid || avoid.indexOf(signature(bar)) < 0)) { return bar; }
    }
    return bar;
  }

  /* A wrong choice for Hear It: the same bar with one or two cells swapped
     for others of the same length, so it differs in a beat or two. */
  function variant(bar, level, rng) {
    var cells = bar.cells.map(function (c) { return { id: c.id, at: c.at }; });
    var changes = 1 + (rng() < 0.4 ? 1 : 0);
    for (var k = 0; k < changes; k++) {
      var i = Math.floor(rng() * cells.length);
      var c = CELLS[cells[i].id];
      var swaps = Object.keys(CELLS).filter(function (id) {
        return id !== cells[i].id && CELLS[id].beats === c.beats && CELLS[id].level <= level &&
          canStart(CELLS[id], cells[i].at, bar.beats);
      });
      if (swaps.length) {
        cells[i].id = swaps[Math.floor(rng() * swaps.length)];
      } else {
        var refill = fillBeats(level, bar.beats, cells[i].at, cells[i].at + c.beats, rng);
        cells.splice.apply(cells, [i, 1].concat(refill));
      }
    }
    return { beats: bar.beats, cells: cells };
  }

  function hearQuestion(level, beats, rng, last) {
    var answer = makeBar(level, beats, rng, last ? [last] : null);
    var choices = [answer];
    var seen = [signature(answer)];
    for (var tries = 0; choices.length < 3 && tries < 80; tries++) {
      var v = tries < 40 ? variant(answer, level, rng) : makeBar(level, beats, rng);
      if (soundsOk(v) && seen.indexOf(signature(v)) < 0) {
        choices.push(v);
        seen.push(signature(v));
      }
    }
    var order = shuffle(choices.map(function (_, i) { return i; }), rng);
    return { kind: 'hear', bar: answer, choices: order.map(function (i) { return choices[i]; }),
             answer: order.indexOf(0) };
  }

  /* Note values for Fill the Bar, by length in beats. */
  var VALUES = [
    { d: 0.5, kind: 'e',  name: 'an eighth note',       beats: '½ beat',   level: 2 },
    { d: 1,   kind: 'q',  name: 'a quarter note',       beats: '1 beat',   level: 1 },
    { d: 1.5, kind: 'qd', name: 'a dotted quarter note', beats: '1½ beats', level: 3 },
    { d: 2,   kind: 'h',  name: 'a half note',          beats: '2 beats',  level: 1 },
    { d: 3,   kind: 'hd', name: 'a dotted half note',   beats: '3 beats',  level: 3 },
    { d: 4,   kind: 'w',  name: 'a whole note',         beats: '4 beats',  level: 1 }
  ];

  function valueOf(d) {
    for (var i = 0; i < VALUES.length; i++) { if (VALUES[i].d === d) { return VALUES[i]; } }
    return null;
  }

  /* A bar with one note missing. The gap lands where that note could
     start: a half note on beat 1 or 3 of a 4/4 bar, an eighth on either
     half of a beat, and so on. */
  function fillQuestion(level, beats, rng) {
    var allowed = VALUES.filter(function (v) {
      return v.level <= level && v.d <= beats && !(v.d === 4 && beats !== 4);
    });
    // A whole-bar gap is rare, since it leaves nothing to count against.
    var pool = allowed.filter(function (v) { return v.d < beats || rng() < 0.15; });
    var value = pool[Math.floor(rng() * pool.length)] || allowed[0];
    var span = value.d === 0.5 ? 1 : value.d === 1.5 ? 2 : value.d;
    var starts = [];
    for (var p = 0; p + span <= beats; p++) {
      if (canStart({ beats: span }, p, beats)) { starts.push(p); }
    }
    var at = starts[Math.floor(rng() * starts.length)];
    var gapCell;
    if (value.d === 0.5) {
      gapCell = rng() < 0.5
        ? [{ t: 0, d: 0.5, kind: 'gap', gap: true }, { t: 0.5, d: 0.5, kind: 'e' }]
        : [{ t: 0, d: 0.5, kind: 'e' }, { t: 0.5, d: 0.5, kind: 'gap', gap: true }];
    } else if (value.d === 1.5) {
      gapCell = [{ t: 0, d: 1.5, kind: 'gap', gap: true }, { t: 1.5, d: 0.5, kind: 'e' }];
    } else {
      gapCell = [{ t: 0, d: value.d, kind: 'gap', gap: true }];
    }
    var cells = fillBeats(level, beats, 0, at, rng)
      .concat([{ gap: true, at: at, beats: span, events: gapCell }])
      .concat(fillBeats(level, beats, at + span, beats, rng));
    var others = shuffle(VALUES.filter(function (v) {
      return v.d !== value.d && (v.level <= level || v.d === 4);
    }), rng).slice(0, 2);
    var choices = others.concat([value]).sort(function (a, b) { return a.d - b.d; });
    return { kind: 'fill', bar: { beats: beats, cells: cells }, value: value,
             choices: choices, answer: choices.indexOf(value) };
  }

  /* The bar with its gap filled by the right note. */
  function filledBar(q) {
    return { beats: q.bar.beats, cells: q.bar.cells.map(function (c) {
      if (!c.gap) { return c; }
      return { gap: true, at: c.at, beats: c.beats, events: c.events.map(function (e) {
        return e.gap ? { t: e.t, d: e.d, kind: q.value.kind, filled: true } : e;
      }) };
    }) };
  }

  /* Matches taps to the notes. Times are in seconds. A phone or a pair of
     Bluetooth headphones can put every tap a little late, so the taps are
     first shifted by their typical offset, up to 0.12 s either way; then
     each note takes the nearest unused tap within `tol`. Any tap left over
     is an extra one. */
  function judge(notes, taps, tol) {
    var offsets = [];
    taps.forEach(function (tp) {
      var best = null;
      notes.forEach(function (n) {
        if (best === null || Math.abs(tp - n) < Math.abs(best)) { best = tp - n; }
      });
      if (best !== null && Math.abs(best) < 0.25) { offsets.push(best); }
    });
    var shift = 0;
    if (offsets.length >= 2) {
      offsets.sort(function (a, b) { return a - b; });
      shift = offsets[Math.floor(offsets.length / 2)];
      shift = Math.max(-0.12, Math.min(0.12, shift));
    }
    var used = taps.map(function () { return false; });
    var hits = notes.map(function (n) {
      var bestI = -1;
      taps.forEach(function (tp, i) {
        if (used[i]) { return; }
        var off = Math.abs(tp - shift - n);
        if (off <= tol && (bestI < 0 || off < Math.abs(taps[bestI] - shift - n))) { bestI = i; }
      });
      if (bestI >= 0) { used[bestI] = true; }
      return bestI;
    });
    var extras = [];
    used.forEach(function (u, i) { if (!u) { extras.push(i); } });
    return { hits: hits, extras: extras, shift: shift,
             pass: hits.every(function (h) { return h >= 0; }) && extras.length === 0 };
  }

  /* How close a tap must be, in seconds: a fifth of a beat when timing is
     easy, an eighth when strict, and never more than 45% of the gap to the
     nearest note, so two quick notes can't share one tap. */
  function tolerance(bar, secondsPerBeat, strict) {
    var t = onsets(bar);
    var gap = Infinity;
    for (var i = 1; i < t.length; i++) { gap = Math.min(gap, t[i] - t[i - 1]); }
    var base = (strict ? 0.12 : 0.2) * secondsPerBeat;
    return Math.max(0.05, Math.min(base, 0.45 * gap * secondsPerBeat));
  }

  function shuffle(list, rng) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CELLS: CELLS, VALUES: VALUES, canStart: canStart, makeBar: makeBar,
                       barEvents: barEvents, onsets: onsets, signature: signature,
                       variant: variant, hearQuestion: hearQuestion, fillQuestion: fillQuestion,
                       filledBar: filledBar, judge: judge, tolerance: tolerance, valueOf: valueOf };
  }
  if (typeof document === 'undefined') { return; }

  /* ---------- Sound ---------- */

  var audio = null;

  /* A tenth of a second of silence as a WAV file. Playing it through an
     audio element moves an iPhone's web audio from the ringer channel, which
     the silent switch mutes, to the media channel. */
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
      master.gain.value = 0.6;
      master.connect(comp);
      comp.connect(ctx.destination);
      var tick = ctx.createBufferSource();
      tick.buffer = ctx.createBuffer(1, 1, 22050);
      tick.connect(ctx.destination);
      tick.start(0);
      audio = { ctx: ctx, out: master };
    }
    return audio;
  }

  /* Runs fn once the audio is running, as a phone may take a moment. */
  function whenReady(fn) {
    var a = getAudio();
    if (!a) { return; }
    if (a.ctx.state === 'running') { fn(a); return; }
    var resumed = a.ctx.resume();
    if (resumed && resumed.then) { resumed.then(function () { fn(a); }, function () { fn(a); }); }
    else { fn(a); }
  }

  /* The metronome: a short wooden tick, higher on the first beat. */
  function click(a, time, accent) {
    var ctx = a.ctx;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1760 : 1180, time);
    osc.frequency.exponentialRampToValueAtTime(accent ? 1400 : 950, time + 0.04);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.32, time + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
    osc.connect(g);
    g.connect(a.out);
    osc.start(time);
    osc.stop(time + 0.08);
  }

  /* A rhythm note: a soft held tone, so a half note sounds longer than a
     quarter note and a rest sounds like a rest. */
  function tone(a, time, seconds) {
    var ctx = a.ctx;
    var len = Math.max(0.08, seconds * 0.85);
    var g = ctx.createGain();
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.5, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.3, time + 0.15);
    g.gain.setValueAtTime(0.3, time + len - 0.04);
    g.gain.linearRampToValueAtTime(0.0001, time + len);
    [[523.25, 'triangle', 1], [1046.5, 'sine', 0.25]].forEach(function (p) {
      var osc = ctx.createOscillator();
      var pg = ctx.createGain();
      osc.type = p[1];
      osc.frequency.value = p[0];
      pg.gain.value = p[2];
      osc.connect(pg);
      pg.connect(lp);
      osc.start(time);
      osc.stop(time + len + 0.05);
    });
    lp.connect(g);
    g.connect(a.out);
  }

  /* The sound of a tap: a quick drum knock. */
  function knock(a) {
    var ctx = a.ctx;
    var time = ctx.currentTime;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, time);
    osc.frequency.exponentialRampToValueAtTime(130, time + 0.09);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.7, time + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    osc.connect(g);
    g.connect(a.out);
    osc.start(time);
    osc.stop(time + 0.16);
  }

  /* The audio-clock time at which a key or touch event happened, counted
     as the sound heard from the speaker, so it lines up with the clicks. */
  function eventTime(a, e) {
    var ctx = a.ctx;
    var stamp = e && e.timeStamp ? e.timeStamp : performance.now();
    if (ctx.getOutputTimestamp) {
      var ts = ctx.getOutputTimestamp();
      if (ts && ts.performanceTime) { return ts.contextTime + (stamp - ts.performanceTime) / 1000; }
    }
    var lag = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
    return ctx.currentTime - (performance.now() - stamp) / 1000 - lag;
  }

  /* ---------- Drawing ---------- */

  var B = 64;        // width of a beat, wider in a bar with sixteenths
  var X0 = 50;       // where the first beat starts, after the time signature
  var LINE = 62;     // the one staff line
  var TOP = 24;      // the top of a stem
  var INK = '#1d2433';

  function xOf(t) { return X0 + 12 + t * B; }

  function beatWidth(bar) {
    return barEvents(bar).some(function (e) { return e.d === 0.25; }) ? 96 : 64;
  }

  /* An oval as an SVG path: centre, half-width, half-height, tilt. */
  function ovalPath(cx, cy, rx, ry, deg) {
    var r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    var pts = [];
    for (var i = 0; i < 24; i++) {
      var a = i / 24 * 2 * Math.PI;
      var x = rx * Math.cos(a), y = ry * Math.sin(a);
      pts.push((cx + x * c - y * s).toFixed(2) + ' ' + (cy + x * s + y * c).toFixed(2));
    }
    return 'M' + pts.join(' L') + ' Z';
  }

  function head(x, kind, color) {
    if (kind === 'w') {
      return '<path fill="' + color + '" fill-rule="evenodd" d="' +
        ovalPath(x, LINE, 9.5, 6.2, 0) + ' ' + ovalPath(x, LINE, 4.6, 3.6, -55) + '"/>';
    }
    if (kind === 'h' || kind === 'hd') {
      return '<path fill="' + color + '" fill-rule="evenodd" d="' +
        ovalPath(x, LINE, 7.6, 5.4, -20) + ' ' + ovalPath(x, LINE, 5.4, 2.6, -30) + '"/>';
    }
    return '<path fill="' + color + '" d="' + ovalPath(x, LINE, 7.6, 5.4, -20) + '"/>';
  }

  function stemX(x) { return x + 6.6; }

  function flag(x, color) {
    var sx = stemX(x);
    return '<path fill="' + color + '" d="M' + sx + ' ' + TOP + ' c 1 9 12 11 9 24 c -1 -8 -5 -11 -9 -13 z"/>';
  }

  function rest(x, kind, color) {
    if (kind === 'qr') {
      return '<path transform="translate(' + x + ' 32)" fill="' + color + '" d="M -3.2 12 L 3.6 20.2 ' +
        'Q 0.4 22.6 0.4 26 Q 0.6 29.4 4.2 33.6 L 3.4 34.4 Q -1.4 31.8 -2.6 35.4 Q -3.4 38.6 0.2 42.4 ' +
        'L -0.4 43 Q -6.6 39.6 -5.6 34.8 Q -4.6 31 0.8 32.2 L -5.4 24.6 Q -1.6 21.6 -1.6 17.6 ' +
        'Q -1.8 14.8 -3.8 12.6 Z"/>';
    }
    if (kind === 'hr') {
      return '<rect x="' + (x - 7) + '" y="' + (LINE - 6) + '" width="14" height="6" fill="' + color + '"/>';
    }
    // eighth rest
    return '<circle cx="' + (x - 2) + '" cy="53" r="3.2" fill="' + color + '"/>' +
      '<path fill="none" stroke="' + color + '" stroke-width="2.4" stroke-linecap="round" d="M' +
      (x - 3) + ' 55 Q' + (x + 1) + ' 57 ' + (x + 5) + ' 51 L' + (x) + ' 73"/>';
  }

  /* One note or rest. `alone` gives an eighth note its flag. */
  function drawEvent(e, x, color, alone, stemTop) {
    if (e.rest) { return rest(x, e.kind, color); }
    var s = head(x, e.kind, color);
    if (e.kind !== 'w') {
      s += '<line x1="' + stemX(x) + '" x2="' + stemX(x) + '" y1="' + (LINE - 2) + '" y2="' +
        (stemTop || TOP) + '" stroke="' + color + '" stroke-width="1.8"/>';
    }
    if (e.kind === 'hd' || e.kind === 'qd') {
      s += '<circle cx="' + (x + 14) + '" cy="' + (LINE - 3) + '" r="2.4" fill="' + color + '"/>';
    }
    if (alone && (e.kind === 'e' || e.kind === 's')) { s += flag(x, color); }
    return s;
  }

  /* A bar of rhythm on one line. o.colors maps an event's place in the bar
     to a colour; o.taps lists taps as [beat, colour]; o.counts writes the
     beat numbers under the line. */
  function drawBar(bar, o) {
    o = o || {};
    B = beatWidth(bar);
    var beats = bar.beats;
    var width = X0 + beats * B + 22;
    var evs = barEvents(bar);
    var s = '<svg viewBox="0 0 ' + width + ' 104" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">';
    s += '<line x1="6" x2="' + (width - 8) + '" y1="' + LINE + '" y2="' + LINE + '" stroke="#555" stroke-width="1.4"/>';
    s += '<text x="24" y="59" class="rq-ts">' + beats + '</text><text x="24" y="85" class="rq-ts">4</text>';
    var end = width - 8;
    s += '<line x1="' + (end - 6) + '" x2="' + (end - 6) + '" y1="44" y2="80" stroke="#555" stroke-width="1.4"/>' +
      '<line x1="' + (end - 1.5) + '" x2="' + (end - 1.5) + '" y1="44" y2="80" stroke="#555" stroke-width="4"/>';
    if (o.counts) {
      for (var b = 0; b < beats; b++) {
        s += '<text x="' + xOf(b) + '" y="101" class="rq-count-num">' + (b + 1) + '</text>';
      }
    }
    if (o.playhead) {
      s += '<line class="rq-playhead" x1="0" x2="0" y1="16" y2="88" stroke="#1e9ad6" stroke-width="2.5" ' +
        'stroke-linecap="round" opacity="0"/>';
    }
    var colorOf = function (i) { return (o.colors && o.colors[i]) || INK; };
    // Beamed groups first, then everything else.
    var beamed = {};
    bar.cells.forEach(function (c, ci) {
      var cell = c.gap ? null : CELLS[c.id];
      if (!cell || !cell.beams) { return; }
      var idx = [];
      evs.forEach(function (e, i) { if (e.cell === ci) { idx.push(i); } });
      var first = idx[cell.beams[0]], last = idx[cell.beams[1]];
      var x1 = stemX(xOf(evs[first].t)), x2 = stemX(xOf(evs[last].t));
      s += '<rect x="' + (x1 - 0.9) + '" y="' + TOP + '" width="' + (x2 - x1 + 1.8) + '" height="5.5" fill="' + INK + '"/>';
      (cell.half || []).forEach(function (h) {
        var a = stemX(xOf(evs[idx[h[0]]].t)), z = stemX(xOf(evs[idx[h[1]]].t));
        s += '<rect x="' + (a - 0.9) + '" y="' + (TOP + 8.5) + '" width="' + (z - a + 1.8) + '" height="5" fill="' + INK + '"/>';
      });
      idx.forEach(function (i) { beamed[i] = true; });
    });
    evs.forEach(function (e, i) {
      var x = xOf(e.t);
      if (e.gap) {
        var w = Math.max(28, e.d * B - 8);
        s += '<rect x="' + (x - 12) + '" y="30" width="' + w + '" height="48" rx="8" fill="#fff7d6" ' +
          'stroke="#e0a800" stroke-width="2" stroke-dasharray="5 4"/>' +
          '<text x="' + (x - 12 + w / 2) + '" y="62" class="rq-gap-q">?</text>';
        return;
      }
      s += drawEvent(e, x, e.filled ? '#2e9e5b' : colorOf(i), !beamed[i]);
    });
    (o.taps || []).forEach(function (tp) {
      var tx = xOf(tp[0]);
      if (tx < 4 || tx > width - 4) { return; }
      s += '<path d="M' + tx + ' 84 l -5 8 h 10 z" fill="' + tp[1] + '"/>';
    });
    return s + '</svg>';
  }

  /* One note on its own, for the Fill the Bar buttons. */
  function drawValue(v) {
    var e = { t: 0, d: v.d, kind: v.kind };
    return '<svg viewBox="-16 18 40 66" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      drawEvent(e, 0, INK, true) + '</svg>';
  }

  /* ---------- The game ---------- */

  var root = document.getElementById('rq-game');
  var opts = document.getElementById('rq-options');
  if (!root || !opts) { return; }

  var el = {
    modes: root.querySelector('.rq-modes'),
    stars: root.querySelector('.rq-stars'),
    count: root.querySelector('.rq-progress'),
    prompt: root.querySelector('.rq-prompt'),
    score: root.querySelector('.rq-score'),
    beats: root.querySelector('.rq-beats'),
    choices: root.querySelector('.rq-choices'),
    pad: root.querySelector('.rq-pad'),
    go: root.querySelector('.rq-go'),
    hear: root.querySelector('.rq-hear'),
    skip: root.querySelector('.rq-skip'),
    status: root.querySelector('.rq-status'),
    review: root.querySelector('.rq-review'),
    level: opts.querySelector('.rq-level-buttons')
  };

  var MODES = [
    { id: 'hear', name: 'Hear It' },
    { id: 'tap', name: 'Tap It' },
    { id: 'echo', name: 'Echo' },
    { id: 'fill', name: 'Fill the Bar' },
    { id: 'mix', name: 'Mix' }
  ];
  var PROMPTS = {
    hear: 'Listen, then pick the rhythm you heard.',
    tap: 'Press Start, wait for the four clicks, then tap the rhythm.',
    echo: 'Press Start and listen. Then tap the same rhythm right back.',
    fill: 'One note is missing. Which note fills the gap?'
  };
  var PRAISE = ['Yes!', 'Right!', 'You got it!', 'Great!', 'Nice one!', 'That’s it!'];
  var TAP_PRAISE = ['Right on the beat!', 'Perfect timing!', 'Great rhythm!', 'You nailed it!'];
  var LENGTH = 10;

  var settings = { mode: 'hear', level: 2, beats: 4, bpm: 80, strict: false };
  var state;
  var timers = [];
  var raf = null;

  function rng() { return Math.random(); }

  function later(ms, fn) { timers.push(setTimeout(fn, ms)); }

  function stopAll() {
    timers.forEach(clearTimeout);
    timers = [];
    if (raf) { cancelAnimationFrame(raf); raf = null; }
  }

  function spb() { return 60 / settings.bpm; }

  function newGame() {
    stopAll();
    state = { at: 0, marks: [], kinds: [], done: false, last: null };
    el.review.hidden = true;
    nextQuestion();
  }

  function nextQuestion() {
    stopAll();
    if (state.at >= LENGTH) { finish(); return; }
    var kind = settings.mode === 'mix'
      ? ['hear', 'tap', 'echo', 'fill'][Math.floor(rng() * 4)] : settings.mode;
    var q;
    if (kind === 'hear') {
      q = hearQuestion(settings.level, settings.beats, rng, state.last);
    } else if (kind === 'fill') {
      q = fillQuestion(settings.level, settings.beats, rng);
    } else {
      q = { kind: kind, bar: makeBar(settings.level, settings.beats, rng, state.last ? [state.last] : null) };
    }
    state.last = signature(q.kind === 'fill' ? filledBar(q) : q.bar);
    state.q = q;
    state.tries = 0;
    state.phase = 'ready';     // ready, playing, tapping, answered
    state.tried = [];
    state.result = null;
    state.played = false;
    say('');
    draw();
    // A Hear It rhythm plays by itself once the sound has been switched on.
    if (kind === 'hear' && audio && state.at > 0) { later(500, listen); }
  }

  function current() { return state.q; }

  /* ----- Playing ----- */

  /* Plays `bars` bars of clicks from `start`, lights the beat dots, and
     calls back at the start of each bar. */
  function clicks(a, start, bars, onBar) {
    var n = settings.beats, s = spb();
    for (var b = 0; b < bars; b++) {
      for (var i = 0; i < n; i++) {
        var t = start + (b * n + i) * s;
        click(a, t, i === 0);
        (function (beat, bar, time) {
          later(Math.max(0, (time - a.ctx.currentTime) * 1000), function () {
            lightBeat(beat, bar);
            if (beat === 0 && onBar) { onBar(bar); }
          });
        })(i, b, t);
      }
    }
  }

  function playBar(a, bar, start) {
    barEvents(bar).forEach(function (e) {
      if (!e.rest && !e.gap) { tone(a, start + e.t * spb(), e.d * spb()); }
    });
  }

  /* Moves the blue line across the bar from `start`. */
  function playhead(a, start) {
    if (raf) { cancelAnimationFrame(raf); }
    var line = el.score.querySelector('.rq-playhead');
    if (!line) { return; }
    var width = beatWidth(current().bar);
    var total = settings.beats * spb();
    var step = function () {
      var t = a.ctx.currentTime - start;
      if (t > total + 0.05) { line.setAttribute('opacity', '0'); raf = null; return; }
      if (t >= 0) {
        B = width;
        var x = xOf(t / spb()) - 10;
        line.setAttribute('x1', x);
        line.setAttribute('x2', x);
        line.setAttribute('opacity', '0.8');
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  /* Hear It and Fill the Bar: a bar of clicks, then the rhythm with the
     clicks going on under it. `after` runs once it has finished. */
  function listen(after) {
    var q = current();
    if (state.done || !q) { return; }
    whenReady(function (a) {
      stopAll();
      var start = a.ctx.currentTime + 0.15;
      var bar = q.kind === 'fill' ? filledBar(q) : q.bar;
      var len = settings.beats * spb();
      clicks(a, start, 2, function (b) { say(b === 0 ? 'Here it comes…' : ''); });
      playBar(a, bar, start + len);
      if (q.kind !== 'hear') { later((len + 0.1) * 1000, function () { playhead(a, start + len); }); }
      state.played = true;
      later((2 * len + 0.15) * 1000, function () { lightBeat(-1); draw(); });
      if (after) { later((2 * len + 1) * 1000, after); }
      draw();
    });
  }

  /* Tap It and Echo. Tap It: a bar of clicks, then the child's bar. Echo:
     a bar of clicks, the game's bar, then the child's bar. */
  function startTapping() {
    var q = current();
    if (state.done || !q) { return; }
    whenReady(function (a) {
      stopAll();
      var len = settings.beats * spb();
      var start = a.ctx.currentTime + 0.15;
      var bars = q.kind === 'echo' ? 3 : 2;
      var yours = start + (bars - 1) * len;
      state.phase = 'tapping';
      state.taps = [];
      state.window = [yours - Math.min(0.35 * spb(), 0.25), yours + len + 0.3 * spb()];
      state.barStart = yours;
      state.result = null;
      clicks(a, start, bars, function (b) {
        if (b === bars - 1) {
          say('Your turn: tap!');
          el.pad.classList.add('is-live');
          if (q.kind === 'tap') { playhead(a, yours); }
        } else if (q.kind === 'echo' && b === 1) {
          say('Listen…');
        } else {
          say(q.kind === 'echo' ? 'Get ready to listen…' : 'Get ready…');
        }
      });
      if (q.kind === 'echo') { playBar(a, q.bar, start + len); }
      later((state.window[1] - a.ctx.currentTime) * 1000 + 60, function () { finishTapping(a); });
      draw();
    });
  }

  function tap(e) {
    if (state.phase !== 'tapping' || !audio) { return; }
    var a = audio;
    knock(a);
    var t = eventTime(a, e);
    el.pad.classList.remove('is-hit');
    void el.pad.offsetWidth;
    el.pad.classList.add('is-hit');
    if (t >= state.window[0] && t <= state.window[1]) { state.taps.push(t); }
  }

  function finishTapping(a) {
    var q = current();
    el.pad.classList.remove('is-live');
    lightBeat(-1);
    var s = spb();
    var notes = onsets(q.bar).map(function (t) { return state.barStart + t * s; });
    var r = judge(notes, state.taps, tolerance(q.bar, s, settings.strict));
    state.result = r;
    if (r.pass) {
      award(state.tries === 0 ? 1 : 0);
      say(state.tries === 0 ? TAP_PRAISE[Math.floor(rng() * TAP_PRAISE.length)]
                            : 'You got it! No star for that one.');
      state.phase = 'answered';
    } else {
      state.tries += 1;
      var missed = r.hits.filter(function (h) { return h < 0; }).length;
      var parts = [];
      if (state.taps.length === 0) {
        parts.push('No taps came in that bar.');
      } else {
        if (missed) { parts.push(missed === 1 ? '1 note was missed' : missed + ' notes were missed'); }
        if (r.extras.length) {
          parts.push(r.extras.length === 1 ? '1 tap was extra' : r.extras.length + ' taps were extra');
        }
        parts = [parts.join(' and ') + '.'];
      }
      say(parts.join(' ') + ' Red marks show where. Try again!');
      state.phase = 'ready';
    }
    draw();
  }

  /* ----- Answering ----- */

  function award(mark) {
    state.marks.push(mark);
    state.kinds.push(current().kind);
  }

  function choose(i) {
    var q = current();
    if (state.done || state.phase === 'answered' || !q || (q.kind !== 'hear' && q.kind !== 'fill')) { return; }
    if (q.kind === 'hear' && !state.played) { say('Press Listen first.'); return; }
    if (i < 0 || i >= q.choices.length || state.tried.indexOf(i) >= 0) { return; }
    if (i === q.answer) {
      award(state.tries === 0 ? 1 : 0);
      state.phase = 'answered';
      if (q.kind === 'fill') {
        say((state.tries === 0 ? PRAISE[Math.floor(rng() * PRAISE.length)] + ' ' : 'You got it! No star for that one. ') +
            'It’s ' + q.value.name + ': ' + q.value.beats + '.');
        draw();
        listen(advance);
      } else {
        say(state.tries === 0 ? PRAISE[Math.floor(rng() * PRAISE.length)] : 'You got it! No star for that one.');
        draw();
        later(1400, advance);
      }
    } else {
      state.tries += 1;
      state.tried.push(i);
      say(q.kind === 'hear' ? 'Not that one. Listen again and look closely.'
                            : 'Not that one. Count the beats the gap needs.');
      draw();
      var card = el.choices.querySelectorAll('button')[i];
      if (card) { card.classList.add('is-shaking'); }
    }
  }

  function skip() {
    var q = current();
    if (state.done || !q || state.phase === 'answered' || state.phase === 'tapping') { return; }
    stopAll();
    award(0);
    state.phase = 'answered';
    state.skipped = true;
    if (q.kind === 'fill') {
      say('That one was ' + q.value.name + ': ' + q.value.beats + '.');
    } else if (q.kind === 'hear') {
      say('That one was the glowing rhythm.');
    } else {
      say('Here’s how that one goes.');
    }
    draw();
    if (q.kind === 'hear') {
      later(1800, advance);
    } else {
      listen(q.kind === 'fill' ? advance : null);
    }
  }

  function advance() {
    state.at += 1;
    state.skipped = false;
    nextQuestion();
  }

  function finish() {
    stopAll();
    state.done = true;
    state.q = null;
    var total = state.marks.reduce(function (a, b) { return a + b; }, 0);
    say('You got ' + total + ' star' + (total === 1 ? '' : 's') + ' out of ' + LENGTH + '.');
    draw();
    var html = '';
    if (settings.mode === 'mix') {
      var rows = ['hear', 'tap', 'echo', 'fill'].map(function (k) {
        var n = 0, got = 0;
        state.kinds.forEach(function (kk, i) { if (kk === k) { n++; got += state.marks[i]; } });
        if (!n) { return ''; }
        var name = MODES.filter(function (m) { return m.id === k; })[0].name;
        return '<li><span class="rq-name">' + name + '</span><span>' + got + ' of ' + n + '</span></li>';
      }).join('');
      html = '<ul>' + rows + '</ul>';
    }
    el.review.innerHTML = html + '<p>Press New game to play again.</p>';
    el.review.hidden = false;
  }

  /* ----- Drawing the game ----- */

  function say(text) { el.status.textContent = text; }

  function lightBeat(beat, bar) {
    el.beats.querySelectorAll('.rq-beat').forEach(function (d, i) {
      d.classList.toggle('is-on', i === beat);
      d.classList.toggle('is-first', i === beat && beat === 0);
    });
  }

  function drawModes() {
    el.modes.innerHTML = MODES.map(function (m) {
      return '<button type="button" data-mode="' + m.id + '" aria-pressed="' +
        (settings.mode === m.id) + '">' + m.name + '</button>';
    }).join('');
  }

  function draw() {
    drawModes();
    var html = '';
    for (var i = 0; i < LENGTH; i++) {
      var m = state.marks[i];
      html += '<span class="rq-slot' + (m === 1 ? ' is-full' : '') + '">★</span>';
    }
    el.stars.innerHTML = html;
    var total = state.marks.reduce(function (a, b) { return a + b; }, 0);
    el.stars.setAttribute('aria-label', total + ' of ' + LENGTH + ' stars');

    var dots = '';
    for (var b = 0; b < settings.beats; b++) { dots += '<span class="rq-beat">' + (b + 1) + '</span>'; }
    if (el.beats.children.length !== settings.beats) { el.beats.innerHTML = dots; }

    var q = current();
    if (state.done || !q) {
      el.count.textContent = '';
      el.prompt.textContent = '';
      el.score.innerHTML = '';
      el.choices.innerHTML = '';
      el.pad.hidden = true;
      el.go.hidden = true;
      el.hear.hidden = true;
      el.skip.hidden = true;
      el.beats.hidden = true;
      return;
    }
    var modeName = MODES.filter(function (m) { return m.id === q.kind; })[0].name;
    el.count.textContent = 'Rhythm ' + (state.at + 1) + ' of ' + LENGTH +
      (settings.mode === 'mix' ? ' · ' + modeName : '');
    el.prompt.textContent = PROMPTS[q.kind];
    el.beats.hidden = false;

    // The bar in the middle.
    var answered = state.phase === 'answered';
    if (q.kind === 'hear') {
      el.score.innerHTML = '<div class="rq-mystery" aria-hidden="true">♪ ? ♪</div>';
    } else if (q.kind === 'echo' && !state.result && !answered) {
      el.score.innerHTML = '<div class="rq-mystery" aria-hidden="true">👂 ? 👏</div>';
    } else {
      var o = { counts: true, playhead: true };
      if (state.result) { marksFor(q, state.result, o); }
      el.score.innerHTML = drawBar(q.kind === 'fill' && answered ? filledBar(q) : q.bar, o);
    }

    // The choices.
    if (q.kind === 'hear') {
      el.choices.className = 'rq-choices is-bars';
      el.choices.innerHTML = q.choices.map(function (bar, i) {
        var cls = state.tried.indexOf(i) >= 0 ? ' is-tried' : '';
        if (answered && i === q.answer) { cls += ' is-right'; }
        return '<button type="button" data-choice="' + i + '" class="' + cls + '" aria-label="Rhythm ' +
          (i + 1) + '"><span class="rq-num">' + (i + 1) + '</span>' + drawBar(bar) + '</button>';
      }).join('');
    } else if (q.kind === 'fill') {
      el.choices.className = 'rq-choices is-values';
      el.choices.innerHTML = q.choices.map(function (v, i) {
        var cls = state.tried.indexOf(i) >= 0 ? ' is-tried' : '';
        if (answered && i === q.answer) { cls += ' is-right'; }
        return '<button type="button" data-choice="' + i + '" class="' + cls + '" aria-label="' + v.name +
          '"><span class="rq-num">' + (i + 1) + '</span>' + drawValue(v) + '</button>';
      }).join('');
    } else {
      el.choices.className = 'rq-choices';
      el.choices.innerHTML = '';
    }

    // The tap pad and the buttons.
    var tapping = q.kind === 'tap' || q.kind === 'echo';
    el.pad.hidden = !tapping;
    el.go.hidden = false;
    el.hear.hidden = q.kind !== 'tap' || answered;
    el.skip.hidden = answered;
    el.go.disabled = state.phase === 'tapping';
    el.skip.disabled = state.phase === 'tapping';
    el.hear.disabled = state.phase === 'tapping';
    if (answered) {
      el.go.textContent = state.at + 1 >= LENGTH ? 'Finish' : 'Next ▶';
      el.go.hidden = q.kind === 'hear' || q.kind === 'fill';
    } else if (q.kind === 'hear') {
      el.go.textContent = state.played ? '▶ Listen again' : '▶ Listen';
    } else if (q.kind === 'fill') {
      el.go.hidden = true;
    } else {
      el.go.textContent = state.tries ? '↻ Try again' : '▶ Start';
    }
  }

  /* Colours the notes that got a tap green and the ones missed red, and
     marks each tap under the line. */
  function marksFor(q, r, o) {
    var evs = barEvents(q.bar);
    var noteIdx = [];
    evs.forEach(function (e, i) { if (!e.rest) { noteIdx.push(i); } });
    o.colors = {};
    r.hits.forEach(function (h, k) { o.colors[noteIdx[k]] = h >= 0 ? '#2e9e5b' : '#d0342c'; });
    var s = spb();
    o.taps = state.taps.map(function (t, i) {
      return [(t - r.shift - state.barStart) / s, r.extras.indexOf(i) >= 0 ? '#d0342c' : '#2e9e5b'];
    });
  }

  function drawLevels() {
    el.level.innerHTML = LEVELS.map(function (l) {
      return '<button type="button" data-level="' + l.n + '" aria-pressed="' +
        (settings.level === l.n) + '" title="' + l.text + '">' + l.n + '</button>';
    }).join('');
    opts.querySelectorAll('[data-beats]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.beats) === settings.beats));
    });
    opts.querySelectorAll('[data-bpm]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.bpm) === settings.bpm));
    });
    opts.querySelectorAll('[data-strict]').forEach(function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.strict === 'yes') === settings.strict));
    });
    var line = opts.querySelector('.rq-level-text');
    if (line) { line.textContent = 'Level ' + settings.level + ': ' + LEVELS[settings.level - 1].text + '.'; }
  }

  /* ----- Input ----- */

  function primary() {
    var q = current();
    if (state.done) { newGame(); return; }
    if (!q || state.phase === 'tapping') { return; }
    if (state.phase === 'answered') { advance(); return; }
    if (q.kind === 'hear' || q.kind === 'fill') { listen(); return; }
    startTapping();
  }

  function onClick(e) {
    var b = e.target.closest('button');
    if (!b || b === el.pad) { return; }
    if (b.dataset.mode) {
      settings.mode = b.dataset.mode;
      newGame();
    } else if (b.dataset.choice !== undefined) {
      choose(Number(b.dataset.choice));
    } else if (b.dataset.level) {
      settings.level = Number(b.dataset.level);
      drawLevels();
      newGame();
    } else if (b.dataset.beats) {
      settings.beats = Number(b.dataset.beats);
      el.beats.innerHTML = '';
      drawLevels();
      newGame();
    } else if (b.dataset.bpm) {
      settings.bpm = Number(b.dataset.bpm);
      drawLevels();
    } else if (b.dataset.strict) {
      settings.strict = b.dataset.strict === 'yes';
      drawLevels();
    } else if (b === el.go) {
      primary();
    } else if (b === el.hear) {
      whenReady(function (a) {
        if (state.phase === 'tapping') { return; }
        stopAll();
        var start = a.ctx.currentTime + 0.15, len = settings.beats * spb();
        clicks(a, start, 2, function (bb) { say(bb === 0 ? 'Listen…' : ''); });
        playBar(a, current().bar, start + len);
        later((len + 0.1) * 1000, function () { playhead(a, start + len); });
        later((2 * len + 0.2) * 1000, function () { lightBeat(-1); say('Now you try: press Start.'); });
      });
    } else if (b === el.skip) {
      skip();
    } else if (b.classList.contains('rq-new')) {
      newGame();
    }
  }

  root.addEventListener('click', onClick);
  opts.addEventListener('click', onClick);
  el.pad.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    if (state.phase === 'tapping') { tap(e); }
    else { primary(); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) { return; }
    if (e.metaKey || e.ctrlKey || e.altKey) { return; }
    var q = current();
    if (e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      if (e.repeat) { return; }
      if (state.phase === 'tapping') { tap(e); } else { primary(); }
    } else if (e.key === 'Enter') {
      if (state.phase === 'answered' || state.done) { e.preventDefault(); primary(); }
    } else if (/^[1-4]$/.test(e.key) && q && (q.kind === 'hear' || q.kind === 'fill')) {
      choose(Number(e.key) - 1);
    } else if (state.phase === 'tapping' && !e.repeat && e.key.length === 1) {
      tap(e);
    }
  });

  drawLevels();
  newGame();
})();

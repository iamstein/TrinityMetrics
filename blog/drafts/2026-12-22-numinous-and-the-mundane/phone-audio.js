/* The sound engine every game shares, with what iPhones and iPads need.

   Phones only start sound inside a tap, so the engine is made on the first
   tap that makes a sound. Each start does three things for an iPhone:
   - it asks for the playback audio session (Safari 17 and later), which
     plays sound with the silent switch on, as a video would;
   - it plays a moment of silence through an ordinary audio element, the
     older way to get the same session;
   - it plays one silent sample through the engine, which older versions
     need before they play anything.

   Leaving the browser and coming back is where sound used to stop: the
   phone pauses the engine, may hand the audio session to another app, and
   an engine woken afterwards can stay stuck or run without a sound. So the
   engine is paused when the page is hidden, and the first tap after coming
   back closes it and builds a new one, claiming the session again. An
   engine that will not start at other times is replaced the same way on
   the tap after. Each game rebuilds its own parts when the engine it is
   given is not the one it had, keeping the recordings it has decoded. */
(function () {
  'use strict';
  if (window.PhoneAudio) { return; }

  var Ctx = window.AudioContext || window.webkitAudioContext;
  var ctx = null, silent = null, stuck = false, slept = false;

  /* A tenth of a second of silence as a WAV file. */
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

  /* While a game listens to the microphone (games/voice-mic.js), the
     session stays the one that records as well, so the microphone is not
     cut off. */
  function claimPlayback() {
    try {
      var listening = window.VoiceMic && window.VoiceMic.isOpen && window.VoiceMic.isOpen();
      if (navigator.audioSession) { navigator.audioSession.type = listening ? 'play-and-record' : 'playback'; }
    } catch (e) { /* not offered */ }
    try {
      if (!silent) {
        silent = new Audio(silentWav());
        silent.setAttribute('playsinline', '');
      }
      silent.currentTime = 0;
      var played = silent.play();
      if (played && played.catch) { played.catch(function () {}); }
    } catch (e) { /* no audio element */ }
  }

  function tick(c) {
    var src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050);
    src.connect(c.destination);
    src.start(0);
  }

  /* The engine, made or woken as needed. Call it inside a tap. */
  function context() {
    if (!Ctx) { return null; }
    if (ctx && (stuck || slept || ctx.state === 'closed') && !document.hidden) {
      try { ctx.close(); } catch (e) { /* already closed */ }
      ctx = null;
      stuck = false;
      slept = false;
    }
    if (!ctx) {
      claimPlayback();
      ctx = new Ctx();
      tick(ctx);
    }
    if (ctx.state !== 'running') {
      claimPlayback();
      var c = ctx;
      try {
        var resumed = c.resume();
        if (resumed && resumed.catch) { resumed.catch(function () {}); }
      } catch (e) { /* resumed below or rebuilt */ }
      tick(c);
      setTimeout(function () {
        if (c === ctx && c.state !== 'running' && !document.hidden) { stuck = true; }
      }, 600);
    }
    return ctx;
  }

  function sleep() {
    if (!ctx) { return; }
    slept = true;
    if (ctx.state === 'running') {
      try { ctx.suspend(); } catch (e) { /* nothing to pause */ }
    }
  }

  document.addEventListener('visibilitychange', function () { if (document.hidden) { sleep(); } });
  window.addEventListener('pagehide', sleep);

  /* Any tap or key after coming back wakes the engine, before the game
     hears about the tap. */
  ['pointerdown', 'touchend', 'keydown'].forEach(function (type) {
    document.addEventListener(type, function () {
      if (ctx && (stuck || slept || ctx.state !== 'running')) { context(); }
    }, true);
  });

  window.PhoneAudio = { context: context };
})();

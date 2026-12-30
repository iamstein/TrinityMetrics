/* Countries of the World: a map quiz.

   Three ways to play. "Learn it" colours each country in turn and names it,
   on screen and aloud, and the player presses Next. On a map that writes
   the places' names in Learn it, a second choice leaves them off, so the
   player can guess a place and tap it to check. "Find it" names a
   country and the player taps it on the map. "Name it" colours a country
   and the player picks its name from four, or types it. The map can show the whole world or one continent, and it
   pans and zooms with a drag, a pinch, the mouse wheel or the buttons.

   Country shapes come from world-countries.js (window.WORLD_COUNTRIES),
   built by _scripts/build-world-countries.py. Each view is an
   equirectangular map with its own centre, with longitude scaled by the
   cosine of the view's middle latitude, so each continent keeps roughly
   its shape. A polygon is moved by 360 degrees when that brings it closer
   to the view's centre, which keeps Russia's far east and the Pacific
   islands on either side of 180 degrees in one piece.

   "Song order" asks the places of the song Yakko's World in the song's
   order, on the world map, from yakko-order.js (window.YAKKO_ORDER). An
   entry there can cover several map shapes, such as Czechoslovakia, so a
   question is an entry: a name, the shapes it covers, and the names a typed
   answer may use. In random order each entry is one country.

   Another map can use this code by setting window.GEO_QUIZ before it loads,
   as the Massachusetts quiz does: its data, views, coordinate scale,
   settings key, and "sets" (towns, roads), each with its own words for one
   and many. An item with "line" in place of "shape" is drawn as a line,
   such as a road, with a wide invisible edge so it can be tapped. */

/* A table whose column headings sort it: a first press sorts a number
   column biggest first and a text column A to Z, a second press reverses.
   Blank cells go last either way. Used by the population tables below the
   maps. */
window.geoSortTable = function (table) {
  var ths = table.tHead.rows[0].cells, body = table.tBodies[0];
  function val(td, num) {
    var t = td.textContent.trim();
    if (!num) { return t.toLowerCase(); }
    return t === "" ? null : parseFloat(t.replace(/,/g, ""));
  }
  Array.prototype.forEach.call(ths, function (th, col) {
    var num = th.classList.contains("num");
    th.classList.add("geo-sortable");
    th.tabIndex = 0;
    th.setAttribute("aria-sort", "none");
    th.title = "Sort by " + th.textContent;
    function go() {
      var was = th.getAttribute("aria-sort");
      var first = num ? "descending" : "ascending";
      var now = was === first ? (first === "ascending" ? "descending" : "ascending") : first;
      var dir = now === "ascending" ? 1 : -1;
      var rows = Array.prototype.slice.call(body.rows);
      rows.sort(function (a, b) {
        var x = val(a.cells[col], num), y = val(b.cells[col], num);
        if (x === null || y === null) { return x === y ? 0 : x === null ? 1 : -1; }
        return x < y ? -dir : x > y ? dir : 0;
      });
      rows.forEach(function (r) { body.appendChild(r); });
      Array.prototype.forEach.call(ths, function (h) { h.setAttribute("aria-sort", "none"); });
      th.setAttribute("aria-sort", now);
    }
    th.addEventListener("click", go);
    th.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); }
    });
  });
};
(function () {
  "use strict";

  var CFG = window.GEO_QUIZ || null;
  var DATA = CFG ? CFG.data : (window.WORLD_COUNTRIES || []);
  var SONG = CFG ? [] : (window.YAKKO_ORDER || []);
  var SCALE = (CFG && CFG.scale) || 100;
  var SETS = (CFG && CFG.sets) || null;
  var app = document.getElementById("geo-app");
  var opts = document.getElementById("geo-options");
  if (!app || !DATA.length) { return; }
  if (!CFG) { app.classList.add("is-world"); }

  // LEARN_NAMES: Learn it writes every place's name on the map.
  // LEARN_PLAIN: a place goes back to its own colour once Next is pressed.
  var LEARN_NAMES = CFG ? !!CFG.learnNames : true;
  var LEARN_PLAIN = CFG ? !!CFG.learnPlain : true;

  var SETTINGS_KEY = CFG ? CFG.key : "geo-countries-settings";
  var MAX_TRIES = 3;
  var SVGNS = "http://www.w3.org/2000/svg";

  // lon/lat box per view: [west, east, south, north], and the centre
  // longitude used to place polygons that cross 180 degrees.
  var VIEWS = CFG ? CFG.views : {
    "World": { box: [-170, 190, -57, 80], lon0: 10, lat0: 25 },
    "Africa": { box: [-26, 60, -36, 38], lon0: 17, lat0: 5 },
    "Asia": { box: [25, 150, -12, 56], lon0: 90, lat0: 30 },
    "Europe": { box: [-25, 46, 34, 71], lon0: 15, lat0: 52 },
    "North America": { box: [-170, -52, 6, 72], lon0: -100, lat0: 40 },
    "South America": { box: [-93, -30, -56, 14], lon0: -60, lat0: -20 },
    "Oceania": { box: [110, 205, -48, 20], lon0: 160, lat0: -15 }
  };
  var VIEW_NAMES = CFG ? CFG.viewNames : ["World", "Africa", "Asia", "Europe", "North America", "South America", "Oceania"];

  // ---- settings -------------------------------------------------------

  function load() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch (e) { return {}; }
  }
  var settings = load();
  // Version 2 made a round every country in the section by default. Before
  // it, 10 was the default and was saved with every other change, so a
  // stored 10 says nothing about a choice; reset it once.
  if (!(settings.v >= 2)) { settings.size = 0; settings.v = 2; }
  // Version 3 made Learn it with sound off the default. Mode and sound were
  // saved with every other change too, so they are reset once.
  if (!(settings.v >= 3)) { settings.mode = "learn"; settings.speak = false; settings.v = 3; }
  // A link can start a particular game, such as
  // countries.html?mode=learn&order=song; what it names is saved like a
  // choice made in Settings, and checked below like one.
  (function () {
    var q = {};
    String(window.location.search).replace(/^\?/, "").split("&").forEach(function (kv) {
      var i = kv.indexOf("=");
      if (i > 0) { q[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, " ")); }
    });
    ["mode", "order", "view", "set", "answer"].forEach(function (k) { if (q[k]) { settings[k] = q[k]; } });
    if (q.level) { settings.level = Number(q.level) - 1; }
    if (q.groups) { settings.groups = q.groups.split(","); }
    if (q.speak) { settings.speak = q.speak === "on"; }
    if (q.names) { settings.names = q.names === "on"; }
  })();
  if (!VIEWS[settings.view]) { settings.view = CFG ? VIEW_NAMES[0] : "Europe"; }
  if (SETS && !SETS.some(function (x) { return x.key === settings.set; })) { settings.set = SETS[0].key; }
  if (["learn", "find", "name"].indexOf(settings.mode) < 0) { settings.mode = "learn"; }
  if (typeof settings.speak !== "boolean") { settings.speak = false; }
  // keep: a place stays coloured once it is done; false is the harder game.
  if (typeof settings.keep !== "boolean") { settings.keep = true; }
  // names: Learn it writes the places' names on the map, where the map has
  // them; false names only the place shown, above the map.
  if (typeof settings.names !== "boolean") { settings.names = true; }
  // follow: in Learn it the map moves and zooms to each place. It starts
  // off on the Massachusetts and Newton maps, which fit on one screen, and
  // on for the world, whose small countries are lost without it.
  if (typeof settings.follow !== "boolean") { settings.follow = !CFG; }
  // nature: rivers, lakes and parks drawn for reference (Massachusetts).
  if (typeof settings.nature !== "boolean") { settings.nature = true; }
  if (["choose", "type"].indexOf(settings.answer) < 0) { settings.answer = "choose"; }
  if ([10, 20, 0].indexOf(settings.size) < 0) { settings.size = 0; }
  // Order "pop" goes through the places with a population, biggest first,
  // ten at a time; settings.level counts the tens from 0.
  var HAS_POP = DATA.some(function (c) { return c.pop > 0; });
  if (["random", "song", "pop"].indexOf(settings.order) < 0 ||
      (settings.order === "song" && !SONG.length) || (settings.order === "pop" && !HAS_POP)) { settings.order = "random"; }
  if (!(settings.level >= 0)) { settings.level = 0; }
  settings.level = Math.floor(settings.level);
  if (settings.order === "song") { settings.view = "World"; }
  // Parts of a map (Metro Boston's subregions): a round takes the towns of
  // the parts chosen, any mix of them. The first part, the centre, is the
  // start.
  var GROUPS = CFG && CFG.groups || null;
  if (GROUPS) {
    var groupKeys = GROUPS.map(function (g) { return g.key; });
    settings.groups = (Array.isArray(settings.groups) ? settings.groups : [])
      .filter(function (k, i, a) { return groupKeys.indexOf(k) >= 0 && a.indexOf(k) === i; });
    if (!settings.groups.length) { settings.groups = [groupKeys[0]]; }
  }
  function groupsOn(view) {
    return !!GROUPS && view === CFG.groupView && (!SETS || settings.set === SETS[0].key);
  }
  function groupOf(c) {
    for (var i = 0; GROUPS && i < GROUPS.length; i++) { if (GROUPS[i].key === c.grp) { return GROUPS[i]; } }
    return null;
  }
  function save() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }
  save();
  function isSong() { return settings.order === "song"; }
  var LEVEL = 10;
  // The song goes round the whole world, so it plays on the world map.
  function viewName() { return isSong() ? "World" : settings.view; }
  // Words for what is asked: "country", or the current set's own.
  function noun() {
    if (SETS) { for (var i = 0; i < SETS.length; i++) { if (SETS[i].key === settings.set) { return SETS[i]; } } }
    return { one: "country", many: "countries" };
  }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function inSet(c) { return !SETS || c.set === settings.set; }
  function sayOf(e) { return e.say || e.name; }
  // Whether the places asked are in tints, and so shown by a darker shade
  // rather than in orange.
  function tinted() { return DATA.some(function (c) { return c.quiz && inSet(c) && c.tint !== undefined; }); }
  // Whether Learn it has names to write on this map: not for roads.
  function writesNames() {
    return DATA.some(function (c) { return c.quiz && inSet(c) && !c.line && (LEARN_NAMES || c.cx !== undefined); });
  }

  // ---- data -----------------------------------------------------------

  var byId = {};
  // Rivers and parks, on a map that has them, can be turned off.
  var HAS_NATURE = DATA.some(function (c) { return c.deco === "river"; });
  function natureOff(c) { return HAS_NATURE && !settings.nature && (c.deco === "river" || c.deco === "park" || c.deco === "water"); }
  DATA.forEach(function (c) {
    byId[c.id] = c;
    c.polys = (c.shape || c.line).split("|").map(function (poly) {
      return poly.split(";").map(function (ring) {
        var n = ring.split(",").map(Number), pts = [], x = 0, y = 0;
        for (var i = 0; i < n.length; i += 2) {
          x += n[i]; y += n[i + 1];
          pts.push([x / SCALE, y / SCALE]);
        }
        return pts;
      });
    });
    c.polyLon = c.polys.map(function (rings) {
      var s = 0;
      rings[0].forEach(function (p) { s += p[0]; });
      return s / rings[0].length;
    });
    c.keys = [c.name].concat(c.alt || []).map(norm);
  });

  function norm(s) {
    return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/&/g, " and ").replace(/\bst\b\.?/g, "saint")
      .replace(/[^a-z0-9]+/g, " ").replace(/\bthe\b/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  // whole: the full map, whatever parts are chosen.
  function inView(c, view, whole) {
    return c.quiz && inSet(c) && (view === "World" || c.cont.indexOf(view) >= 0) &&
      (whole || !c.grp || !groupsOn(view) || settings.groups.indexOf(c.grp) >= 0);
  }
  // A place on the map but in a part not chosen: "in the North Shore".
  function offPart(c) {
    var g = groupOf(c);
    return g && groupsOn(viewName()) && inView(c, viewName(), true) && !inView(c, viewName()) ? g : null;
  }

  // The song's entries. Each typed-answer key list holds the song's name,
  // any other names given, and the names of a single map shape.
  var inSong = {}, songOf = {};
  var songEntries = SONG.filter(function (s) {
    return s.ids.every(function (id) { return byId[id]; });
  }).map(function (s, i) {
    var e = {
      key: "song" + i, name: s.name, ids: s.ids.slice(),
      reveal: s.name + (s.note ? " (" + s.note + ")" : ""),
      keys: [s.name].concat(s.alt || []).map(norm),
      word: s.word
    };
    if (e.ids.length === 1) { e.keys = e.keys.concat(byId[e.ids[0]].keys); }
    var x = 0, y = 0;
    e.ids.forEach(function (id) {
      inSong[id] = true;
      songOf[id] = e;
      x += byId[id].lx; y += byId[id].ly;
    });
    e.lx = e.ids.length ? x / e.ids.length : 0; e.ly = e.ids.length ? y / e.ids.length : 0;
    return e;
  });
  // Words in the song with no shape to colour, such as Tibet, are shown in
  // Learn it only, between the places either side of them; the other games
  // ask the places on the map.
  var songMapped = songEntries.filter(function (e) { return e.ids.length; });
  var countryEntries = {};
  DATA.forEach(function (c) {
    countryEntries[c.id] = { key: c.id, name: c.name, ids: [c.id], reveal: c.name, keys: c.keys, lx: c.lx, ly: c.ly,
      say: c.say, info: c.info };
  });
  var entryByKey = {};
  songEntries.forEach(function (e) { entryByKey[e.key] = e; });
  DATA.forEach(function (c) { entryByKey[c.id] = countryEntries[c.id]; });

  // A shape is part of the game: a quiz country in the view, or, in song
  // order, anything the song names.
  function inGame(c) {
    if (isPop()) { return !!levelIds[c.id]; }
    return inView(c, viewName()) || (isSong() && !!inSong[c.id]); }

  // By population: the current set's places in the view, biggest first,
  // when the set has populations (towns do, roads do not).
  function isPop() { return settings.order === "pop" && byPop().length > 0; }
  function byPop() {
    return DATA.filter(function (c) { return inView(c, settings.view) && c.pop > 0; })
      .sort(function (a, b) { return b.pop - a.pop; });
  }
  function levelCount() { return Math.ceil(byPop().length / LEVEL); }
  function levelPlaces(n) { return byPop().slice(n * LEVEL, n * LEVEL + LEVEL); }
  var levelIds = {};
  function setLevelIds() {
    levelIds = {};
    if (settings.level >= levelCount()) { settings.level = 0; }
    if (isPop()) { levelPlaces(settings.level).forEach(function (c) { levelIds[c.id] = true; }); }
  }

  // ---- helpers --------------------------------------------------------

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function lev(a, b) {
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) { prev[j] = j; }
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }

  // ---- reading aloud --------------------------------------------------

  // The same approach as the reading games: an en-US voice, preferring a
  // natural one; nothing is spoken before the first tap or key, which
  // browsers require; one retry if no speech starts.
  var synth = window.speechSynthesis || null, voice = null, userActed = false, sayToken = 0;
  var GOOD_VOICES = /^(Samantha|Ava|Allison|Susan|Nicky|Alex|Google US English|Microsoft (Aria|Jenny|Zira|Guy|Ana))/i;
  function pickVoice() {
    if (!synth) { return; }
    var vs = synth.getVoices(), en = [], i;
    for (i = 0; i < vs.length; i++) { if (/^en[-_]US/i.test(vs[i].lang)) { en.push(vs[i]); } }
    voice = null;
    for (i = 0; i < en.length; i++) { if (GOOD_VOICES.test(en[i].name)) { voice = en[i]; return; } }
    for (i = 0; i < en.length; i++) { if (en[i]["default"]) { voice = en[i]; return; } }
  }
  if (synth) {
    pickVoice();
    if (synth.addEventListener) { synth.addEventListener("voiceschanged", pickVoice); } else { synth.onvoiceschanged = pickVoice; }
  }
  ["pointerdown", "touchstart", "keydown"].forEach(function (t) {
    document.addEventListener(t, function () { userActed = true; }, true);
  });
  // A line under the map for when the speaker button gives no sound. It is
  // shown only after a press of the button, never for speech the game
  // starts on its own.
  var SOUND_HELP = "No sound came out. On an iPhone or iPad, check that the phone is not on silent " +
    "(the switch on the side) and that the volume is up, then press 🔊 again.";
  var soundNote = document.createElement("p");
  soundNote.className = "geo-sound-note";
  soundNote.setAttribute("role", "status");
  soundNote.hidden = true;
  app.querySelector(".geo-feedback").insertAdjacentElement("afterend", soundNote);
  // Notes on a place (what a Massachusetts town is known for), from a
  // page's GEO_NOTES, shown under the map in Learn it with a link to the
  // place's Wikipedia article.
  var NOTES = window.GEO_NOTES || null;
  var moreEl = document.createElement("div");
  moreEl.className = "geo-more";
  moreEl.setAttribute("aria-live", "polite");
  app.querySelector(".geo-mapwrap").insertAdjacentElement("afterend", moreEl);
  // A note has two parts, either of which may be missing: what the place is
  // known for (text) and where its name comes from (names).
  function showMore(c) {
    var t = NOTES && c && NOTES.text && NOTES.text[c.name];
    var nm = NOTES && c && NOTES.names && NOTES.names[c.name];
    if (!t && !nm) { moreEl.innerHTML = ""; return; }
    moreEl.innerHTML = (t ? "<p><strong>" + esc(c.name) + ".</strong> " + esc(t) + "</p>" : "") +
      (nm ? '<p class="geo-name-origin"><strong>' + (t ? "The name." : "The name " + esc(c.name) + ".") + "</strong> " + esc(nm) + "</p>" : "") +
      '<p><a href="https://en.wikipedia.org/wiki/' + encodeURIComponent(((NOTES.pages && NOTES.pages[c.name]) || c.name + (NOTES.wiki || "")).replace(/ /g, "_")) +
      '" target="_blank" rel="noopener">More on Wikipedia</a></p>';
  }
  // force: spoken because the player pressed the speaker button.
  function say(text, force) {
    if (!synth || typeof window.SpeechSynthesisUtterance === "undefined") {
      if (force) { soundNote.textContent = "This browser cannot read words aloud. Try Safari or Chrome."; soundNote.hidden = false; }
      return;
    }
    if (force) { soundNote.hidden = true; }
    if (!force && (!settings.speak || !userActed)) { return; }
    var token = ++sayToken, started = false, tries = 0;
    function once() {
      if (token !== sayToken) { return; }
      tries += 1;
      var u = new window.SpeechSynthesisUtterance(text);
      u.rate = 0.85;
      u.lang = "en-US";
      if (voice) { u.voice = voice; }
      u.onstart = function () { started = true; soundNote.hidden = true; };
      u.onerror = function (ev) {
        var why = ev && ev.error;
        if (force && token === sayToken && why !== "interrupted" && why !== "canceled") {
          soundNote.textContent = SOUND_HELP; soundNote.hidden = false;
        }
      };
      try { synth.resume(); } catch (e) { /* not paused */ }
      synth.speak(u);
    }
    if (synth.speaking || synth.pending) { synth.cancel(); }
    once();
    setTimeout(function () {
      if (token === sayToken && !started && !synth.speaking && tries < 2) { synth.cancel(); once(); }
    }, 600);
    if (force) {
      setTimeout(function () {
        if (token === sayToken && !started && !synth.speaking) { soundNote.textContent = SOUND_HELP; soundNote.hidden = false; }
      }, 3000);
    }
  }
  var spoken = "";
  function speakerButton(text) {
    spoken = text;
    return synth ? ' <button type="button" class="geo-say" aria-label="Say it again">🔊</button>' : "";
  }
  app.addEventListener("click", function (ev) {
    if (ev.target.closest && ev.target.closest(".geo-say")) { say(spoken, true); }
  });

  // ---- the map --------------------------------------------------------

  var svg = app.querySelector(".geo-map");
  var promptEl = app.querySelector(".geo-prompt");
  var scoreEl = app.querySelector(".geo-score");
  var answerEl = app.querySelector(".geo-answer");
  var feedbackEl = app.querySelector(".geo-feedback");
  var nextBtn = app.querySelector(".geo-next");
  // Back, for Learn it, sits before Next; made here so each page's markup
  // needs nothing new.
  var backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "geo-back";
  backBtn.textContent = "Back";
  backBtn.hidden = true;
  nextBtn.parentNode.insertBefore(backBtn, nextBtn);
  var newBtn = app.querySelector(".geo-new");
  var doneEl = app.querySelector(".geo-done");

  var groups = {};
  var base = null, vb = null, view = null;

  function shiftFor(lon, lon0) { return Math.round((lon0 - lon) / 360) * 360; }

  function drawMap() {
    view = VIEWS[viewName()];
    var k = Math.cos(view.lat0 * Math.PI / 180);
    var b = view.box;
    // With only some parts chosen, the map opens on those parts.
    if (groupsOn(viewName()) && settings.groups.length < GROUPS.length) {
      b = null;
      GROUPS.forEach(function (g) {
        if (settings.groups.indexOf(g.key) < 0) { return; }
        b = b ? [Math.min(b[0], g.box[0]), Math.max(b[1], g.box[1]), Math.min(b[2], g.box[2]), Math.max(b[3], g.box[3])] : g.box.slice();
      });
    }
    base = { x: b[0] * k, y: -b[3], w: (b[1] - b[0]) * k, h: b[3] - b[2] };
    vb = { x: base.x, y: base.y, w: base.w, h: base.h };
    svg.style.aspectRatio = String(Math.min(2, Math.max(0.85, base.w / base.h)));
    var margin = 15;
    var dotLimit = base.w * (viewName() === "World" ? 0.007 : 0.012);
    // Decimal places for path coordinates, in degrees: enough for a tenth
    // of a thousandth of the view's width, so a city map is as smooth as
    // the world's.
    var DP = Math.max(2, Math.min(6, Math.ceil(-Math.log10(base.w / 10000))));

    while (svg.firstChild) { svg.removeChild(svg.firstChild); }
    if (SETS) { svg.setAttribute("data-set", settings.set); }
    groups = {};
    var sea = document.createElementNS(SVGNS, "rect");
    // An inland map (Newton) has land, not sea, past the towns drawn.
    sea.setAttribute("class", "geo-sea" + (CFG && CFG.inland ? " is-land" : ""));
    // The sea reaches past the furthest the map can be zoomed out.
    sea.setAttribute("x", base.x - base.w * (MAX_OUT + 1)); sea.setAttribute("y", base.y - base.h * (MAX_OUT + 1));
    sea.setAttribute("width", base.w * (2 * MAX_OUT + 3)); sea.setAttribute("height", base.h * (2 * MAX_OUT + 3));
    svg.appendChild(sea);

    var dots = [], lines = [], areas = {}, dotted = {};
    overlay = null;
    DATA.forEach(function (c) {
      if (c.line) { lines.push(c); return; }
      if (natureOff(c)) { return; }
      var d = "", area = 0;
      c.polys.forEach(function (rings, pi) {
        var sh = shiftFor(c.polyLon[pi], view.lon0);
        var lonC = c.polyLon[pi] + sh;
        if (lonC < b[0] - margin * 4 || lonC > b[1] + margin * 4) { return; }
        rings.forEach(function (ring, ri) {
          var a = 0, x0 = (ring[0][0] + sh) * k, y0 = -ring[0][1], px = x0, py = y0;
          ring.forEach(function (p, i) {
            var x = (p[0] + sh) * k, y = -p[1];
            a += px * y - x * py;
            px = x; py = y;
            d += (i ? "L" : "M") + x.toFixed(DP) + " " + y.toFixed(DP);
          });
          a += px * y0 - x0 * py;
          d += "Z";
          if (ri === 0) { area += Math.abs(a) / 2; }
        });
      });
      if (!d) { return; }
      areas[c.id] = area;
      var g = document.createElementNS(SVGNS, "g");
      g.setAttribute("data-id", c.id);
      // Every land on the world map has its light colour, in the round or not.
      var cls = "geo-c" + (inGame(c) || (!CFG && c.tint !== undefined) ? " is-set" : "") + (c.deco ? " geo-deco is-" + c.deco : "") + (c.state ? " geo-state" : "") +
        (c.town && CFG && CFG.faintTowns ? " is-faint" : "") + (c.tint !== undefined ? " tint-" + c.tint : "");
      g.setAttribute("class", cls);
      // Parks and water lie over the places; a highlighted place goes under
      // them, not over.
      if (c.deco && !overlay) { overlay = g; }
      var path = document.createElementNS(SVGNS, "path");
      path.setAttribute("d", d);
      g.appendChild(path);
      // A circle marks a country whose land is too small to tap, judged by
      // area so that a scattered island nation such as Kiribati gets one.
      if (inGame(c) && Math.sqrt(area) < dotLimit) {
        var sh = shiftFor(c.lx, view.lon0);
        dotted[c.id] = Math.sqrt(area);
        dots.push({ g: g, x: (c.lx + sh) * k, y: -c.ly, size: Math.sqrt(area) });
      }
      svg.appendChild(g);
      groups[c.id] = g;
    });
    // Small countries get a circle as well, drawn last so it sits on top.
    dotEls = [];
    dots.forEach(function (dt) {
      var circ = document.createElementNS(SVGNS, "circle");
      circ.setAttribute("cx", dt.x.toFixed(4));
      circ.setAttribute("cy", dt.y.toFixed(4));
      circ.setAttribute("class", "geo-dot");
      dotEls.push({ el: circ, size: dt.size });
      dt.g.appendChild(circ);
      svg.appendChild(dt.g);
    });
    // Lines go on top. A line outside the current set is drawn faintly for
    // reference, and only the major ones (interstates), so the map stays clear.
    lines.forEach(function (c) {
      var set = inGame(c);
      if (!set && !c.major && !c.ref && !c.deco) { return; }
      if (natureOff(c)) { return; }
      var d = "";
      c.polys.forEach(function (rings) {
        rings.forEach(function (ring) {
          ring.forEach(function (p, i) {
            d += (i ? "L" : "M") + (p[0] * k).toFixed(4) + " " + (-p[1]).toFixed(4);
          });
        });
      });
      var g = document.createElementNS(SVGNS, "g");
      g.setAttribute("data-id", c.id);
      // A river, or the lines between Boston's neighbourhoods, is
      // drawn for reference only.
      g.setAttribute("class", c.deco ? "geo-c geo-deco geo-dline is-" + c.deco :
        "geo-c geo-road" + (c.major ? " is-major" : "") + (c.ref ? " is-ref" : "") + (set ? " is-set" : ""));
      var path = document.createElementNS(SVGNS, "path");
      path.setAttribute("d", d);
      path.setAttribute("class", "geo-line");
      g.appendChild(path);
      if (set && !c.deco) {
        var hit = document.createElementNS(SVGNS, "path");
        hit.setAttribute("d", d);
        hit.setAttribute("class", "geo-hit");
        g.appendChild(hit);
      }
      svg.appendChild(g);
      groups[c.id] = g;
      if (c.ref && !overlay) { overlay = g; }
    });
    // A place with a centre of its own, such as a village of Newton, gets
    // a dot there, on top of everything and not tappable.
    centerEls = [];
    centerLayer = null;
    DATA.forEach(function (c) {
      if (c.cx === undefined || !inGame(c)) { return; }
      var circ = document.createElementNS(SVGNS, "circle");
      circ.setAttribute("cx", (c.cx * k).toFixed(5));
      circ.setAttribute("cy", (-c.cy).toFixed(5));
      circ.setAttribute("class", "geo-center");
      if (!centerLayer) {
        centerLayer = document.createElementNS(SVGNS, "g");
        svg.appendChild(centerLayer);
      }
      centerLayer.appendChild(circ);
      centerEls.push(circ);
    });
    // Labels, on top: a reference street's name always, and in Learn it
    // the name of each place with a centre, under its dot.
    labelEls = [];
    var learnLabels = settings.mode === "learn" && (settings.names || !writesNames());
    DATA.forEach(function (c) {
      // The world, and a map that asks for it (Massachusetts), names every
      // place in the view in Learn it, at its label point, the round's own
      // first and then the biggest: by population, or by area if it has none.
      var named = LEARN_NAMES && learnLabels && !c.line &&
        inSet(c) && !!groups[c.id] &&
        (inView(c, viewName()) || inGame(c) || (!CFG && viewName() === "World"));
      // A river's or park's name that holds a town's (Westfield River) is
      // shown only with the towns' own names, where it gives nothing away.
      if (natureOff(c) || (c.hint && !learnLabels)) { return; }
      var text = (c.ref || c.deco || c.town || c.state) && c.label ? c.label :
        (c.cx !== undefined && learnLabels && inGame(c)) || named ? c.name : "";
      if (!text) { return; }
      var t = document.createElementNS(SVGNS, "text");
      t.setAttribute("class", "geo-label" + (c.ref ? " is-street" : c.deco ? " is-" + c.deco : c.town || c.state ? " is-town" : " is-place") +
        (c.town && CFG && CFG.faintTowns ? " is-faint" : ""));
      t.textContent = text;
      if (!centerLayer) {
        centerLayer = document.createElementNS(SVGNS, "g");
        svg.appendChild(centerLayer);
      }
      centerLayer.appendChild(t);
      var at = c.cx !== undefined ? [c.cx, c.cy] : [c.lx, c.ly];
      labelEls.push({ el: t, id: c.id, x: (at[0] + shiftFor(at[0], view.lon0)) * k, y: -at[1], below: c.cx !== undefined,
        // Land outside the round is named once it is big enough to see.
        land: named && !CFG && !inGame(c) ? Math.sqrt(areas[c.id]) : 0,
        dot: named && dotted[c.id] || 0, mid: named, rot: c.rot || 0, nb: c.deco === "nbhd",
        mx: c.mx !== undefined ? c.mx * k : null, my: c.my !== undefined ? -c.my : null,
        rank: c.cx !== undefined ? 0 : named ? (inGame(c) ? 0 : 0.2) - (c.pop ? c.pop * 1e-9 : (areas[c.id] || 0) * 1e-6) : c.state ? 0.6 : c.ring === 2 ? 0.55 :
          c.town ? 0.5 : c.ref && c.major ? 1 : c.ref && !c.edge ? 2 : c.deco === "nbhd" ? 2.5 : c.deco === "river" ? 3.2 : c.deco ? 3 : 4 });
    });
    // When labels would overlap, the first kept wins: places, highways,
    // main streets, parks and water, then the streets along village lines.
    labelEls.sort(function (a, b) { return a.rank - b.rank; });
    pin = null;
    if (pinId && !groups[pinId]) { pinId = null; searchStatus(""); }
    if (pinId) { drawPin(); }
    fillSearchList();
    applyViewBox();
  }

  // Tap circles keep the same size on screen, DOT_PX in radius, so they
  // shrink against the map as it zooms in; once the land itself is
  // DOT_HIDE_PX across, it can be tapped on its own and the circle goes.
  var NB_PX = 45, DOT_PX = 5, DOT_HIDE_PX = 22, dotEls = [], CENTER_PX = 4, centerEls = [], centerLayer = null, labelEls = [], overlay = null;
  function applyViewBox() {
    svg.setAttribute("viewBox", [vb.x, vb.y, vb.w, vb.h].map(function (v) { return v.toFixed(5); }).join(" "));
    var r = svg.getBoundingClientRect();
    var ppu = Math.min(r.width / vb.w, r.height / vb.h);
    if (!(ppu > 0)) { return; }
    dotEls.forEach(function (d) {
      d.el.setAttribute("r", (DOT_PX / ppu).toFixed(5));
      d.el.style.display = d.size * ppu > DOT_HIDE_PX ? "none" : "";
    });
    if (pin) { pin.setAttribute("transform", "translate(" + pinAt[0].toFixed(6) + " " + pinAt[1].toFixed(6) + ") scale(" + (1 / ppu).toFixed(8) + ")"); }
    // Far out (past 5 times the whole map) the village dots would pile up.
    var farOut = vb.w / base.w > 5;
    centerEls.forEach(function (el) {
      el.setAttribute("r", (CENTER_PX / ppu).toFixed(5));
      el.style.display = farOut ? "none" : "";
    });
    // Labels keep their size on screen: 12px for a street, 13px for a place
    // set 15px under its dot.
    // How far out the map is zoomed, as a multiple of its whole view. A
    // neighbouring town's name slides from beside Newton to the middle of
    // the town between 1 and 3 times out. Far out, the small labels go:
    // streets, parks and water past 2.5 times, places past 5, towns past 12;
    // the states' names show from 3 times out, and the second ring of
    // towns round Newton between 1.8 and 12 times out.
    var out = vb.w / base.w, slide = Math.max(0, Math.min(1, (out - 1) / 2));
    // Boston's neighbourhoods show once a kilometre or so (a hundredth of a
    // unit) is NB_PX across on screen, so Boston itself is big enough to
    // hold their names.
    var nbOn = ppu * 0.01 >= NB_PX;
    Object.keys(groups).forEach(function (id) {
      if (byId[id].deco === "nbhdline") { groups[id].style.display = nbOn ? "" : "none"; }
    });
    function shownAt(l) {
      if (l.nb) { return nbOn; }
      if (l.land && l.land * ppu < 12) { return false; }
      return l.rank === 0.6 ? out >= 3 : l.rank === 0.55 ? out >= 1.8 && out <= 12 : l.rank === 0.5 ? out <= 12 : l.rank >= 1 ? out <= 2.5 : !(CFG && CFG.maxOut) || out <= 5;
    }
    labelEls.forEach(function (l) {
      var px = l.below ? 13 : l.rank === 0.5 && CFG && CFG.townPx ? CFG.townPx : l.rank === 0.5 || l.rank === 0.6 ? 15 : l.rank === 0.55 ? 13 : 12;
      var lx = l.mx === null ? l.x : l.x + (l.mx - l.x) * slide, ly = l.my === null ? l.y : l.y + (l.my - l.y) * slide;
      l.el.setAttribute("font-size", (px / ppu).toFixed(6));
      l.el.setAttribute("stroke-width", (3 / ppu).toFixed(6));
      l.el.setAttribute("x", lx.toFixed(6));
      // A street's name sits just above the line, turned to follow it.
      // One with a tap circle has its name under the circle.
      l.el.setAttribute("y", (ly + (l.below || (l.dot && l.dot * ppu <= DOT_HIDE_PX) ? 16 / ppu : l.mid || l.rank === 3 || l.rank === 0.5 || l.rank === 0.55 || l.rank === 0.6 ? 4.5 / ppu : -4 / ppu)).toFixed(6));
      if (l.rot) { l.el.setAttribute("transform", "rotate(" + (-l.rot) + " " + l.x.toFixed(6) + " " + l.y.toFixed(6) + ")"); }
    });
    // A label that would sit on one drawn before it is hidden; the order is
    // the data's, places first, so a village name wins over a street's.
    // The place being shown goes first, so its own name is never the one
    // left off. All the boxes are read in one pass, then the clashes hidden.
    var order = labelEls.filter(function (l) { return l.id && groups[l.id] && groups[l.id].classList.contains("is-target"); })
      .concat(labelEls.filter(function (l) { return !(l.id && groups[l.id] && groups[l.id].classList.contains("is-target")); }));
    order = order.filter(function (l) {
      var on = shownAt(l);
      l.el.style.display = on ? "" : "none";
      return on;
    });
    var rects = order.map(function (l) { return l.el.getBoundingClientRect(); });
    var kept = [];
    order.forEach(function (l, i) {
      var r = rects[i];
      var clash = kept.some(function (q) {
        return r.left < q.right - 1 && r.right > q.left + 1 && r.top < q.bottom - 1 && r.bottom > q.top + 1;
      });
      if (clash) { l.el.style.display = "none"; } else { kept.push(r); }
    });
  }
  window.addEventListener("resize", function () { if (vb) { applyViewBox(); } });

  // Move the view, over a moment, so the given shapes are on screen at a
  // size that is easy to see, with the land round them for context: about
  // a fifth of the view across. The view stays put when they are on
  // screen already at between a tenth and a half of it.
  var glide = 0, MAX_ZOOM = 16, MAX_OUT = CFG && CFG.maxOut || 3;
  function bringIntoView(ids, far) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    ids.forEach(function (id) {
      var g = groups[id];
      if (!g) { return; }
      var b = g.getBBox();
      x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y);
      x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height);
    });
    if (!(x1 > x0)) { return; }
    var aspect = vb.h / vb.w;
    var fit = Math.max(x1 - x0, (y1 - y0) / aspect);
    var mx = vb.w * 0.05, my = vb.h * 0.05;
    var inView = x0 >= vb.x + mx && x1 <= vb.x + vb.w - mx && y0 >= vb.y + my && y1 <= vb.y + vb.h - my;
    if (inView && fit >= vb.w / 10 && fit <= vb.w / 2) { return; }
    // Only off screen, at a size between a tenth and a half: move, no zoom.
    var w = fit >= vb.w / 10 && fit <= vb.w / 2 ? vb.w : Math.min(base.w * (far ? MAX_OUT : 1.2), Math.max(base.w / MAX_ZOOM, fit * (far ? 12 : 5)));
    var to = { w: w, h: w * aspect };
    to.x = (x0 + x1) / 2 - to.w / 2;
    to.y = (y0 + y1) / 2 - to.h / 2;
    var from = { x: vb.x, y: vb.y, w: vb.w, h: vb.h }, t0 = null, my_ = ++glide;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function frame(ts) {
      if (my_ !== glide) { return; }
      if (t0 === null) { t0 = ts; }
      var t = reduce ? 1 : Math.min(1, (ts - t0) / 450), e = t * (2 - t);
      ["x", "y", "w", "h"].forEach(function (k) { vb[k] = from[k] + (to[k] - from[k]) * e; });
      applyViewBox();
      if (t < 1) { setTimeout(function () { frame(Date.now()); }, 16); }
    }
    frame(Date.now());
  }

  function zoomAt(factor, cx, cy) {
    // Zooming out goes as far as MAX_OUT times the whole map.
    var w = Math.min(base.w * MAX_OUT, Math.max(base.w / MAX_ZOOM, vb.w / factor));
    var f = vb.w / w;
    var h = vb.h / f;
    vb.x = cx - (cx - vb.x) / f;
    vb.y = cy - (cy - vb.y) / f;
    vb.w = w; vb.h = h;
    clampPan();
    applyViewBox();
  }
  function clampPan() {
    var maxX = base.x + base.w - vb.w * 0.3, minX = base.x - vb.w * 0.7;
    var maxY = base.y + base.h - vb.h * 0.3, minY = base.y - vb.h * 0.7;
    vb.x = Math.min(maxX, Math.max(minX, vb.x));
    vb.y = Math.min(maxY, Math.max(minY, vb.y));
  }
  // Screen to map units through the SVG's own transform, which accounts for
  // the space left round a map whose shape differs from the box.
  function toMap(clientX, clientY) {
    var m = svg.getScreenCTM();
    var p = svg.createSVGPoint();
    p.x = clientX; p.y = clientY;
    var q = p.matrixTransform(m.inverse());
    return { x: q.x, y: q.y };
  }
  function pxPerUnit() {
    var m = svg.getScreenCTM();
    return m ? m.a : 1;
  }
  function resetZoom() {
    vb = { x: base.x, y: base.y, w: base.w, h: base.h };
    applyViewBox();
  }

  // Pointer handling: one pointer pans, two pinch, and a press that barely
  // moves is a tap on whatever country is under it.
  var pointers = {}, downAt = null, moved = false, pinch = null;
  svg.addEventListener("pointerdown", function (e) {
    svg.setPointerCapture(e.pointerId);
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (ids.length === 1) {
      downAt = { x: e.clientX, y: e.clientY, vbx: vb.x, vby: vb.y, target: e.target };
      moved = false;
    } else if (ids.length === 2) {
      var a = pointers[ids[0]], c = pointers[ids[1]];
      pinch = { d: Math.hypot(a.x - c.x, a.y - c.y) };
      moved = true;
    }
  });
  svg.addEventListener("pointermove", function (e) {
    if (!pointers[e.pointerId]) { return; }
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (ids.length === 2 && pinch) {
      var a = pointers[ids[0]], c = pointers[ids[1]];
      var d = Math.hypot(a.x - c.x, a.y - c.y);
      if (d > 0) {
        var mid = toMap((a.x + c.x) / 2, (a.y + c.y) / 2);
        zoomAt(d / pinch.d, mid.x, mid.y);
        pinch.d = d;
      }
    } else if (ids.length === 1 && downAt) {
      var dx = e.clientX - downAt.x, dy = e.clientY - downAt.y;
      if (!moved && Math.hypot(dx, dy) < 8) { return; }
      moved = true;
      var ppu = pxPerUnit();
      vb.x = downAt.vbx - dx / ppu;
      vb.y = downAt.vby - dy / ppu;
      clampPan();
      applyViewBox();
    }
  });
  function endPointer(e) {
    if (!pointers[e.pointerId]) { return; }
    delete pointers[e.pointerId];
    var left = Object.keys(pointers).length;
    if (left < 2) { pinch = null; }
    if (left === 0) {
      if (!moved && downAt && e.type === "pointerup") {
        // Everything under the finger, top first. Where two roads share a
        // road, or a tap circle covers a neighbour, the one being asked for
        // counts if it is anywhere in the stack.
        var stack = document.elementsFromPoint ? document.elementsFromPoint(e.clientX, e.clientY) :
          [document.elementFromPoint(e.clientX, e.clientY)];
        var first = null, wanted = null;
        stack.forEach(function (el) {
          var g = el && el.closest ? el.closest(".geo-c") : null;
          if (!g || !svg.contains(g)) { return; }
          first = first || g;
          if (cur && cur.e.ids.indexOf(g.getAttribute("data-id")) >= 0) { wanted = wanted || g; }
        });
        var g = wanted || first;
        if (g) { tapCountry(g.getAttribute("data-id")); }
      }
      downAt = null;
    } else if (left === 1) {
      var id = Object.keys(pointers)[0];
      downAt = { x: pointers[id].x, y: pointers[id].y, vbx: vb.x, vby: vb.y };
    }
  }
  svg.addEventListener("pointerup", endPointer);
  svg.addEventListener("pointercancel", endPointer);
  svg.addEventListener("wheel", function (e) {
    e.preventDefault();
    var p = toMap(e.clientX, e.clientY);
    zoomAt(e.deltaY < 0 ? 1.25 : 0.8, p.x, p.y);
  }, { passive: false });

  app.querySelector(".geo-zin").addEventListener("click", function () {
    zoomAt(1.5, vb.x + vb.w / 2, vb.y + vb.h / 2);
  });
  app.querySelector(".geo-zout").addEventListener("click", function () {
    zoomAt(1 / 1.5, vb.x + vb.w / 2, vb.y + vb.h / 2);
  });
  app.querySelector(".geo-zreset").addEventListener("click", resetZoom);

  // ---- the round ------------------------------------------------------

  var queue = [], cur = null, total = 0, asked = 0, done = 0, firstTry = 0, missed = [], locked = false;

  function setState(id, state) {
    var g = groups[id];
    if (!g) { return; }
    ["is-target", "is-good", "is-late", "is-shown", "is-wrong"].forEach(function (s) { g.classList.remove(s); });
    if (state) { g.classList.add(state); }
  }

  // keys: entry keys to practise again, or nothing for a new round. The
  // song keeps its order and its full length; a random round is shuffled.
  function start(keys) {
    setLevelIds();
    drawMap();
    learned = [];
    var entries;
    if (keys) {
      entries = keys.map(function (k) { return entryByKey[k]; }).filter(Boolean);
      if (!isSong()) { shuffle(entries); }
    } else if (isSong()) {
      entries = (settings.mode === "learn" ? songEntries : songMapped).slice();
    } else if (isPop()) {
      // Learn it goes biggest first; the games ask the ten in any order.
      entries = levelPlaces(settings.level).map(function (c) { return countryEntries[c.id]; });
      if (settings.mode !== "learn") { shuffle(entries); }
    } else {
      entries = shuffle(DATA.filter(function (c) { return inView(c, settings.view); })
        .map(function (c) { return countryEntries[c.id]; }));
      if (settings.size) { entries = entries.slice(0, settings.size); }
    }
    queue = entries;
    total = entries.length;
    asked = entries.filter(function (e) { return e.ids.length; }).length;
    done = 0; firstTry = 0; missed = [];
    doneEl.hidden = true;
    doneEl.innerHTML = "";
    nextQuestion();
  }

  function showScore() {
    if (settings.mode === "learn") {
      scoreEl.textContent = (isSong() ? "Place " : cap(noun().one) + " ") + Math.max(1, Math.min(done, total)) + " of " + total;
      return;
    }
    scoreEl.textContent = (cur ? (isSong() ? "Place " : cap(noun().one) + " ") + Math.min(done + 1, total) : "Done: " + total) +
      " of " + total + " · " + firstTry + " right first time";
  }

  // Learn it keeps the places already shown, so Back can return to them.
  var learned = [];
  // still: leave the map where it is, for a place the player tapped.
  function nextQuestion(still) {
    clearTapped();
    if (cur && !settings.keep) {
      cur.e.ids.forEach(function (id) { setState(id, null); });
    } else if (cur && settings.mode === "learn" && LEARN_PLAIN) {
      cur.e.ids.forEach(function (id) { setState(id, null); });
    } else if (cur && settings.mode === "learn") {
      cur.e.ids.forEach(function (id) { setState(id, "is-good"); });
    }
    if (cur && settings.mode === "learn") { learned.push(cur.e); }
    nextBtn.hidden = true;
    backBtn.hidden = !(settings.mode === "learn" && learned.length);
    feedbackEl.textContent = "";
    feedbackEl.className = "geo-feedback";
    answerEl.innerHTML = "";
    if (!queue.length) { cur = null; finish(); return; }
    cur = { e: queue.shift(), tries: 0 };
    locked = false;
    var e = cur.e;
    showMore(null);
    // On a map in tints, the name at the top takes the dark shade
    // of its place's tint, the colour the place turns on the map.
    var first = e.ids.length ? byId[e.ids[0]] : null;
    // Not in Find it, where the colour would say which tint to look for.
    promptEl.className = "geo-prompt" + (first && first.tint !== undefined && settings.mode !== "find" ? " tint-" + first.tint : "");
    if (settings.mode === "learn") {
      // Learn it: the place is coloured and named, and Next moves on.
      e.ids.forEach(function (id) { setState(id, "is-target"); bringToFront(id); });
      if (settings.follow && still !== true) { bringIntoView(e.ids); }
      if (labelEls.length) { applyViewBox(); }
      // Where the page has a note on this place (Newton's village names),
      // the name links down to it.
      var note = document.getElementById("v-" + e.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
      var nameHtml = "<strong>" + esc(e.name) + "</strong>";
      if (note) { nameHtml = '<a class="geo-note-link" href="#' + note.id + '" title="Where the name comes from">' + nameHtml + "</a>"; }
      promptEl.innerHTML = (e.ids.length ? "This is " : "") + nameHtml + speakerButton(sayOf(e));
      // A place with a note shows the note instead of its info line
      // (county and population); the rest keep the line.
      var noted = e.ids.length === 1 && NOTES && NOTES.text[first.name];
      if (e.ids.length === 1) { showMore(first); }
      if (e.word) {
        feedbackEl.textContent = e.word;
      } else if (noted) {
        feedbackEl.textContent = "";
      } else if (e.info) {
        feedbackEl.textContent = e.info;
      } else if (e.reveal !== e.name) {
        feedbackEl.textContent = e.reveal + ".";
      }
      locked = true;
      done += 1;
      nextBtn.hidden = false;
      nextBtn.focus({ preventScroll: true });
      say(sayOf(e));
    } else if (settings.mode === "find") {
      promptEl.innerHTML = "Find <strong>" + esc(e.name) + "</strong>" + speakerButton(sayOf(e));
      say(sayOf(e));
    } else {
      promptEl.textContent = "Which " + (isSong() ? "place from the song" : noun().one) +
        (first && first.tint !== undefined ? " is the dark one?" : " is in orange?");
      e.ids.forEach(function (id) { setState(id, "is-target"); bringToFront(id); });
      buildAnswer(e);
    }
    showScore();
  }

  function bringToFront(id) {
    var g = groups[id];
    // Below the reference streets, the dots and the labels, if there are any.
    if (g) { svg.insertBefore(g, g.classList.contains("geo-road") ? centerLayer : overlay || centerLayer); }
  }

  function settle(result) {
    // result: "good" first try, "late" after a miss, "shown" given up.
    var e = cur.e;
    locked = true;
    done += 1;
    if (result === "good") { firstTry += 1; } else { missed.push(e.key); }
    e.ids.forEach(function (id) { setState(id, "is-" + result); bringToFront(id); });
    // Find it said the name when it asked, so it is not said again.
    if (settings.mode !== "find") { say(sayOf(e)); }
    if (result === "shown") {
      feedbackEl.className = "geo-feedback is-bad";
      feedbackEl.textContent = (settings.mode === "find" ? "Here is " : "It is ") + e.reveal + ".";
      nextBtn.hidden = false;
      nextBtn.focus({ preventScroll: true });
    } else {
      feedbackEl.className = "geo-feedback is-ok";
      feedbackEl.textContent = "Yes, " + e.reveal + ".";
      setTimeout(nextQuestion, result === "good" ? 900 : (e.ids.length > 1 ? 1800 : 1300));
    }
    showScore();
  }

  // A place outside the round, tapped in Learn it on the world map, turns
  // dark as well, until the next tap or question.
  var tapped = null;
  function clearTapped() {
    if (tapped) { setState(tapped, null); tapped = null; }
  }

  function tapCountry(id) {
    clearTapped();
    if (settings.mode === "learn") {
      // In Learn it, a tap on a place in the round makes it the one shown,
      // as Next would; Next then carries on from the rest of the round.
      var te = isSong() ? songOf[id] : (inGame(byId[id]) ? countryEntries[id] : null);
      if (te && (!cur || cur.e !== te)) { jumpTo(te); return; }
      // Any other place is named.
      var t = byId[id], se = isSong() ? songOf[id] : null;
      var label = se ? se.name : t.name;
      feedbackEl.className = "geo-feedback";
      var off = offPart(t);
      feedbackEl.textContent = "You tapped " + (se && se.name !== t.name ? t.name + ", part of " + se.name + " in the song" : label) +
        (off ? ", in " + off.label.split(":")[0] + ", a part not chosen" : "") + ".";
      say(se && se.name !== t.name ? t.name : sayOf(t));
      if (!CFG && !(cur && cur.e.ids.indexOf(id) >= 0)) {
        tapped = id;
        setState(id, "is-target");
        bringToFront(id);
      }
      if (!se) { showMore(t); }
      return;
    }
    if (!cur || locked || settings.mode !== "find") { return; }
    var c = byId[id];
    if (cur.e.ids.indexOf(id) >= 0) { settle(cur.tries ? "late" : "good"); return; }
    if (!inSet(c)) {
      feedbackEl.className = "geo-feedback";
      feedbackEl.textContent = "That is " + c.name + ".";
      return;
    }
    if (!c.quiz && !(isSong() && inSong[id])) {
      feedbackEl.className = "geo-feedback";
      feedbackEl.textContent = "That is " + c.name + (c.of ? ", part of " + c.of : "") +
        (isSong() ? ". It is not in the song." : ". It is not a " + noun().one + " in the quiz.");
      return;
    }
    if (!isSong() && !inView(c, settings.view)) {
      feedbackEl.className = "geo-feedback";
      var off = offPart(c);
      feedbackEl.textContent = "That is " + c.name + (off ? ", in " + off.label.split(":")[0] + ", a part not chosen" :
        CFG ? ", outside " + settings.view : ", in " + c.cont[0]) + ".";
      return;
    }
    cur.tries += 1;
    var g = groups[id];
    g.classList.add("is-wrong");
    setTimeout(function () { g.classList.remove("is-wrong"); }, 700);
    feedbackEl.className = "geo-feedback is-bad";
    var se = isSong() ? songOf[id] : null;
    feedbackEl.textContent = "That is " + c.name +
      (se && se.name !== c.name && se.ids.length > 1 ? ", part of " + se.name + " in the song" : "") + ".";
    if (cur.tries >= MAX_TRIES) { settle("shown"); }
  }

  // ---- naming: four choices or a typed answer ------------------------

  // The other answers in play: the song's other entries, or the other
  // countries in the view.
  function pool(e) {
    if (isSong()) { return songMapped.filter(function (o) { return o !== e; }); }
    return DATA.filter(function (o) { return o.id !== e.key && inView(o, settings.view); })
      .map(function (o) { return countryEntries[o.id]; });
  }

  function distractors(e) {
    var k = Math.cos(VIEWS[viewName()].lat0 * Math.PI / 180);
    var near = pool(e);
    near.sort(function (a, b) {
      return dist(a) - dist(b);
    });
    function dist(o) {
      var dx = (o.lx - e.lx + shiftFor(o.lx - e.lx, 0)) * k, dy = o.ly - e.ly;
      return dx * dx + dy * dy;
    }
    return shuffle(near.slice(0, 8)).slice(0, 3);
  }

  function buildAnswer(e) {
    if (settings.answer === "choose") {
      var options = shuffle([e].concat(distractors(e)));
      var wrap = document.createElement("div");
      wrap.className = "geo-choices";
      options.forEach(function (o, i) {
        var b = document.createElement("button");
        b.type = "button";
        b.textContent = o.name;
        b.setAttribute("data-key", String(i + 1));
        b.addEventListener("click", function () {
          if (locked) { return; }
          if (o === e) {
            b.classList.add("is-right");
            settle(cur.tries ? "late" : "good");
          } else {
            cur.tries += 1;
            b.classList.add("is-wrong");
            b.disabled = true;
            feedbackEl.className = "geo-feedback is-bad";
            feedbackEl.textContent = "Not " + o.name + ".";
            if (cur.tries >= MAX_TRIES) { settle("shown"); }
          }
        });
        wrap.appendChild(b);
      });
      answerEl.appendChild(wrap);
    } else {
      var form = document.createElement("form");
      form.className = "geo-type";
      form.innerHTML = '<input type="text" autocomplete="off" autocapitalize="words" spellcheck="false" ' +
        'aria-label="Name" placeholder="Type the ' + noun().one + '">' +
        '<button type="submit">Check</button><button type="button" class="geo-giveup">Show me</button>';
      var input = form.querySelector("input");
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (locked || !input.value.trim()) { return; }
        var verdict = judge(input.value, e);
        if (verdict === true) {
          settle(cur.tries ? "late" : "good");
          input.disabled = true;
        } else if (verdict === PART) {
          feedbackEl.className = "geo-feedback";
          feedbackEl.textContent = "That is part of it. Name all of it, or the name from the song.";
          input.select();
        } else {
          cur.tries += 1;
          feedbackEl.className = "geo-feedback is-bad";
          feedbackEl.textContent = verdict ?
            (isSong() ? "No, that is " + verdict + "." : "No, " + verdict + " is another " + noun().one + ".") :
            "Not quite. Try again.";
          input.select();
          if (cur.tries >= MAX_TRIES) { settle("shown"); input.disabled = true; }
        }
      });
      form.querySelector(".geo-giveup").addEventListener("click", function () {
        if (locked) { return; }
        input.disabled = true;
        settle("shown");
      });
      answerEl.appendChild(form);
      input.focus({ preventScroll: true });
    }
  }

  function allowFor(t) { return t.length >= 8 ? 2 : t.length >= 5 ? 1 : 0; }

  // For an entry of several shapes: true when the text names every one of
  // them, PART when it names some, and null otherwise. Whole names come
  // out first, longest first, so that "Bosnia and Herzegovina" is not cut
  // at its "and"; what is left is split at "and" and may carry a typo.
  var PART = {};
  function namesAll(t, e) {
    var rest = " " + t + " ", named = 0, found = {};
    var pairs = [];
    e.ids.forEach(function (id) { byId[id].keys.forEach(function (key) { pairs.push([key, id]); }); });
    pairs.sort(function (a, b) { return b[0].length - a[0].length; });
    pairs.forEach(function (p) {
      if (found[p[1]] || rest.indexOf(" " + p[0] + " ") < 0) { return; }
      rest = rest.replace(" " + p[0] + " ", " ");
      found[p[1]] = true;
      named += 1;
    });
    var left = e.ids.filter(function (id) { return !found[id]; });
    rest.split(/\band\b/).map(function (p) { return p.trim(); }).filter(Boolean).forEach(function (p) {
      for (var i = 0; i < left.length; i++) {
        var d = Math.min.apply(null, byId[left[i]].keys.map(function (key) { return lev(p, key); }));
        if (d <= allowFor(p)) { left.splice(i, 1); named += 1; return; }
      }
      named = -Infinity;
    });
    if (named === e.ids.length && !left.length) { return true; }
    return named > 0 ? PART : null;
  }

  // true for the right answer, the name of something else for another
  // answer, PART for some of a group, or null for anything else. A typo is
  // forgiven by one letter in a name of five letters or more, and by two
  // in one of eight or more, unless the answer is nearer another name.
  function judge(text, e) {
    var t = norm(text);
    if (e.keys.indexOf(t) >= 0) { return true; }
    var some = e.ids.length > 1 ? namesAll(t, e) : null;
    if (some === true) { return true; }
    var others = pool(e);
    if (isSong()) {
      // Countries the song leaves out, and the countries inside its other
      // groups, count as other answers too.
      DATA.forEach(function (o) {
        if (o.quiz && e.ids.indexOf(o.id) < 0 && (!inSong[o.id] || songOf[o.id].ids.length > 1)) {
          others.push(countryEntries[o.id]);
        }
      });
    } else {
      others = DATA.filter(function (o) { return o.quiz && inSet(o) && o.id !== e.key; })
        .map(function (o) { return countryEntries[o.id]; });
    }
    var other = null, best = Infinity;
    others.forEach(function (o) {
      o.keys.forEach(function (key) {
        var d = lev(t, key);
        if (d === 0) { other = o.name; }
        if (d < best) { best = d; }
      });
    });
    if (some === PART) { return PART; }
    if (other) { return other; }
    var mine = Math.min.apply(null, e.keys.map(function (key) { return lev(t, key); }));
    return mine <= allowFor(t) && mine < best ? true : null;
  }

  nextBtn.addEventListener("click", nextQuestion);
  function back() {
    if (settings.mode !== "learn" || !learned.length) { return; }
    if (cur) {
      cur.e.ids.forEach(function (id) { setState(id, null); });
      queue.unshift(cur.e);
      done -= 1;
    }
    var prev = learned.pop();
    prev.ids.forEach(function (id) { setState(id, null); });
    queue.unshift(prev);
    done -= 1;
    cur = null;
    doneEl.hidden = true;
    nextQuestion();
  }
  backBtn.addEventListener("click", back);
  function jumpTo(e) {
    var qi = queue.indexOf(e);
    if (qi >= 0) { queue.splice(qi, 1); }
    var li = learned.indexOf(e);
    if (li >= 0) { learned.splice(li, 1); done -= 1; }
    if (qi < 0 && li < 0) { return; }
    queue.unshift(e);
    doneEl.hidden = true;
    glide += 1; // stop a move still under way
    nextQuestion(true);
  }
  newBtn.addEventListener("click", function () { start(); });

  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) { return; }
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") { return; }
    if (settings.mode === "learn" && !nextBtn.hidden && (e.key === "ArrowRight" || (e.key === " " && tag !== "BUTTON"))) {
      e.preventDefault(); nextQuestion(); return;
    }
    if (settings.mode === "learn" && !backBtn.hidden && e.key === "ArrowLeft") {
      e.preventDefault(); back(); return;
    }
    if (settings.mode === "name" && settings.answer === "choose" && /^[1-4]$/.test(e.key)) {
      var b = answerEl.querySelector('button[data-key="' + e.key + '"]');
      if (b && !b.disabled) { e.preventDefault(); b.click(); }
    }
  });

  function nextLevelButton() {
    return isPop() && settings.level + 1 < levelCount()
      ? '<button type="button" class="geo-level-next">Next ten: ' + esc(levelName(settings.level + 1)) + "</button>" : "";
  }
  function wireNextLevel() {
    var b = doneEl.querySelector(".geo-level-next");
    if (b) {
      b.addEventListener("click", function () { settings.level += 1; save(); buildSettings(); start(); });
    }
  }
  function finish() {
    promptEl.textContent = "Round done";
    answerEl.innerHTML = "";
    showScore();
    if (settings.mode === "learn") {
      doneEl.innerHTML = "<p>That was all " + total + (isSong() ? " places in the song" : " " + noun().many) +
        ". Try <em>Find it</em> next.</p>" + nextLevelButton();
      doneEl.hidden = false;
      wireNextLevel();
      return;
    }
    var html = "<p><strong>" + firstTry + " of " + asked + "</strong> right first time.</p>";
    if (missed.length) {
      html += "<p>To practise: " + missed.map(function (k) { return esc(entryByKey[k].name); }).join(", ") +
        '.</p><button type="button" class="geo-again">Practise these ' + missed.length + "</button> ";
    }
    doneEl.innerHTML = html + nextLevelButton();
    doneEl.hidden = false;
    wireNextLevel();
    var again = doneEl.querySelector(".geo-again");
    if (again) {
      var redo = missed.slice();
      again.addEventListener("click", function () { start(redo); });
    }
  }

  // ---- settings panel -------------------------------------------------

  function radioRow(name, legend, choices, current, onPick) {
    var fs = document.createElement("fieldset");
    fs.className = "geo-row";
    fs.innerHTML = "<legend>" + esc(legend) + "</legend>";
    choices.forEach(function (ch) {
      var lab = document.createElement("label");
      lab.className = "geo-choice";
      var inp = document.createElement("input");
      inp.type = "radio";
      inp.name = name;
      inp.checked = ch[0] === current;
      inp.addEventListener("change", function () { if (inp.checked) { onPick(ch[0]); } });
      lab.appendChild(inp);
      lab.appendChild(document.createTextNode(" " + ch[1]));
      fs.appendChild(lab);
    });
    return fs;
  }

  // "1-10: Boston to Lynn" for level 0.
  function levelName(n) {
    var list = levelPlaces(n);
    if (!list.length) { return ""; }
    return (n * LEVEL + 1) + (list.length > 1 ? "–" + (n * LEVEL + list.length) : "") + ": " + list[0].name +
      (list.length > 1 ? " to " + list[list.length - 1].name : "");
  }
  function levelRow() {
    var fs = document.createElement("fieldset");
    fs.className = "geo-row";
    fs.innerHTML = "<legend>Which ten</legend>";
    var sel = document.createElement("select");
    sel.className = "geo-level";
    sel.setAttribute("aria-label", "Which ten, by population");
    for (var n = 0; n < levelCount(); n++) {
      var o = document.createElement("option");
      o.value = String(n);
      o.textContent = levelName(n);
      o.selected = n === settings.level;
      sel.appendChild(o);
    }
    sel.addEventListener("change", function () { settings.level = Number(sel.value); save(); start(); });
    fs.appendChild(sel);
    return fs;
  }

  // Tick boxes for the parts of the map, any mix of them; at least one
  // stays ticked.
  function groupRow() {
    var fs = document.createElement("fieldset");
    fs.className = "geo-row geo-groups";
    fs.innerHTML = "<legend>Parts of " + esc(CFG.groupView) + "</legend>";
    function changed() {
      if (settings.order === "pop") { settings.level = 0; }
      save(); buildSettings(); start();
    }
    GROUPS.forEach(function (g) {
      var lab = document.createElement("label");
      lab.className = "geo-choice";
      var inp = document.createElement("input");
      inp.type = "checkbox";
      inp.checked = settings.groups.indexOf(g.key) >= 0;
      inp.addEventListener("change", function () {
        var on = GROUPS.filter(function (x) { return x === g ? inp.checked : settings.groups.indexOf(x.key) >= 0; })
          .map(function (x) { return x.key; });
        if (!on.length) { inp.checked = true; return; }
        settings.groups = on;
        changed();
      });
      var n = DATA.filter(function (c) { return c.grp === g.key; }).length;
      lab.appendChild(inp);
      lab.appendChild(document.createTextNode(" " + g.label + " (" + n + ")"));
      fs.appendChild(lab);
    });
    var all = document.createElement("button");
    all.type = "button";
    all.className = "geo-groups-all";
    all.textContent = settings.groups.length < GROUPS.length ? "Choose all" : "Just " + GROUPS[0].label.split(":")[0];
    all.addEventListener("click", function () {
      settings.groups = settings.groups.length < GROUPS.length ? GROUPS.map(function (x) { return x.key; }) : [GROUPS[0].key];
      changed();
    });
    fs.appendChild(all);
    return fs;
  }

  function counted(v) {
    return DATA.filter(function (c) { return inView(c, v, true); }).length;
  }

  function buildSettings() {
    if (!opts) { return; }
    opts.innerHTML = "";
    // A map other than the world's means random order, since the song
    // plays on the world map.
    if (SETS && SETS.length > 1) {
      opts.appendChild(radioRow("geo-set", "What to learn",
        SETS.map(function (x) { return [x.key, x.label]; }),
        settings.set, function (v) { settings.set = v; save(); buildSettings(); start(); }));
    }
    if (VIEW_NAMES.length > 1) opts.appendChild(radioRow("geo-view", "Map",
      VIEW_NAMES.map(function (v) { return [v, v + " (" + counted(v) + ")"]; }),
      settings.view, function (v) {
        settings.view = v;
        if (v !== "World" && isSong()) { settings.order = "random"; buildSettings(); }
        if (settings.order === "pop") { settings.level = 0; }
        buildSettings(); save(); start();
      }));
    if (groupsOn(settings.view)) { opts.appendChild(groupRow()); }
    if (HAS_POP && !SONG.length) {
      opts.appendChild(radioRow("geo-order", "Order",
        [["random", "Random"], ["pop", "By population, ten at a time, biggest first"]],
        settings.order, function (v) { settings.order = v; settings.level = 0; save(); buildSettings(); start(); }));
      if (settings.order === "pop") {
        if (isPop()) { opts.appendChild(levelRow()); } else {
          var p = document.createElement("p");
          p.className = "geo-note";
          p.textContent = "By population applies to " + (SETS ? SETS[0].many : "places") + "; these go in random order.";
          opts.appendChild(p);
        }
      }
    }
    if (SONG.length) {
      opts.appendChild(radioRow("geo-order", "Order",
        [["random", "Random"], ["song", "Song order (" + songEntries.length + " places, world map)"]],
        settings.order, function (v) {
          settings.order = v;
          if (v === "song") { settings.view = "World"; buildSettings(); }
          save(); start();
        }));
    }
    // "quiet" is Learn it with no names on the map.
    var quiet = writesNames();
    opts.appendChild(radioRow("geo-mode", "Game",
      [["learn", "Learn it: see each " + noun().one + " named, then Next"]]
        .concat(quiet ? [["quiet", "Learn it, no names on the map: guess a " + noun().one + ", then tap it to check"]] : [])
        .concat([["find", "Find it: tap the named " + noun().one], ["name", "Name it: name the " + (tinted() ? "darker " : "orange ") + noun().one]]),
      quiet && settings.mode === "learn" && !settings.names ? "quiet" : settings.mode, function (v) {
        if (quiet && (v === "learn" || v === "quiet")) { settings.names = v === "learn"; }
        settings.mode = v === "quiet" ? "learn" : v;
        save(); start();
      }));
    opts.appendChild(radioRow("geo-answer", "Naming",
      [["choose", "Choose from four"], ["type", "Type the name"]],
      settings.answer, function (v) { settings.answer = v; save(); start(); }));
    opts.appendChild(radioRow("geo-keep", "Once done",
      [[true, "Stays coloured"], [false, "Goes back to plain (harder)"]],
      settings.keep, function (v) { settings.keep = v; save(); start(); }));
    opts.appendChild(radioRow("geo-follow", "Map in Learn it",
      [[false, "Stays put"], [true, "Moves to each " + noun().one]],
      settings.follow, function (v) { settings.follow = v; save(); }));
    if (HAS_NATURE) {
      opts.appendChild(radioRow("geo-nature", "Rivers and parks",
        [[true, "Shown"], [false, "Hidden"]],
        settings.nature, function (v) { settings.nature = v; save(); start(); }));
    }
    if (synth) {
      opts.appendChild(radioRow("geo-speak", "Read aloud",
        [[true, "On: say the " + noun().one + " names"], [false, "Off"]],
        settings.speak, function (v) { settings.speak = v; save(); }));
    }
    if (!isPop()) opts.appendChild(radioRow("geo-size", cap(noun().many) + " per round",
      [[0, "All"], [10, "10"], [20, "20"]],
      settings.size, function (v) { settings.size = v; save(); start(); }));
  }

  // Search: type a place, a road or another named feature on the map, and
  // the map moves to it and puts a pin on it. Only what this map draws is
  // offered, so a search never names something off the map.
  var pin = null, pinAt = null, pinId = null;
  var searchBox = document.createElement("form");
  searchBox.className = "geo-search";
  searchBox.setAttribute("role", "search");
  searchBox.innerHTML = '<label for="geo-search-in">Search the map</label>' +
    '<input id="geo-search-in" type="search" list="geo-search-list" autocomplete="off" placeholder="' + (DATA.some(function (c) { return c.line; }) ? "A place or road" : "A place") + '">' +
    '<datalist id="geo-search-list"></datalist><button type="submit">Show</button>' +
    '<button type="button" class="geo-search-clear" hidden>Clear pin</button><span class="geo-search-status" aria-live="polite"></span>';
  app.parentNode.insertBefore(searchBox, app);
  var searchIn = searchBox.querySelector("input"), clearBtn = searchBox.querySelector(".geo-search-clear");
  function searchName(c) { return c.label || (c.deco ? "" : c.name); }
  function searchable() {
    return DATA.filter(function (c) { return groups[c.id] && searchName(c); });
  }
  function fillSearchList() {
    var seen = {}, html = [];
    searchable().forEach(function (c) {
      var n = searchName(c);
      if (!seen[n]) { seen[n] = 1; html.push('<option value="' + esc(n).replace(/"/g, "&quot;") + '">'); }
    });
    html.sort();
    searchBox.querySelector("datalist").innerHTML = html.join("");
  }
  function searchStatus(t) { searchBox.querySelector(".geo-search-status").textContent = t; clearBtn.hidden = !pinId; }
  function pinPoint(c) {
    var k = Math.cos(VIEWS[viewName()].lat0 * Math.PI / 180), g = groups[c.id];
    if (c.cx !== undefined) { return [c.cx * k, -c.cy]; }
    if (c.line || c.ref) {
      var p = g.querySelector("path");
      if (p && p.getTotalLength) { var q = p.getPointAtLength(p.getTotalLength() / 2); return [q.x, q.y]; }
    }
    if (c.lx !== undefined && !c.state) { return [c.lx * k, -c.ly]; }
    var b = g.getBBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  }
  function drawPin() {
    var c = byId[pinId];
    pinAt = pinPoint(c);
    pin = document.createElementNS(SVGNS, "g");
    pin.setAttribute("class", "geo-pin");
    pin.innerHTML = '<path d="M0,0 C-2,-8 -10,-13 -10,-21 A10,10 0 1 1 10,-21 C10,-13 2,-8 0,0Z"/><circle cx="0" cy="-21" r="4"/>';
    svg.appendChild(pin);
  }
  searchBox.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var want = searchIn.value.trim().toLowerCase();
    if (!want) { return; }
    var all = searchable(), hit = null;
    [function (n) { return n === want; }, function (n) { return n.indexOf(want) === 0; },
     function (n) { return n.indexOf(want) >= 0; }].some(function (test) {
      hit = all.filter(function (c) { return test(searchName(c).toLowerCase()); })[0] || null;
      return hit;
    });
    if (pin) { pin.remove(); pin = null; }
    if (!hit) { pinId = null; searchStatus("Nothing called \u201c" + searchIn.value.trim() + "\u201d on this map."); return; }
    pinId = hit.id;
    drawPin();
    searchIn.value = searchName(hit);
    searchStatus("");
    // A search may go further out than Learn it does, to show a state.
    bringIntoView([hit.id], true);
    applyViewBox();
  });
  clearBtn.addEventListener("click", function () {
    if (pin) { pin.remove(); pin = null; }
    pinId = null; searchIn.value = ""; searchStatus("");
  });

  buildSettings();
  // Start once the whole page is there, so a note further down (Newton's
  // village names) can be linked from the first question.
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { start(); });
  } else {
    start();
  }
})();

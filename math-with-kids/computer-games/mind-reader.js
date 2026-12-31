/* The web version of "Inka Knows Who": shows one page of the book at a time.
   The page number is in the address (#page-4), so every rocket and submarine is
   a plain link and the browser's own Back button turns back a page. */
(function () {
  "use strict";

  var ART = window.MindReaderArt, BOOK = window.MindReaderBook, PICS = window.MindReaderPictures;
  var READ_KEY = "mind-reader-read";
  var box = document.getElementById("mr-book");
  var options = document.getElementById("mr-options");
  if (!box || !options) return;
  var stage = box.querySelector(".mr-stage"), art = box.querySelector(".mr-art"), status = box.querySelector(".mr-status");
  var backBtn = box.querySelector(".mr-back"), readBtn = box.querySelector(".mr-read"), nextBtn = box.querySelector(".mr-next");
  var grid = options.querySelector(".mr-friends"), note = options.querySelector(".mr-note"), file = options.querySelector("input[type=file]");
  var clearBtn = options.querySelector(".mr-clear");

  var mine = [], book = BOOK.make({}, true), now = 0, timer = null, slot = null;
  var reading = false;
  try { reading = localStorage.getItem(READ_KEY) === "on"; } catch (err) { /* private window */ }
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function hush() { if (window.speechSynthesis) window.speechSynthesis.cancel(); }
  function speak(words) {
    if (!window.speechSynthesis || !words) return;
    hush();
    var u = new SpeechSynthesisUtterance(words);
    u.lang = "en-US";
    u.rate = 0.85;
    window.speechSynthesis.speak(u);
  }

  /* ---- the book ---- */
  function wanted() {
    var m = /^#page-(\d+)$/.exec(location.hash), n = m ? +m[1] : 1;
    /* a link to another part of this web page leaves the book as it is */
    if (!m && location.hash && now) return now;
    return n >= 1 && n <= BOOK.pages ? n : 1;
  }
  function turnTo(n) { location.hash = "#page-" + n; }

  function show(quiet) {
    var n = wanted(), had = stage.contains(document.activeElement), words = book.words(n);
    clearTimeout(timer);
    hush();
    stage.innerHTML = book.page(n);
    stage.className = "mr-stage" + (quiet ? "" : " is-turning") + (n < 3 ? " is-open" : "");
    backBtn.hidden = n === 1;
    nextBtn.hidden = n > 2;
    if (had) stage.focus({ preventScroll: true });
    if (n !== now && now && box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: "start" });
    now = n;

    function tell() {
      status.textContent = words;
      if (reading && !quiet) speak(words);
    }
    if (BOOK.isFriend(n) && !quiet) {
      /* Inka thinks for a moment before she says who it is */
      stage.className = "mr-stage is-thinking";
      status.textContent = "Hmm...";
      var hmm = document.createElement("div");
      hmm.className = "mr-hmm";
      hmm.innerHTML = '<svg viewBox="0 -6 200 212" aria-hidden="true"><use href="#mr-inka-think"/></svg><p>Hmm...</p>';
      stage.appendChild(hmm);
      timer = setTimeout(function () {
        stage.removeChild(hmm);
        stage.className = "mr-stage is-found";
        tell();
      }, calm ? 900 : 1900);
    } else tell();
  }

  window.addEventListener("hashchange", function () { if (wanted() !== now) show(); });
  stage.addEventListener("click", function () { if (now < 3) turnTo(now + 1); });
  backBtn.addEventListener("click", function () { turnTo(BOOK.before(now)); });
  nextBtn.addEventListener("click", function () { turnTo(now + 1); });
  function drawRead() { readBtn.setAttribute("aria-pressed", reading ? "true" : "false"); }
  readBtn.addEventListener("click", function () {
    reading = !reading;
    try { localStorage.setItem(READ_KEY, reading ? "on" : "off"); } catch (err) { /* private window */ }
    drawRead();
    if (reading) speak(stage.classList.contains("is-thinking") ? "" : book.words(now)); else hush();
  });
  if (!window.speechSynthesis) readBtn.hidden = true;

  /* ---- your own pictures ---- */
  function find(id) { return mine.filter(function (x) { return x.id === id; })[0]; }

  function redraw() {
    art.innerHTML = ART.defs(PICS.byId(mine));
    book = BOOK.make(PICS.names(mine), true);
    drawFriends();
    show(true);
  }

  function drawFriends() {
    grid.innerHTML = "";
    ART.friends.forEach(function (f) {
      var own = find(f.id), cell = document.createElement("div"), pick = document.createElement("button");
      cell.className = "mr-friend" + (own ? " is-own" : "");
      pick.type = "button";
      pick.setAttribute("aria-label", "Choose a picture for " + (own && own.name ? own.name : f.name));
      pick.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><use href="#mr-' + f.id + '" width="100" height="100"/></svg>';
      pick.addEventListener("click", function () { slot = f.id; file.click(); });
      cell.appendChild(pick);
      if (own) {
        var name = document.createElement("input"), off = document.createElement("button");
        name.type = "text";
        name.maxLength = 14;
        name.value = own.name;
        name.placeholder = "Name";
        name.setAttribute("aria-label", "Name for this picture");
        name.addEventListener("change", function () {
          own.name = name.value.trim();
          PICS.put(own).then(function () { book = BOOK.make(PICS.names(mine), true); show(true); }).catch(failed);
        });
        off.type = "button";
        off.className = "mr-off";
        off.textContent = "×";
        off.setAttribute("aria-label", "Put " + f.name + " back");
        off.addEventListener("click", function () {
          PICS.drop(f.id).then(function () { mine = mine.filter(function (x) { return x.id !== f.id; }); redraw(); }).catch(failed);
        });
        cell.appendChild(name);
        cell.appendChild(off);
      } else {
        var label = document.createElement("span");
        label.textContent = f.name;
        cell.appendChild(label);
      }
      grid.appendChild(cell);
    });
    clearBtn.hidden = !mine.length;
  }
  function failed() { note.textContent = "This browser would not save the picture. A private window may be the reason."; }

  options.querySelector(".mr-choose").addEventListener("click", function () { slot = null; file.click(); });
  clearBtn.addEventListener("click", function () {
    if (!window.confirm("Take out all of your pictures and put the drawings back?")) return;
    PICS.clear().then(function () { mine = []; note.textContent = ""; redraw(); }).catch(failed);
  });

  /* The first picture goes where the reader tapped. The rest fill the friends
     that are still drawings, in order. */
  file.addEventListener("change", function () {
    var files = Array.prototype.slice.call(file.files), places = [], bad = 0, extra;
    file.value = "";
    if (!files.length) return;
    if (slot) places.push(slot);
    ART.friends.forEach(function (f) { if (f.id !== slot && !find(f.id)) places.push(f.id); });
    extra = Math.max(0, files.length - places.length);
    note.textContent = "Getting the pictures ready...";
    files.slice(0, places.length).reduce(function (chain, one, i) {
      return chain.then(function () {
        return PICS.shrink(one).then(function (src) {
          var old = find(places[i]), pic = { id: places[i], name: PICS.nameFrom(one) || (old ? old.name : ""), src: src };
          return PICS.put(pic).then(function () {
            mine = mine.filter(function (x) { return x.id !== pic.id; }).concat(pic);
          });
        }, function () { bad++; });
      });
    }, Promise.resolve()).then(function () {
      redraw();
      note.textContent = mine.length + " of 36 friends have your pictures." +
        (mine.some(function (x) { return !x.name; }) ? " Type a name under each one." : "") +
        (bad ? " " + bad + " could not be opened." : "") + (extra ? " " + extra + " did not fit." : "");
    }).catch(function () { redraw(); failed(); });
  });

  drawRead();
  redraw();
  PICS.all().then(function (list) { if (list.length) { mine = list; redraw(); } });
})();

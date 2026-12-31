/* Your own pictures for "Inka Knows Who". They are kept in this browser
   (IndexedDB) and are never sent anywhere. Each one is
   { id: the friend it stands in for, name: "", src: a data URL }. */
(function (root) {
  "use strict";

  var DB = "mind-reader", STORE = "pictures", BIG = 700;

  function open() {
    return new Promise(function (yes, no) {
      var ask = indexedDB.open(DB, 1);
      ask.onupgradeneeded = function () { ask.result.createObjectStore(STORE, { keyPath: "id" }); };
      ask.onsuccess = function () { yes(ask.result); };
      ask.onerror = function () { no(ask.error); };
    });
  }
  function run(mode, job) {
    return open().then(function (db) {
      return new Promise(function (yes, no) {
        var t = db.transaction(STORE, mode), ask = job(t.objectStore(STORE));
        t.oncomplete = function () { db.close(); yes(ask && ask.result); };
        t.onerror = t.onabort = function () { db.close(); no(t.error); };
      });
    });
  }

  /* A photo from a phone is far bigger than the page needs. */
  function shrink(file) {
    return new Promise(function (yes, no) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var k = Math.min(1, BIG / Math.max(img.naturalWidth || BIG, img.naturalHeight || BIG));
        var c = document.createElement("canvas");
        c.width = Math.max(1, Math.round((img.naturalWidth || BIG) * k));
        c.height = Math.max(1, Math.round((img.naturalHeight || BIG) * k));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        yes(/jpe?g|hei[cf]/i.test(file.type) ? c.toDataURL("image/jpeg", 0.88) : c.toDataURL("image/png"));
      };
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error("That file is not a picture this browser can open.")); };
      img.src = url;
    });
  }

  /* "my-old_robot.png" becomes "My old robot"; a camera's file name is no name */
  function nameFrom(file) {
    var s = file.name.replace(/\.[^.]*$/, "").replace(/[-_]+/g, " ").trim();
    if (/^(img|image|dsc|pxl|photo|screenshot|picture)?\s*[\d\s().:]*$/i.test(s) || /^[0-9a-f ]{16,}$/i.test(s)) return "";
    return (s.charAt(0).toUpperCase() + s.slice(1)).slice(0, 14);
  }

  root.MindReaderPictures = {
    all: function () { return run("readonly", function (s) { return s.getAll(); }).catch(function () { return []; }); },
    put: function (pic) { return run("readwrite", function (s) { return s.put(pic); }); },
    drop: function (id) { return run("readwrite", function (s) { return s.delete(id); }); },
    clear: function () { return run("readwrite", function (s) { return s.clear(); }); },
    shrink: shrink,
    nameFrom: nameFrom,
    names: function (list) {
      var out = {};
      list.forEach(function (x) { if (x.name) out[x.id] = x.name; });
      return out;
    },
    byId: function (list) {
      var out = {};
      list.forEach(function (x) { out[x.id] = x.src; });
      return out;
    }
  };
})(window);

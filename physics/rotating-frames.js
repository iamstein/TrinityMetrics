// Rotating Frames: one motion on a turning record, drawn twice. The left view
// is from the ground, where only real forces act. The right view rides the
// record, where the centrifugal and Coriolis forces appear as well.
//
// Every scene is written out exactly in the ground frame and turned into the
// rider's frame by rotating it back by the record's angle. Forces are per unit
// mass. The record has radius 1 and turns at OMEGA radians per second,
// counterclockwise when the sign is +1.
(function () {
  "use strict";

  var app = document.getElementById("rf-app");
  if (!app) return;

  var OMEGA = 2 * Math.PI / 12;
  var VEL_LEN = 1.1;   // arrow length per unit speed; force arrows use each scene's scale
  var REAL = "#257de0", CENT = "#f47230", CORI = "#00b894", VEL = "#8f8f8f";
  var INK = "#191919", INK2 = "#666666";

  var groundCanvas = app.querySelector(".rf-ground");
  var rideCanvas = app.querySelector(".rf-ride");
  var statusEl = app.querySelector(".rf-status");
  var dirSel = app.querySelector(".rf-direction");
  var pauseBtn = app.querySelector(".rf-pause");
  var restartBtn = app.querySelector(".rf-restart");
  var sceneButtons = app.querySelectorAll("[data-scene]");

  function rot(p, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return [c * p[0] - s * p[1], s * p[0] + c * p[1]];
  }
  function cross(w, p) { return [-w * p[1], w * p[0]]; }   // (w z) x p
  function plus(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function minus(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function times(k, a) { return [k * a[0], k * a[1]]; }
  function len(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1]); }

  // Each scene gives, at time t and signed spin rate w, the object's position
  // and velocity in the ground frame and the real force on it.
  var SCENES = {
    hold: {
      text: "A puck tied to the centre by a string. From the ground it goes round in a circle, and the string's pull is the centripetal force. Riding along, the puck sits still, so the rider needs a centrifugal force to balance the string.",
      endless: true,
      scale: 2.2,
      at: function (t, w) {
        var p = rot([0.55, 0], w * t + 0.9);
        return { p: p, v: cross(w, p), real: times(-w * w, p), label: "string" };
      }
    },
    cut: {
      scale: 1.2,
      text: "The string is cut. From the ground no force acts, so the puck slides off in a straight line, along the tangent and not outwards. Riding along, it swings outwards and falls behind, and the rider explains that with centrifugal and Coriolis forces.",
      at: function (t, w) {
        var p0 = [0.55, 0], v0 = cross(w, p0);
        return { p: plus(p0, times(t, v0)), v: v0, real: [0, 0] };
      }
    },
    ant: {
      scale: 2.2,
      text: "An ant walks straight out along the white stripe at a steady pace. From the ground it traces a spiral, and its feet have to push it forwards, in the direction the record turns, as well as inwards. Riding along, it walks a straight line, so the rider needs a Coriolis force pushing it back and a centrifugal force pushing it out, both balanced by the feet.",
      at: function (t, w) {
        var u = 0.1, pr = [0.12 + u * t, 0], vr = [u, 0];
        var cent = times(w * w, pr), cori = times(2 * w, [vr[1], -vr[0]]);
        var realRide = times(-1, plus(cent, cori));
        var p = rot(pr, w * t);
        return { p: p, v: plus(rot(vr, w * t), cross(w, p)), real: rot(realRide, w * t), label: "feet" };
      }
    },
    slide: {
      scale: 1.2,
      text: "A puck slides out from the centre with nothing touching it. From the ground it goes straight. Riding along, it curves away from the stripe, to its right when the record turns counterclockwise and to its left when it turns clockwise: the Coriolis force.",
      at: function (t, w) {
        var v = [0.22, 0];
        return { p: times(t, v), v: v, real: [0, 0] };
      }
    }
  };

  var state = { scene: "hold", t: 0, paused: false, doneAt: null, trailG: [], trailR: [] };

  function spin() { return OMEGA * parseFloat(dirSel.value); }

  // The same moment seen by the rider: positions and velocities turned back
  // by the record's angle, with the velocity measured relative to the record.
  function snapshot() {
    var w = spin(), t = state.t, s = SCENES[state.scene].at(t, w);
    var pr = rot(s.p, -w * t);
    var vr = rot(minus(s.v, cross(w, s.p)), -w * t);
    return {
      w: w, angle: w * t, g: s, label: s.label,
      ride: {
        p: pr, v: vr,
        real: rot(s.real, -w * t),
        cent: times(w * w, pr),
        cori: times(2 * w, [vr[1], -vr[0]])
      }
    };
  }

  function restart() {
    state.t = 0;
    state.doneAt = null;
    state.trailG = [];
    state.trailR = [];
    var text = SCENES[state.scene].text;
    if (statusEl.textContent !== text) statusEl.textContent = text;
    for (var i = 0; i < sceneButtons.length; i++) {
      sceneButtons[i].classList.toggle("is-current", sceneButtons[i].dataset.scene === state.scene);
    }
  }

  for (var i = 0; i < sceneButtons.length; i++) {
    sceneButtons[i].addEventListener("click", function (e) {
      state.scene = e.currentTarget.dataset.scene;
      restart();
    });
  }
  dirSel.addEventListener("change", restart);
  restartBtn.addEventListener("click", restart);
  pauseBtn.addEventListener("click", function () {
    state.paused = !state.paused;
    pauseBtn.textContent = state.paused ? "Play" : "Pause";
  });

  // ---- drawing ------------------------------------------------------------
  var dpr = 1;
  function fit(canvas) {
    var w = canvas.clientWidth, h = w;
    dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.height = h + "px";
    }
    return w;
  }

  function panel(canvas, view, snap) {
    var ctx = canvas.getContext("2d"), w = fit(canvas), cx = w / 2, cy = w / 2, sc = w / 2 / 1.32;
    function X(p) { return cx + p[0] * sc; }
    function Y(p) { return cy - p[1] * sc; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, w);

    // The record turns in the ground view. In the rider's view the room does.
    var recordAngle = view === "ground" ? snap.angle : 0;
    var roomAngle = view === "ground" ? 0 : -snap.angle;
    var turning = view === "ground" ? snap.w : -snap.w;

    // The room: tick marks and one door, fixed to the ground.
    ctx.strokeStyle = "#b9b9b9";
    ctx.lineWidth = 2;
    for (var k = 0; k < 24; k++) {
      var a = roomAngle + k * Math.PI / 12, p1 = rot([1.12, 0], a), p2 = rot([1.2, 0], a);
      ctx.beginPath();
      ctx.moveTo(X(p1), Y(p1));
      ctx.lineTo(X(p2), Y(p2));
      ctx.stroke();
    }
    var door = rot([1.18, 0], roomAngle + Math.PI / 2);
    ctx.fillStyle = "#8c6a46";
    ctx.beginPath();
    ctx.arc(X(door), Y(door), 0.06 * sc, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = INK2;
    ctx.font = "12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    var doorLab = rot([1.18, 0], roomAngle + Math.PI / 2 + 0.2);
    ctx.fillText("door", X(doorLab), Y(doorLab) - 0.0 * sc);

    // The record, with grooves, a label, and the white stripe.
    ctx.beginPath();
    ctx.arc(cx, cy, sc, 0, 2 * Math.PI);
    ctx.fillStyle = "#2e2e2e";
    ctx.fill();
    ctx.strokeStyle = "#3d3d3d";
    ctx.lineWidth = 1;
    for (var g = 0.3; g < 0.98; g += 0.07) {
      ctx.beginPath();
      ctx.arc(cx, cy, g * sc, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 0.22 * sc, 0, 2 * Math.PI);
    ctx.fillStyle = "#c9b27a";
    ctx.fill();
    var s0 = rot([0.0, 0], recordAngle), s1 = rot([0.98, 0], recordAngle);
    ctx.strokeStyle = "#f4f4f4";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(X(s0), Y(s0));
    ctx.lineTo(X(s1), Y(s1));
    ctx.stroke();

    // Which way things are turning in this view.
    var arcR = view === "ground" ? 0.9 : 1.27, a0 = view === "ground" ? recordAngle + 2.2 : roomAngle + 2.2;
    var a1 = a0 + 0.7 * Math.sign(turning);
    ctx.strokeStyle = view === "ground" ? "#e9e9e9" : "#9a9a9a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, arcR * sc, -a0, -a1, turning > 0);
    ctx.stroke();
    var tipP = rot([arcR, 0], a1), tangent = rot([0, Math.sign(turning)], a1);
    arrowHead(ctx, [X(tipP), Y(tipP)], [tangent[0], -tangent[1]], ctx.strokeStyle, 8);

    // The path so far.
    var trail = view === "ground" ? state.trailG : state.trailR;
    if (trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(X(trail[0]), Y(trail[0]));
      for (var j = 1; j < trail.length; j++) ctx.lineTo(X(trail[j]), Y(trail[j]));
      ctx.strokeStyle = view === "ground" ? "#e8c86a" : "#e8c86a";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    var obj = view === "ground" ? snap.g : snap.ride;
    if (len(obj.p) > 1.25) return;

    // The string, in the first scene.
    if (state.scene === "hold") {
      ctx.strokeStyle = "#dddddd";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(X(obj.p), Y(obj.p));
      ctx.stroke();
    }

    // The object.
    ctx.beginPath();
    ctx.arc(X(obj.p), Y(obj.p), (state.scene === "ant" ? 0.035 : 0.055) * sc, 0, 2 * Math.PI);
    ctx.fillStyle = state.scene === "ant" ? "#c0392b" : "#f2f2f2";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Arrows: motion in grey, real forces solid, pretend forces dashed.
    var labels = [], FORCE_LEN = SCENES[state.scene].scale;
    arrow(ctx, obj.p, times(VEL_LEN, obj.v), VEL, false, 1.5, null, labels);
    arrow(ctx, obj.p, times(FORCE_LEN, obj.real), REAL, false, 3, snap.label, labels);
    if (view === "ride") {
      arrow(ctx, obj.p, times(FORCE_LEN, obj.cent), CENT, true, 3, "centrifugal", labels);
      arrow(ctx, obj.p, times(FORCE_LEN, obj.cori), CORI, true, 3, "Coriolis", labels);
    }
    drawLabels(ctx, labels, w);

    function arrow(c, from, vec, color, dashed, width, label, out) {
      var L = len(vec);
      if (L < 0.02) return;
      var a = [X(from), Y(from)], b = [X(plus(from, vec)), Y(plus(from, vec))];
      var d = [(b[0] - a[0]) / (L * sc), (b[1] - a[1]) / (L * sc)];
      c.strokeStyle = color;
      c.lineWidth = width;
      c.setLineDash(dashed ? [6, 4] : []);
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0] - d[0] * 6, b[1] - d[1] * 6);
      c.stroke();
      c.setLineDash([]);
      arrowHead(c, b, d, color, width > 2 ? 10 : 7);
      if (label) out.push({ x: b[0] + d[0] * 10, y: b[1] + d[1] * 10, d: d, text: label });
    }
  }

  function arrowHead(c, tip, d, color, size) {
    var n = [-d[1], d[0]];
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(tip[0], tip[1]);
    c.lineTo(tip[0] - d[0] * size + n[0] * size * 0.5, tip[1] - d[1] * size + n[1] * size * 0.5);
    c.lineTo(tip[0] - d[0] * size - n[0] * size * 0.5, tip[1] - d[1] * size - n[1] * size * 0.5);
    c.closePath();
    c.fill();
  }

  // Labels in text ink with a white halo, nudged apart vertically if two land
  // on top of each other.
  function drawLabels(c, labels, width) {
    c.font = "12px system-ui, sans-serif";
    c.textBaseline = "middle";
    labels.sort(function (p, q) { return p.y - q.y; });
    for (var i = 1; i < labels.length; i++) {
      var prev = labels[i - 1], cur = labels[i];
      if (Math.abs(cur.x - prev.x) < 70 && cur.y - prev.y < 14) cur.y = prev.y + 14;
    }
    for (i = 0; i < labels.length; i++) {
      var l = labels[i];
      var tw = c.measureText(l.text).width;
      var left = l.d[0] > 0.3 ? l.x : (l.d[0] < -0.3 ? l.x - tw : l.x - tw / 2);
      left = Math.max(4, Math.min(width - 4 - tw, left));
      l.x = left;
      c.textAlign = "left";
      c.lineWidth = 3;
      c.strokeStyle = "rgba(255,255,255,0.9)";
      c.strokeText(l.text, l.x, l.y);
      c.fillStyle = INK;
      c.fillText(l.text, l.x, l.y);
    }
  }

  // ---- the loop -----------------------------------------------------------
  function record() {
    var snap = snapshot();
    if (len(snap.g.p) <= 1.25) {
      state.trailG.push(snap.g.p);
      state.trailR.push(snap.ride.p);
    }
    if (SCENES[state.scene].endless) {
      while (state.trailG.length > 40) { state.trailG.shift(); state.trailR.shift(); }
    }
    return snap;
  }

  function step(dt) {
    state.t += dt;
    var snap = record();
    if (!SCENES[state.scene].endless && len(snap.g.p) > 1.25 && state.doneAt === null) state.doneAt = state.t;
    if (state.doneAt !== null && state.t - state.doneAt > 2) restart();
  }

  var last = null;
  function frame(now) {
    if (last !== null && !state.paused) step(Math.min(0.05, (now - last) / 1000));
    last = now;
    var snap = snapshot();
    panel(groundCanvas, "ground", snap);
    panel(rideCanvas, "ride", snap);
    requestAnimationFrame(frame);
  }

  restart();
  // ?scene=name&t=seconds in the address starts that far into a scene.
  var params = new URLSearchParams(window.location.search);
  if (SCENES[params.get("scene")]) { state.scene = params.get("scene"); restart(); }
  var skip = parseFloat(params.get("t"));
  if (skip > 0) for (var s = 0; s < skip * 60; s++) { state.t += 1 / 60; record(); }
  var first = snapshot();
  panel(groundCanvas, "ground", first);
  panel(rideCanvas, "ride", first);
  requestAnimationFrame(frame);
})();

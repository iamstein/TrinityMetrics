// The Book Flip: a spinning tennis racket or book, a chart of where its spin
// points, and the globe of spin directions with the energy contours the spin
// travels along.
//
// The book is a uniform box. Body axis 0 runs along the spine (the long
// axis), axis 1 across the cover (the middle axis), axis 2 through the cover
// (the short axis). The racket is flat, with the same axes: 0 along the
// handle, 1 across the strings, 2 through them. Its moments of inertia are
// summed from point masses along the handle, the throat, the frame and the
// strings. The state is the angular momentum in the book's own frame
// and a quaternion turning the book's frame into the world's. Torque-free
// Euler equations, integrated with fourth-order Runge-Kutta.
(function () {
  "use strict";

  var app = document.getElementById("bf-app");
  if (!app) return;

  var H = 2.3, W = 1.5, T = 0.35;
  var HALF = [H / 2, W / 2, T / 2];
  var BOOK_MOI = [(W * W + T * T) / 12, (H * H + T * T) / 12, (H * H + W * W) / 12];

  // The racket, in its own coordinates before centring: u along the handle
  // from the butt, v across the face. Head is an ellipse of half-axes RA, RB.
  var RA = 0.6, RB = 0.45, R_GRIP = 0.55, R_SHAFT = 1.0, R_HC = 1.25 + RA, R_THROAT = 0.9;
  var racket = (function () {
    var pts = [], i, n, th;
    function seg(u0, v0, u1, v1, mass, count) {
      for (var j = 0; j < count; j++) {
        var f = (j + 0.5) / count;
        pts.push([u0 + (u1 - u0) * f, v0 + (v1 - v0) * f, mass / count]);
      }
    }
    seg(0, 0, R_SHAFT, 0, 0.45, 60);                                 // handle
    for (var sg = -1; sg <= 1; sg += 2) {                            // throat arms
      th = Math.PI + sg * R_THROAT;
      seg(R_SHAFT, 0, R_HC + RA * Math.cos(th), RB * Math.sin(th), 0.05, 20);
    }
    for (i = 0; i < 180; i++) {                                      // frame
      th = 2 * Math.PI * (i + 0.5) / 180;
      pts.push([R_HC + RA * Math.cos(th), RB * Math.sin(th), 0.38 / 180]);
    }
    var grid = [];                                                   // strings
    for (i = 0; i < 40; i++) for (n = 0; n < 40; n++) {
      var x = -1 + (i + 0.5) / 20, y = -1 + (n + 0.5) / 20;
      if (x * x + y * y < 1) grid.push([R_HC + RA * x, RB * y]);
    }
    for (i = 0; i < grid.length; i++) pts.push([grid[i][0], grid[i][1], 0.07 / grid.length]);
    var m = 0, mu = 0;
    for (i = 0; i < pts.length; i++) { m += pts[i][2]; mu += pts[i][2] * pts[i][0]; }
    var uc = mu / m, I0 = 0, I1 = 0;
    for (i = 0; i < pts.length; i++) {
      I0 += pts[i][2] * pts[i][1] * pts[i][1];
      I1 += pts[i][2] * (pts[i][0] - uc) * (pts[i][0] - uc);
    }
    var thick = 0.0004 * m;  // a frame about 7 cm deep, so the moments are not exactly flat
    return { uc: uc, moi: [I0 + thick, I1 + thick, I0 + I1] };
  })();

  var shape = "racket", A = [0, 0, 0], EXT = [[0, 0], [0, 0], [0, 0]];
  function setShapeNumbers() {
    var moi = shape === "book" ? BOOK_MOI : racket.moi;
    A = [1 / moi[0], 1 / moi[1], 1 / moi[2]];
    EXT = shape === "book" ?
      [[-HALF[0], HALF[0]], [-HALF[1], HALF[1]], [-HALF[2], HALF[2]]] :
      [[-racket.uc, R_HC + RA - racket.uc], [-RB, RB], [-0.03, 0.03]];
  }
  setShapeNumbers();
  var AXIS_COLOR = ["#257de0", "#f47230", "#00b894"];
  var AXIS_NAME = ["long axis", "middle axis", "short axis"];
  var GLOBE_WORD = ["peak", "pass", "pit"];
  var INK = "#191919", INK2 = "#666666";
  var SPIN_RATE = 2 * Math.PI * 0.6;   // radians per second of simulated time
  var STEP = 1 / 480;                   // integration step, seconds
  var WINDOW = 12;                      // seconds shown on the chart
  var TRAIL = 5;                        // seconds of trail on the globe

  // ---- vectors and quaternions -------------------------------------------
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function unit(a) {
    var l = Math.sqrt(dot(a, a));
    return [a[0] / l, a[1] / l, a[2] / l];
  }
  function qmul(a, b) {
    return [
      a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
      a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
      a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
      a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]
    ];
  }
  function qrot(q, v) {
    var u = [q[1], q[2], q[3]];
    var t = cross(u, v);
    t = [2 * t[0], 2 * t[1], 2 * t[2]];
    var c = cross(u, t);
    return [v[0] + q[0] * t[0] + c[0], v[1] + q[0] * t[1] + c[1], v[2] + q[0] * t[2] + c[2]];
  }
  function qaxis(ax, ang) {
    var s = Math.sin(ang / 2);
    return [Math.cos(ang / 2), ax[0] * s, ax[1] * s, ax[2] * s];
  }

  // ---- the simulation -----------------------------------------------------
  function deriv(y) {
    var L = [y[0], y[1], y[2]];
    var w = [L[0] * A[0], L[1] * A[1], L[2] * A[2]];
    var dL = cross(L, w);
    var dq = qmul([y[3], y[4], y[5], y[6]], [0, w[0], w[1], w[2]]);
    return [dL[0], dL[1], dL[2], dq[0] / 2, dq[1] / 2, dq[2] / 2, dq[3] / 2];
  }
  function add(y, k, h) {
    var r = new Array(7);
    for (var i = 0; i < 7; i++) r[i] = y[i] + h * k[i];
    return r;
  }
  function rk4(y, h) {
    var k1 = deriv(y), k2 = deriv(add(y, k1, h / 2));
    var k3 = deriv(add(y, k2, h / 2)), k4 = deriv(add(y, k3, h));
    var r = new Array(7);
    for (var i = 0; i < 7; i++) r[i] = y[i] + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    var qn = Math.sqrt(r[3] * r[3] + r[4] * r[4] + r[5] * r[5] + r[6] * r[6]);
    for (i = 3; i < 7; i++) r[i] /= qn;
    return r;
  }

  var sim = { y: null, t: 0, axis: 1, flips: 0, sign: 1, history: [], paused: false, fromClick: false };

  function spinDir() {
    var L = [sim.y[0], sim.y[1], sim.y[2]];
    return unit(L);
  }

  function start(n, axis) {
    n = unit(n);
    var w = [n[0] * A[0], n[1] * A[1], n[2] * A[2]];
    var L0 = SPIN_RATE / Math.sqrt(dot(w, w));
    // Turn the book so that its spin points up the screen.
    var up = [0, 1, 0], ax = cross(n, up), s = Math.sqrt(dot(ax, ax)), c = dot(n, up), q;
    if (s < 1e-9) q = c > 0 ? [1, 0, 0, 0] : [0, 1, 0, 0];
    else q = qaxis([ax[0] / s, ax[1] / s, ax[2] / s], Math.atan2(s, c));
    // Then turn it about the vertical so the front cover faces the viewer.
    var cover = qrot(q, [0, 0, 1]), yaw = 0.6;
    if (cover[0] * cover[0] + cover[2] * cover[2] > 0.09) {
      yaw = Math.atan2(0.5, 0.87) - Math.atan2(cover[0], cover[2]);
    }
    q = qmul(qaxis(up, yaw), q);
    sim.y = [L0 * n[0], L0 * n[1], L0 * n[2], q[0], q[1], q[2], q[3]];
    sim.t = 0;
    sim.axis = axis;
    sim.fromClick = axis === null;
    sim.flips = 0;
    sim.sign = axis === null ? 0 : (n[axis] >= 0 ? 1 : -1);
    sim.history = [{ t: 0, n: n }];
    setStatus();
  }

  function startAxis(k) {
    var eps = parseFloat(wobbleSel.value);
    var a = (k + 1) % 3, b = (k + 2) % 3, n = [0, 0, 0];
    n[k] = 1; n[a] = 0.8 * eps; n[b] = 0.6 * eps;
    start(n, k);
    markButtons(k);
  }

  function advance(dt) {
    var steps = Math.max(1, Math.round(dt / STEP)), h = dt / steps;
    for (var i = 0; i < steps; i++) sim.y = rk4(sim.y, h);
    sim.t += dt;
    var n = spinDir();
    sim.history.push({ t: sim.t, n: n });
    while (sim.history.length > 2 && sim.history[0].t < sim.t - WINDOW - 0.5) sim.history.shift();
    if (sim.axis !== null) {
      var sg = n[sim.axis] >= 0 ? 1 : -1;
      if (sg !== sim.sign) { sim.sign = sg; sim.flips++; setStatus(); }
    }
  }

  // ---- controls -----------------------------------------------------------
  var bookCanvas = app.querySelector(".bf-book");
  var chartCanvas = app.querySelector(".bf-chart");
  var statusEl = app.querySelector(".bf-status");
  var wobbleSel = app.querySelector(".bf-wobble");
  var speedSel = app.querySelector(".bf-speed");
  var axesBox = app.querySelector(".bf-show-axes");
  var pauseBtn = app.querySelector(".bf-pause");
  var shapeSel = app.querySelector(".bf-shape");
  var axisButtons = document.querySelectorAll(".bf-axis-buttons [data-axis]");
  var SHAPE_LABEL = {
    racket: "A tennis racket spinning about a vertical direction, with its three axes drawn through it in blue, orange and green",
    book: "A book spinning about a vertical direction, with its three axes drawn through it in blue, orange and green"
  };

  function markButtons(k) {
    for (var i = 0; i < axisButtons.length; i++) {
      axisButtons[i].classList.toggle("is-current", parseInt(axisButtons[i].dataset.axis, 10) === k);
    }
  }

  function setStatus() {
    var text;
    if (sim.fromClick) {
      text = "Started from the point you clicked on the globe.";
    } else {
      var pct = Math.round(parseFloat(wobbleSel.value) * 1000) / 10;
      text = "Spinning about the " + AXIS_NAME[sim.axis] + ", started " + pct + "% off it. ";
      text += sim.flips === 0 ? "It has not flipped." :
        "It has flipped " + sim.flips + (sim.flips === 1 ? " time." : " times.");
    }
    if (statusEl.textContent !== text) statusEl.textContent = text;
  }

  for (var i = 0; i < axisButtons.length; i++) {
    axisButtons[i].addEventListener("click", function (e) {
      startAxis(parseInt(e.currentTarget.dataset.axis, 10));
    });
  }
  if (shapeSel) {
    shape = shapeSel.value;
    shapeSel.addEventListener("change", function () {
      shape = shapeSel.value;
      setShapeNumbers();
      buildContours();
      globe.image = null;
      bookCanvas.setAttribute("aria-label", SHAPE_LABEL[shape]);
      startAxis(sim.axis === null ? 1 : sim.axis);
    });
  }
  wobbleSel.addEventListener("change", function () {
    if (sim.axis !== null) startAxis(sim.axis);
  });
  pauseBtn.addEventListener("click", function () {
    sim.paused = !sim.paused;
    pauseBtn.textContent = sim.paused ? "Play" : "Pause";
  });

  // ---- canvas helpers -----------------------------------------------------
  var dpr = 1;
  function fit(canvas, aspect) {
    var w = canvas.clientWidth;
    var h = aspect ? Math.round(w * aspect) : canvas.clientHeight;
    dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.height = h + "px";
    }
    return { w: w, h: h };
  }
  function shade(hex, f) {
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return "rgb(" + Math.round(r * f) + "," + Math.round(g * f) + "," + Math.round(b * f) + ")";
  }

  // ---- the book -----------------------------------------------------------
  var ELEV = 0.36, CE = Math.cos(ELEV), SE = Math.sin(ELEV);
  var VIEW = [0, SE, CE];
  var LIGHT = unit([-0.35, 0.85, 0.55]);
  var COVER = "#355c8c", SPINE = "#27466e", PAGE = "#f4ecd8", PAGE_LINE = "#d6caae", GOLD = "#d8b45a";

  function drawBook() {
    var ctx = bookCanvas.getContext("2d");
    var size = fit(bookCanvas, 0.72);
    var w = size.w, h = size.h, sc = Math.min(w, h) / 3.5, cx = w / 2, cy = h / 2 + 0.05 * h;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var q = [sim.y[3], sim.y[4], sim.y[5], sim.y[6]];
    var E = [qrot(q, [1, 0, 0]), qrot(q, [0, 1, 0]), qrot(q, [0, 0, 1])];
    function world(p) {
      return [p[0] * E[0][0] + p[1] * E[1][0] + p[2] * E[2][0],
              p[0] * E[0][1] + p[1] * E[1][1] + p[2] * E[2][1],
              p[0] * E[0][2] + p[1] * E[1][2] + p[2] * E[2][2]];
    }
    function scr(wp) { return [cx + wp[0] * sc, cy - (wp[1] * CE - wp[2] * SE) * sc]; }
    function svec(wv) { return [wv[0] * sc, -(wv[1] * CE - wv[2] * SE) * sc]; }
    function poly(pts, fill) {
      ctx.beginPath();
      for (var i = 0; i < pts.length; i++) {
        var s = scr(world(pts[i]));
        if (i === 0) ctx.moveTo(s[0], s[1]); else ctx.lineTo(s[0], s[1]);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    function line(p1, p2, color, width, dash) {
      var a = scr(world(p1)), b = scr(world(p2));
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash || []);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Draw in a face's own flat coordinates: 1 unit is 0.01 of a book unit.
    function onFace(centre, right, down, fn) {
      var c = scr(world(centre)), r = svec(world(right)), d = svec(world(down));
      ctx.save();
      ctx.setTransform(dpr * r[0] / 100, dpr * r[1] / 100, dpr * d[0] / 100, dpr * d[1] / 100,
                       dpr * c[0], dpr * c[1]);
      fn();
      ctx.restore();
    }

    // The fixed direction of the spin.
    ctx.beginPath();
    ctx.moveTo(cx, cy + 1.75 * sc * CE);
    ctx.lineTo(cx, cy - 1.75 * sc * CE);
    ctx.strokeStyle = "#9a9a9a";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    var tip = cy - 1.75 * sc * CE;
    ctx.beginPath();
    ctx.moveTo(cx, tip - 9);
    ctx.lineTo(cx - 6, tip + 2);
    ctx.lineTo(cx + 6, tip + 2);
    ctx.closePath();
    ctx.fillStyle = "#9a9a9a";
    ctx.fill();
    ctx.fillStyle = INK2;
    ctx.font = "12px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("spin direction, fixed in space", cx + 10, tip - 2);

    var showAxes = axesBox.checked, front = [];
    if (showAxes) {
      for (var k = 0; k < 3; k++) {
        for (var s = -1; s <= 1; s += 2) {
          var p1 = [0, 0, 0], p2 = [0, 0, 0], edge = EXT[k][s < 0 ? 0 : 1];
          p1[k] = edge;
          p2[k] = s * Math.max(1.55, Math.abs(edge) + 0.3);
          if (s * dot(E[k], VIEW) > 0) front.push([p1, p2, AXIS_COLOR[k]]);
          else line(p1, p2, AXIS_COLOR[k], 3);
        }
      }
    }

    if (shape === "racket") drawRacket(E, world, scr, line, sc);
    for (var fk = 0; fk < 3 && shape === "book"; fk++) {
      for (var fs = -1; fs <= 1; fs += 2) {
        var nW = [fs * E[fk][0], fs * E[fk][1], fs * E[fk][2]];
        if (dot(nW, VIEW) <= 0) continue;
        var f = 0.62 + 0.38 * Math.max(0, dot(nW, LIGHT));
        var a = (fk + 1) % 3, b = (fk + 2) % 3, pts = [], signs = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
        for (var c = 0; c < 4; c++) {
          var p = [0, 0, 0];
          p[fk] = fs * HALF[fk];
          p[a] = signs[c][0] * HALF[a];
          p[b] = signs[c][1] * HALF[b];
          pts.push(p);
        }
        if (fk === 2) {
          poly(pts, shade(COVER, f));
          if (fs === 1) {
            onFace([0, 0, HALF[2]], [0, -1, 0], [-1, 0, 0], function () {
              ctx.fillStyle = shade("#f4ecd8", f);
              ctx.fillRect(-55, -85, 110, 44);
              ctx.fillStyle = shade(COVER, f);
              ctx.font = "bold 16px Georgia, serif";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText("MECHANICS", 0, -62);
              ctx.fillStyle = shade(GOLD, f);
              ctx.fillRect(-55, -28, 110, 3);
              ctx.fillRect(-55, 95, 110, 3);
            });
          }
        } else if (fk === 1 && fs === 1) {
          poly(pts, shade(SPINE, f));
          onFace([0, HALF[1], 0], [0, 0, 1], [-1, 0, 0], function () {
            ctx.fillStyle = shade(GOLD, f);
            ctx.fillRect(-17.5, -98, 35, 4);
            ctx.fillRect(-17.5, -88, 35, 2);
            ctx.fillRect(-17.5, 86, 35, 2);
            ctx.fillRect(-17.5, 94, 35, 4);
          });
        } else {
          // Page edges, with the two covers showing at either side.
          poly(pts, shade(PAGE, f));
          var along = fk === 0 ? 1 : 0, board = 0.035;
          for (var side = -1; side <= 1; side += 2) {
            var z0 = side * HALF[2], z1 = side * (HALF[2] - board), strip = [];
            var e1 = [0, 0, 0], e2 = [0, 0, 0], e3 = [0, 0, 0], e4 = [0, 0, 0];
            e1[fk] = e2[fk] = e3[fk] = e4[fk] = fs * HALF[fk];
            e1[along] = e4[along] = -HALF[along];
            e2[along] = e3[along] = HALF[along];
            e1[2] = e2[2] = z0;
            e3[2] = e4[2] = z1;
            strip.push(e1, e2, e3, e4);
            poly(strip, shade(COVER, f));
          }
          for (var j = 1; j < 7; j++) {
            var z = -HALF[2] + board + (T - 2 * board) * j / 7;
            var l1 = [0, 0, 0], l2 = [0, 0, 0];
            l1[fk] = l2[fk] = fs * HALF[fk];
            l1[along] = -HALF[along];
            l2[along] = HALF[along];
            l1[2] = l2[2] = z;
            line(l1, l2, shade(PAGE_LINE, f), 1);
          }
        }
      }
    }
    for (var fi = 0; fi < front.length; fi++) line(front[fi][0], front[fi][1], front[fi][2], 3);
  }

  // ---- the racket ---------------------------------------------------------
  var FRAME = "#2f3e4e", STRING = "#c9c2ad", GRIP = "#ece6d6";
  function drawRacket(E, world, scr, line, px) {
    var ctx = bookCanvas.getContext("2d");
    var f = 0.62 + 0.38 * Math.abs(dot(E[2], LIGHT));
    var uc = racket.uc;
    function P(u, v) { return [u - uc, v, 0]; }
    // px is pixels per racket unit, so line widths below are in racket units.
    var i, u, v, d;
    // Strings: mains along the handle direction, crosses across it.
    for (i = 1; i < 14; i++) {
      v = -RB + 2 * RB * i / 14;
      d = RA * Math.sqrt(1 - (v / RB) * (v / RB));
      line(P(R_HC - d, v), P(R_HC + d, v), shade(STRING, f), 1);
    }
    for (i = 1; i < 16; i++) {
      u = R_HC - RA + 2 * RA * i / 16;
      d = RB * Math.sqrt(1 - ((u - R_HC) / RA) * ((u - R_HC) / RA));
      line(P(u, -d), P(u, d), shade(STRING, f), 1);
    }
    // Throat and shaft.
    for (var sg = -1; sg <= 1; sg += 2) {
      var th = Math.PI + sg * R_THROAT;
      line(P(R_SHAFT, 0), P(R_HC + RA * Math.cos(th), RB * Math.sin(th)), shade(FRAME, f), 0.045 * px);
    }
    line(P(R_GRIP, 0), P(R_SHAFT + 0.02, 0), shade(FRAME, f), 0.06 * px);
    // Frame of the head.
    ctx.beginPath();
    for (i = 0; i <= 72; i++) {
      var a = 2 * Math.PI * i / 72, s0 = scr(world(P(R_HC + RA * Math.cos(a), RB * Math.sin(a))));
      if (i === 0) ctx.moveTo(s0[0], s0[1]); else ctx.lineTo(s0[0], s0[1]);
    }
    ctx.strokeStyle = shade(FRAME, f);
    ctx.lineWidth = 0.06 * px;
    ctx.lineJoin = "round";
    ctx.stroke();
    // Grip, with a dark outline and a butt cap.
    line(P(0, 0), P(R_GRIP, 0), shade(FRAME, f), 0.1 * px);
    line(P(0.015, 0), P(R_GRIP - 0.015, 0), shade(GRIP, f), 0.08 * px);
    for (i = 1; i < 6; i++) {
      u = R_GRIP * i / 6;
      line(P(u - 0.01, 0), P(u + 0.01, 0), shade("#bdb6a3", f), 0.08 * px);
    }
  }

  // ---- the chart ----------------------------------------------------------
  var hoverX = null;
  chartCanvas.addEventListener("pointermove", function (e) {
    hoverX = e.clientX - chartCanvas.getBoundingClientRect().left;
  });
  chartCanvas.addEventListener("pointerleave", function () { hoverX = null; });

  function drawChart() {
    var ctx = chartCanvas.getContext("2d");
    var size = fit(chartCanvas, 0);
    var w = size.w, h = size.h;
    var L = 30, R = 104, Tp = 10, B = 24, pw = w - L - R, ph = h - Tp - B, mid = Tp + ph / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillStyle = INK2;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    var ticks = [[1, "+1"], [0, "0"], [-1, "−1"]];
    for (var i = 0; i < 3; i++) {
      var y = mid - ticks[i][0] * ph / 2;
      ctx.strokeStyle = i === 1 ? "#cfcfcf" : "#e8e8e8";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(L, y);
      ctx.lineTo(L + pw, y);
      ctx.stroke();
      ctx.fillText(ticks[i][1], L - 6, y);
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("the last " + WINDOW + " seconds", L + pw / 2, h - 6);

    var t1 = Math.max(sim.t, WINDOW), t0 = t1 - WINDOW, hist = sim.history;
    function xOf(t) { return L + (t - t0) / WINDOW * pw; }
    ctx.save();
    ctx.beginPath();
    ctx.rect(L, 0, pw, h);
    ctx.clip();
    for (var k = 0; k < 3; k++) {
      ctx.beginPath();
      var started = false;
      for (var j = 0; j < hist.length; j++) {
        if (hist[j].t < t0 - 0.1) continue;
        var px = xOf(hist[j].t), py = mid - hist[j].n[k] * ph / 2;
        if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = AXIS_COLOR[k];
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
    ctx.restore();

    // Direct labels at the right-hand end, pushed apart so they do not overlap.
    var last = hist[hist.length - 1].n, labs = [];
    for (k = 0; k < 3; k++) labs.push({ k: k, y: mid - last[k] * ph / 2 });
    labs.sort(function (p, q) { return p.y - q.y; });
    for (i = 1; i < 3; i++) if (labs[i].y - labs[i - 1].y < 14) labs[i].y = labs[i - 1].y + 14;
    for (i = 2; i >= 0; i--) {
      if (labs[i].y > h - B) labs[i].y = h - B;
      if (i < 2 && labs[i + 1].y - labs[i].y < 14) labs[i].y = labs[i + 1].y - 14;
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "12px system-ui, sans-serif";
    var endX = xOf(hist[hist.length - 1].t);
    for (i = 0; i < 3; i++) {
      ctx.fillStyle = AXIS_COLOR[labs[i].k];
      ctx.fillRect(endX + 6, labs[i].y - 1, 8, 3);
      ctx.fillStyle = INK;
      ctx.fillText(AXIS_NAME[labs[i].k], endX + 18, labs[i].y);
    }

    if (hoverX !== null && hoverX >= L && hoverX <= L + pw) {
      var th = t0 + (hoverX - L) / pw * WINDOW, best = null;
      for (j = 0; j < hist.length; j++) {
        if (best === null || Math.abs(hist[j].t - th) < Math.abs(best.t - th)) best = hist[j];
      }
      if (best && Math.abs(best.t - th) < 0.2) {
        var bx = xOf(best.t);
        ctx.strokeStyle = "#999";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bx, Tp);
        ctx.lineTo(bx, Tp + ph);
        ctx.stroke();
        var boxW = 150, boxX = bx + 10 + boxW > L + pw ? bx - 10 - boxW : bx + 10;
        ctx.fillStyle = "rgba(255,255,255,0.95)";
        ctx.strokeStyle = "#d0d0d0";
        ctx.fillRect(boxX, Tp + 4, boxW, 58);
        ctx.strokeRect(boxX, Tp + 4, boxW, 58);
        for (k = 0; k < 3; k++) {
          var ly = Tp + 18 + k * 16;
          ctx.fillStyle = AXIS_COLOR[k];
          ctx.beginPath();
          ctx.arc(boxX + 12, ly, 4, 0, 2 * Math.PI);
          ctx.fill();
          ctx.fillStyle = INK;
          ctx.textAlign = "left";
          ctx.fillText(AXIS_NAME[k], boxX + 22, ly);
          ctx.textAlign = "right";
          ctx.fillText(best.n[k].toFixed(2), boxX + boxW - 10, ly);
        }
        ctx.textAlign = "left";
      }
    }
  }

  // ---- the globe ----------------------------------------------------------
  var globeCanvas = document.querySelector("#bf-globe-box .bf-globe");
  var globe = { yaw: -0.8, pitch: 0.5, image: null, imageKey: "" };

  function viewMatrix() {
    var cy = Math.cos(globe.yaw), sy = Math.sin(globe.yaw), cp = Math.cos(globe.pitch), sp = Math.sin(globe.pitch);
    // Rx(pitch) * Ry(yaw), rows.
    return [[cy, 0, sy], [sp * sy, cp, -sp * cy], [-cp * sy, sp, cp * cy]];
  }
  function mv(M, v) { return [dot(M[0], v), dot(M[1], v), dot(M[2], v)]; }
  function mtv(M, v) {
    return [M[0][0] * v[0] + M[1][0] * v[1] + M[2][0] * v[2],
            M[0][1] * v[0] + M[1][1] * v[1] + M[2][1] * v[2],
            M[0][2] * v[0] + M[1][2] * v[1] + M[2][2] * v[2]];
  }

  // Contours of energy at fixed angular momentum, written out exactly.
  var contours = [], separatrix = [];
  function buildContours() {
    contours.length = 0;
    separatrix.length = 0;
    var levels = [0.08, 0.25, 0.45, 0.65, 0.85], N = 160, l, sg, m, ph, curve;
    var r0 = (A[0] - A[1]) / (A[0] - A[2]), r2 = (A[1] - A[2]) / (A[0] - A[2]);
    for (l = 0; l < levels.length; l++) {
      for (sg = -1; sg <= 1; sg += 2) {
        var around0 = [], around2 = [];
        for (m = 0; m <= N; m++) {
          ph = 2 * Math.PI * m / N;
          var n1 = Math.sqrt(levels[l]) * Math.cos(ph), n2 = Math.sqrt(levels[l] * r0) * Math.sin(ph);
          around0.push([sg * Math.sqrt(Math.max(0, 1 - n1 * n1 - n2 * n2)), n1, n2]);
          var p0 = Math.sqrt(levels[l] * r2) * Math.cos(ph), p1 = Math.sqrt(levels[l]) * Math.sin(ph);
          around2.push([p0, p1, sg * Math.sqrt(Math.max(0, 1 - p0 * p0 - p1 * p1))]);
        }
        contours.push(around0, around2);
      }
    }
    var kk = Math.sqrt((A[1] - A[2]) / (A[0] - A[1]));
    for (sg = -1; sg <= 1; sg += 2) {
      var mvec = unit([sg * kk, 0, 1]);
      curve = [];
      for (m = 0; m <= 2 * N; m++) {
        ph = Math.PI * m / N;
        curve.push([Math.sin(ph) * mvec[0], Math.cos(ph), Math.sin(ph) * mvec[2]]);
      }
      separatrix.push(curve);
    }
  }
  buildContours();

  function shadedGlobe(G, M) {
    var key = shape + ":" + G + ":" + globe.yaw.toFixed(4) + ":" + globe.pitch.toFixed(4);
    if (globe.image && globe.imageKey === key) return globe.image;
    var off = document.createElement("canvas");
    off.width = off.height = G;
    var octx = off.getContext("2d"), img = octx.createImageData(G, G), d = img.data;
    var lo = [168, 178, 188], hi = [251, 251, 248], eMin = A[2], eMax = A[0];
    for (var j = 0; j < G; j++) {
      for (var i = 0; i < G; i++) {
        var x = (i + 0.5) / G * 2 - 1, y = 1 - (j + 0.5) / G * 2, r2 = x * x + y * y, o = 4 * (j * G + i);
        if (r2 > 1) { d[o + 3] = 0; continue; }
        var z = Math.sqrt(1 - r2), n = mtv(M, [x, y, z]);
        var e = n[0] * n[0] * A[0] + n[1] * n[1] * A[1] + n[2] * n[2] * A[2];
        var f = (e - eMin) / (eMax - eMin), limb = 0.84 + 0.16 * z;
        d[o] = (lo[0] + (hi[0] - lo[0]) * f) * limb;
        d[o + 1] = (lo[1] + (hi[1] - lo[1]) * f) * limb;
        d[o + 2] = (lo[2] + (hi[2] - lo[2]) * f) * limb;
        d[o + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    globe.image = off;
    globe.imageKey = key;
    return off;
  }

  function drawGlobe() {
    if (!globeCanvas) return;
    var ctx = globeCanvas.getContext("2d");
    var size = fit(globeCanvas, 1);
    var w = size.w, h = size.h, R = Math.min(w, h) / 2 - 34, gx = w / 2, gy = h / 2;
    var M = viewMatrix();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(shadedGlobe(Math.round(2 * R * Math.min(dpr, 1.5)), M), gx - R, gy - R, 2 * R, 2 * R);
    ctx.beginPath();
    ctx.arc(gx, gy, R, 0, 2 * Math.PI);
    ctx.strokeStyle = "#b5b5b5";
    ctx.lineWidth = 1;
    ctx.stroke();

    function path(curve, color, width, dash) {
      ctx.beginPath();
      var down = false;
      for (var i = 0; i < curve.length; i++) {
        var p = mv(M, curve[i]);
        if (p[2] < 0) { down = false; continue; }
        var X = gx + p[0] * R, Y = gy - p[1] * R;
        if (!down) { ctx.moveTo(X, Y); down = true; } else ctx.lineTo(X, Y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash || []);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (var c = 0; c < contours.length; c++) path(contours[c], "rgba(25,25,25,0.32)", 1.2);
    for (c = 0; c < separatrix.length; c++) path(separatrix[c], "#444444", 2, [6, 4]);

    // The six places where the ground is flat.
    ctx.font = "12px system-ui, sans-serif";
    ctx.textBaseline = "middle";
    for (var k = 0; k < 3; k++) {
      for (var s = -1; s <= 1; s += 2) {
        var e = [0, 0, 0];
        e[k] = s;
        var p = mv(M, e);
        if (p[2] < 0.05) continue;
        var X = gx + p[0] * R, Y = gy - p[1] * R;
        ctx.beginPath();
        ctx.arc(X, Y, 6, 0, 2 * Math.PI);
        ctx.fillStyle = AXIS_COLOR[k];
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
        // Labels sit outside a marker near the middle of the disc and inside
        // one near its left or right edge, so that none runs off the canvas.
        var dx = p[0], dy = -p[1], dl = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / dl, uy = dy / dl;
        var lx, ly = Y + uy * 14;
        if (Math.abs(p[0]) > 0.45) {
          lx = X - ux * 12;
          ly = Y - 14;
          ctx.textAlign = ux > 0 ? "right" : "left";
        } else {
          lx = X + ux * 14;
          ctx.textAlign = ux > 0.3 ? "left" : (ux < -0.3 ? "right" : "center");
        }
        var label = GLOBE_WORD[k] + " (" + AXIS_NAME[k] + ")";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(255,255,255,0.85)";
        ctx.strokeText(label, lx, ly);
        ctx.fillStyle = INK;
        ctx.fillText(label, lx, ly);
      }
    }

    // The book's spin, and where it has been.
    var hist = sim.history;
    ctx.beginPath();
    var penDown = false;
    for (var j = 0; j < hist.length; j++) {
      if (hist[j].t < sim.t - TRAIL) continue;
      var hp = mv(M, hist[j].n);
      if (hp[2] < 0) { penDown = false; continue; }
      if (!penDown) { ctx.moveTo(gx + hp[0] * R, gy - hp[1] * R); penDown = true; }
      else ctx.lineTo(gx + hp[0] * R, gy - hp[1] * R);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    var cur = mv(M, hist[hist.length - 1].n);
    ctx.beginPath();
    ctx.arc(gx + cur[0] * R, gy - cur[1] * R, 5, 0, 2 * Math.PI);
    if (cur[2] >= 0) {
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = "#888";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  if (globeCanvas) {
    var drag = null;
    globeCanvas.addEventListener("pointerdown", function (e) {
      drag = { x: e.clientX, y: e.clientY, moved: 0 };
      globeCanvas.setPointerCapture(e.pointerId);
    });
    globeCanvas.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.x = e.clientX;
      drag.y = e.clientY;
      globe.yaw += dx * 0.01;
      globe.pitch = Math.max(-1.5, Math.min(1.5, globe.pitch + dy * 0.01));
    });
    globeCanvas.addEventListener("pointerup", function (e) {
      if (drag && drag.moved < 5) {
        var rect = globeCanvas.getBoundingClientRect();
        var w = rect.width, R = Math.min(w, rect.height) / 2 - 34;
        var x = (e.clientX - rect.left - w / 2) / R, y = -(e.clientY - rect.top - rect.height / 2) / R;
        if (x * x + y * y < 1) {
          start(mtv(viewMatrix(), [x, y, Math.sqrt(1 - x * x - y * y)]), null);
          markButtons(-1);
        }
      }
      drag = null;
    });
  }

  // ---- the loop -----------------------------------------------------------
  var lastFrame = null;
  function frame(now) {
    if (lastFrame !== null && !sim.paused) {
      var dt = Math.min(0.05, (now - lastFrame) / 1000) * parseFloat(speedSel.value);
      advance(dt);
    }
    lastFrame = now;
    drawBook();
    drawChart();
    drawGlobe();
    requestAnimationFrame(frame);
  }

  startAxis(1);
  // ?t=seconds in the address starts the page that far into the spin.
  var skip = parseFloat(new URLSearchParams(window.location.search).get("t"));
  if (skip > 0) for (var s0 = 0; s0 < skip * 60; s0++) advance(1 / 60);
  drawBook();
  drawChart();
  drawGlobe();
  requestAnimationFrame(frame);
})();

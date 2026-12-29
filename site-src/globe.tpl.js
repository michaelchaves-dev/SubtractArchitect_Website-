/* Subtract Architect Studios: two-axis dot globe. Canvas 2D, no libraries.
   Colors come from CSS custom properties on the canvas (--g-land, --g-grid, --g-arc, --g-node, --g-glow, --g-rim). */
(function(){
  var cv = document.getElementById('globe');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var MASKS = __MASKS__;
  var small = Math.min(screen.width, screen.height) < 600 || (navigator.hardwareConcurrency || 8) <= 4;
  var N = small ? 4200 : 9000, bits = atob(MASKS[N]);
  var land = [], i, k = Math.PI * (1 + Math.sqrt(5)), TAU = Math.PI * 2;
  for (i = 0; i < N; i++) {
    if (!((bits.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1)) continue;
    var phi = Math.acos(1 - 2 * (i + .5) / N), th = (k * (i + .5)) % TAU - Math.PI;
    var lat = Math.PI / 2 - phi;
    land.push(Math.cos(lat) * Math.sin(th), Math.sin(lat), Math.cos(lat) * Math.cos(th));
  }
  function vec(la, lo){ la *= Math.PI / 180; lo *= Math.PI / 180; return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; }
  var HOME = vec(43.21, -71.54); // Concord, New Hampshire
  var NODES = [[40.71,-74.01],[43.65,-79.38],[37.77,-122.42],[51.51,-.13],[50.11,8.68],[38.72,-9.14],[-23.55,-46.63],[25.2,55.27],[19.08,72.88],[1.35,103.82],[35.68,139.69],[-33.87,151.21],[6.52,3.38],[47.61,-122.33],[19.43,-99.13]].map(function(p){ return vec(p[0], p[1]); });
  var GRID = [];
  (function(){
    var s, a, b, line, S = 72;
    [-60, -30, 0, 30, 60].forEach(function(la){ line = []; for (s = 0; s <= S; s++) line.push(vec(la, -180 + 360 * s / S)); GRID.push(line); });
    for (b = 0; b < 180; b += 30) { line = []; for (s = 0; s <= S; s++) { a = -180 + 360 * s / S; line.push(a <= 0 ? vec(a + 90, b) : vec(90 - a, b + 180)); } GRID.push(line); }
  })();

  var css, C = {};
  function readColors(){
    css = getComputedStyle(cv);
    ['land','grid','arc','node','glow','rim','body'].forEach(function(n){ C[n] = css.getPropertyValue('--g-' + n).trim() || '#fff'; });
  }
  var W = 0, H = 0, R = 0, cx = 0, cy = 0, dpr = 1;
  function size(){
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var r = cv.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    R = Math.min(W, H) * .4; cx = W / 2; cy = H / 2;
  }

  var yaw = 71.54 * Math.PI / 180, pitch = .42;
  var BASE_Y = .11, BASE_P = .045, vy = BASE_Y, vp = BASE_P; // radians per second on each axis
  var sy, cyw, sp, cp;
  function rot(v, o){
    var x = v[0] * cyw + v[2] * sy, z = -v[0] * sy + v[2] * cyw, y = v[1];
    o[0] = x; o[1] = y * cp - z * sp; o[2] = y * sp + z * cp; return o;
  }

  var arcs = [], clock = 0, nextArc = 0;
  function slerp(a, b, t, h, o){
    var d = Math.acos(Math.max(-1, Math.min(1, a[0]*b[0] + a[1]*b[1] + a[2]*b[2]))), s = Math.sin(d) || 1;
    var wa = Math.sin((1 - t) * d) / s, wb = Math.sin(t * d) / s, lift = 1 + h * Math.sin(Math.PI * t);
    o[0] = (a[0] * wa + b[0] * wb) * lift; o[1] = (a[1] * wa + b[1] * wb) * lift; o[2] = (a[2] * wa + b[2] * wb) * lift; return o;
  }
  function spawn(t){
    var a = Math.random() < .6 ? HOME : NODES[(Math.random() * NODES.length) | 0];
    var b = NODES[(Math.random() * NODES.length) | 0];
    if (a === b) return;
    var d = Math.acos(a[0]*b[0] + a[1]*b[1] + a[2]*b[2]);
    arcs.push({ a: a, b: b, h: .06 + .22 * d / Math.PI, t0: t, life: 4.2 + Math.random() * 1.6 });
  }

  var tmp = [0,0,0], tmp2 = [0,0,0];
  function draw(){
    sy = Math.sin(yaw); cyw = Math.cos(yaw); sp = Math.sin(pitch); cp = Math.cos(pitch);
    ctx.clearRect(0, 0, W, H);
    var g = ctx.createRadialGradient(cx, cy, R * .85, cx, cy, R * 1.32);
    g.addColorStop(0, C.glow); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.32, 0, TAU); ctx.fill();
    var bg = ctx.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R);
    bg.addColorStop(0, C.body); bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();

    // graticule: front and back halves
    var front = new Path2D(), back = new Path2D();
    GRID.forEach(function(line){
      var prev = null, pz = 0;
      line.forEach(function(v){
        rot(v, tmp);
        var x = cx + tmp[0] * R, y = cy - tmp[1] * R;
        if (prev) { var p = (tmp[2] + pz) > 0 ? front : back; p.moveTo(prev[0], prev[1]); p.lineTo(x, y); }
        prev = [x, y]; pz = tmp[2];
      });
    });
    ctx.strokeStyle = C.grid; ctx.lineWidth = Math.max(1, dpr * .7);
    ctx.globalAlpha = .18; ctx.stroke(back);
    ctx.globalAlpha = .55; ctx.stroke(front);

    // land dots in depth buckets
    var buckets = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
    var base = R * (small ? .0092 : .0068);
    for (var j = 0; j < land.length; j += 3) {
      tmp2[0] = land[j]; tmp2[1] = land[j + 1]; tmp2[2] = land[j + 2];
      rot(tmp2, tmp);
      var z = tmp[2], x = cx + tmp[0] * R, y = cy - tmp[1] * R;
      var bk = z < 0 ? 0 : z < .35 ? 1 : z < .7 ? 2 : 3;
      var r = bk === 0 ? base * .6 : base * (.6 + .4 * z);
      buckets[bk].moveTo(x + r, y); buckets[bk].arc(x, y, r, 0, TAU);
    }
    ctx.fillStyle = C.land;
    [.13, .45, .75, 1].forEach(function(a, n){ ctx.globalAlpha = a; ctx.fill(buckets[n]); });

    // rim
    ctx.globalAlpha = .55; ctx.strokeStyle = C.rim; ctx.lineWidth = Math.max(1, dpr);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();

    // arcs
    ctx.lineCap = 'round';
    arcs = arcs.filter(function(a){ return clock - a.t0 < a.life; });
    arcs.forEach(function(a){
      var age = clock - a.t0, grow = Math.min(1, age / 1.5), fade = Math.min(1, (a.life - age) / .9);
      var S = 40, n = Math.max(2, Math.ceil(S * grow)), pts = [];
      for (var s = 0; s <= n; s++) { slerp(a.a, a.b, Math.min(grow, s / S), a.h, tmp2); rot(tmp2, tmp); pts.push([cx + tmp[0] * R, cy - tmp[1] * R, tmp[2]]); }
      for (s = 1; s < pts.length; s++) {
        var vis = (pts[s][2] + pts[s - 1][2]) > -.15;
        ctx.globalAlpha = fade * (vis ? .9 : .15) * (.35 + .65 * s / pts.length);
        ctx.strokeStyle = C.arc; ctx.lineWidth = dpr * 1.4;
        ctx.beginPath(); ctx.moveTo(pts[s - 1][0], pts[s - 1][1]); ctx.lineTo(pts[s][0], pts[s][1]); ctx.stroke();
      }
      var head = pts[pts.length - 1];
      if (head[2] > -.15) { ctx.globalAlpha = fade; ctx.fillStyle = C.arc; ctx.beginPath(); ctx.arc(head[0], head[1], dpr * 2.4, 0, TAU); ctx.fill(); }
    });

    // nodes
    ctx.fillStyle = C.node;
    NODES.forEach(function(v){ rot(v, tmp); if (tmp[2] > .05) { ctx.globalAlpha = .4 + .6 * tmp[2]; ctx.beginPath(); ctx.arc(cx + tmp[0] * R, cy - tmp[1] * R, dpr * 2, 0, TAU); ctx.fill(); } });
    rot(HOME, tmp);
    if (tmp[2] > 0) {
      var hx = cx + tmp[0] * R, hy = cy - tmp[1] * R, pulse = (clock % 2.4) / 2.4;
      ctx.globalAlpha = 1; ctx.fillStyle = C.arc; ctx.beginPath(); ctx.arc(hx, hy, dpr * 3.2, 0, TAU); ctx.fill();
      ctx.globalAlpha = (1 - pulse) * tmp[2]; ctx.strokeStyle = C.arc; ctx.lineWidth = dpr * 1.2;
      ctx.beginPath(); ctx.arc(hx, hy, dpr * (4 + pulse * 16), 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  var running = false, visible = true, last = 0, raf = 0;
  var reduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function frame(t){
    raf = 0;
    if (!running) return;
    var dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t;
    clock += dt;
    if (!drag) {
      vy += (BASE_Y - vy) * Math.min(1, dt * 1.2); vp += (BASE_P - vp) * Math.min(1, dt * 1.2);
      yaw += vy * dt; pitch += vp * dt;
    }
    if (clock >= nextArc) { spawn(clock); nextArc = clock + .7 + Math.random() * .9; }
    draw();
    raf = requestAnimationFrame(frame);
  }
  function update(){
    var go = visible && !document.hidden && !reduce.matches;
    if (go && !running) { running = true; last = 0; if (!raf) raf = requestAnimationFrame(frame); }
    if (!go) { running = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    if (reduce.matches) { if (!arcs.length) { for (var q = 0; q < 5; q++) spawn(-2); } clock = 2; draw(); }
  }

  var drag = false, lx = 0, ly = 0, lt = 0;
  cv.addEventListener('pointerdown', function(e){
    if (e.pointerType !== 'mouse') return;
    drag = true; lx = e.clientX; ly = e.clientY; lt = performance.now();
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  });
  cv.addEventListener('pointermove', function(e){
    if (!drag) return;
    var now = performance.now(), dx = e.clientX - lx, dy = e.clientY - ly, dt = Math.max(16, now - lt) / 1000;
    yaw += dx * .006; pitch += dy * .006; vy = dx * .006 / dt; vp = dy * .006 / dt;
    lx = e.clientX; ly = e.clientY; lt = now;
    if (!running) draw();
  });
  function end(){ drag = false; }
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  readColors(); size();
  window.addEventListener('resize', function(){ size(); if (!running) draw(); });
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener && matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function(){ readColors(); });
  if (reduce.addEventListener) reduce.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function(es){ visible = es[0].isIntersecting; update(); });
    io.observe(cv);
  }
  spawn(0); spawn(0);
  draw(); update();
})();

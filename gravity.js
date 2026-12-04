// Instrumento 01 — Campo Gravitacional
(function () {
  'use strict';
  var section = document.getElementById('campo');
  var canvas = document.getElementById('gravity-canvas');
  if (!section || !canvas) return;
  var ctx2d = canvas.getContext('2d');

  var statParticles = document.getElementById('stat-particles');
  var statWells = document.getElementById('stat-wells');

  var DPR = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  var width = 0, height = 0;
  var particles = [];
  var wells = [];
  var MAX_WELLS = 5;
  var pointer = { x: 0, y: 0, active: false };
  var running = false;
  var rafId = null;

  var CYAN = [94, 234, 212];
  var WHITE = [240, 246, 255];

  function resize() {
    var rect = section.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * DPR);
    canvas.height = Math.round(height * DPR);
    ctx2d.setTransform(DPR, 0, 0, DPR, 0, 0);
    var target = Math.min(window.DERIVA.reducedMotion ? 120 : 260, Math.floor((width * height) / 9000));
    while (particles.length < target) particles.push(spawnParticle());
    if (particles.length > target) particles.length = target;
    if (statParticles) statParticles.textContent = String(particles.length);
  }

  function spawnParticle() {
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 12,
      vy: (Math.random() - 0.5) * 12
    };
  }

  function distSq(ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay;
    return dx * dx + dy * dy;
  }

  function nearestWellIndex(x, y, radius) {
    var r2 = radius * radius;
    for (var i = 0; i < wells.length; i++) {
      if (distSq(x, y, wells[i].x, wells[i].y) <= r2) return i;
    }
    return -1;
  }

  function handlePointerDown(x, y) {
    var idx = nearestWellIndex(x, y, 26);
    if (idx !== -1) {
      wells.splice(idx, 1);
    } else if (wells.length < MAX_WELLS) {
      wells.push({ x: x, y: y, born: performance.now() });
    }
    if (statWells) statWells.textContent = String(wells.length);
  }

  function toLocal(evt) {
    var rect = canvas.getBoundingClientRect();
    return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
  }

  canvas.addEventListener('pointerdown', function (evt) {
    var p = toLocal(evt);
    handlePointerDown(p.x, p.y);
  });
  canvas.addEventListener('pointermove', function (evt) {
    var p = toLocal(evt);
    pointer.x = p.x; pointer.y = p.y; pointer.active = true;
  });
  canvas.addEventListener('pointerleave', function () { pointer.active = false; });

  function step() {
    ctx2d.fillStyle = 'rgba(9, 12, 20, 0.22)';
    ctx2d.fillRect(0, 0, width, height);

    var i, p, dx, dy, d2, force, ax, ay, speed, t, r, g, b;

    for (i = 0; i < particles.length; i++) {
      p = particles[i];
      ax = 0; ay = 0;

      if (pointer.active) {
        dx = pointer.x - p.x; dy = pointer.y - p.y;
        d2 = dx * dx + dy * dy + 900;
        force = 4200 / d2;
        ax += dx * force; ay += dy * force;
      }

      for (var w = 0; w < wells.length; w++) {
        dx = wells[w].x - p.x; dy = wells[w].y - p.y;
        d2 = dx * dx + dy * dy + 400;
        force = 9000 / d2;
        ax += dx * force; ay += dy * force;
      }

      p.vx = (p.vx + ax) * 0.985;
      p.vy = (p.vy + ay) * 0.985;

      speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (speed > 420) { var k = 420 / speed; p.vx *= k; p.vy *= k; speed = 420; }

      p.x += p.vx * 0.016;
      p.y += p.vy * 0.016;

      if (p.x < -20) p.x = width + 20;
      if (p.x > width + 20) p.x = -20;
      if (p.y < -20) p.y = height + 20;
      if (p.y > height + 20) p.y = -20;

      t = Math.min(1, speed / 260);
      r = CYAN[0] + (WHITE[0] - CYAN[0]) * t;
      g = CYAN[1] + (WHITE[1] - CYAN[1]) * t;
      b = CYAN[2] + (WHITE[2] - CYAN[2]) * t;

      ctx2d.globalCompositeOperation = 'lighter';
      ctx2d.fillStyle = 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + (0.55 + t * 0.4) + ')';
      ctx2d.beginPath();
      ctx2d.arc(p.x, p.y, 1.6 + t * 1.8, 0, Math.PI * 2);
      ctx2d.fill();
    }

    ctx2d.globalCompositeOperation = 'source-over';
    var now = performance.now();
    for (var w2 = 0; w2 < wells.length; w2++) {
      var well = wells[w2];
      var age = (now - well.born) / 1000;
      var pulse = 18 + Math.sin(age * 2) * 3;
      ctx2d.strokeStyle = 'rgba(94, 234, 212, 0.55)';
      ctx2d.lineWidth = 1.4;
      ctx2d.beginPath();
      ctx2d.arc(well.x, well.y, pulse, 0, Math.PI * 2);
      ctx2d.stroke();
      ctx2d.fillStyle = 'rgba(94, 234, 212, 0.85)';
      ctx2d.beginPath();
      ctx2d.arc(well.x, well.y, 3, 0, Math.PI * 2);
      ctx2d.fill();
    }
  }

  function loop() {
    if (!running) return;
    step();
    rafId = requestAnimationFrame(loop);
  }

  window.DERIVA.onVisible(section, function (visible) {
    running = visible;
    if (running && !rafId) loop();
    if (!running && rafId) { cancelAnimationFrame(rafId); rafId = null; }
  });

  window.addEventListener('resize', function () {
    clearTimeout(window.__gravityResizeT);
    window.__gravityResizeT = setTimeout(resize, 120);
  });

  ctx2d.fillStyle = 'rgba(9, 12, 20, 1)';
  resize();
  ctx2d.fillRect(0, 0, width, height);
})();

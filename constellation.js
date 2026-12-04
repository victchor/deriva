// Instrumento 04 — Constelação de Memória
(function () {
  'use strict';
  var section = document.getElementById('memoria');
  var canvas = document.getElementById('constellation-canvas');
  if (!section || !canvas) return;
  var ctx = canvas.getContext('2d');
  var form = document.getElementById('constellation-form');
  var input = document.getElementById('constellation-input');
  var clearBtn = document.getElementById('constellation-clear');

  var STORAGE_KEY = 'deriva-constellation-v1';
  var MAX_NODES = 60;
  var LINK_LEN = 64;
  var REPEL_K = 1600;
  var SPRING_K = 0.05;
  var CENTER_K = 0.0008;
  var DAMPING = 0.90;
  var MAX_SPEED = 160;
  var SCALE = [220.00, 246.94, 261.63, 293.66, 329.63, 369.99, 392.00, 440.00, 493.88, 523.25, 587.33, 659.25];
  var VIOLET = [167, 139, 250];

  var DPR = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  var width = 0, height = 0;
  var nodes = [];
  var running = false;
  var rafId = null;
  var lastT = null;
  var activeIndex = -1;

  function hashStr(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h;
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nodes.map(function (n) { return n.text; })));
    } catch (e) { /* private mode / storage disabled: keep working without persistence */ }
  }

  function addNode(text, opts) {
    opts = opts || {};
    var freq = SCALE[hashStr(text) % SCALE.length];
    var parent = nodes.length ? nodes.length - 1 : -1;
    var baseX = parent !== -1 ? nodes[parent].x : width / 2;
    var baseY = parent !== -1 ? nodes[parent].y : height / 2;
    nodes.push({
      text: text,
      freq: freq,
      parent: parent,
      x: baseX + (Math.random() - 0.5) * 40,
      y: baseY + (Math.random() - 0.5) * 40,
      vx: (Math.random() - 0.5) * 10,
      vy: (Math.random() - 0.5) * 10,
      createdAt: performance.now()
    });
    if (nodes.length > MAX_NODES) {
      nodes.shift();
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].parent === 0) nodes[i].parent = -1;
        else if (nodes[i].parent > 0) nodes[i].parent -= 1;
      }
    }
    if (!opts.silent) window.DERIVA.playTone(freq, { type: 'triangle', duration: 1.2, gain: 0.15 });
    if (!opts.skipPersist) persist();
  }

  function restore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return;
      arr.slice(-MAX_NODES).forEach(function (t) {
        if (typeof t === 'string' && t.trim()) addNode(t.trim().slice(0, 40), { silent: true, skipPersist: true });
      });
    } catch (e) { /* ignore corrupt or unavailable storage */ }
  }

  function resize() {
    var rect = section.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * DPR);
    canvas.height = Math.round(height * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function update(dt) {
    var i, j, n, other, dx, dy, d2, f, dist, diff, fx, fy;
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      fx = 0; fy = 0;
      for (j = 0; j < nodes.length; j++) {
        if (i === j) continue;
        other = nodes[j];
        dx = n.x - other.x; dy = n.y - other.y;
        d2 = dx * dx + dy * dy + 60;
        f = REPEL_K / d2;
        fx += dx * f; fy += dy * f;
      }
      if (n.parent !== -1) {
        other = nodes[n.parent];
        dx = other.x - n.x; dy = other.y - n.y;
        dist = Math.sqrt(dx * dx + dy * dy) || 1;
        diff = (dist - LINK_LEN) * SPRING_K;
        fx += (dx / dist) * diff; fy += (dy / dist) * diff;
      }
      fx += (width / 2 - n.x) * CENTER_K;
      fy += (height / 2 - n.y) * CENTER_K;

      n.vx = (n.vx + fx) * DAMPING;
      n.vy = (n.vy + fy) * DAMPING;
      var speed = Math.sqrt(n.vx * n.vx + n.vy * n.vy);
      if (speed > MAX_SPEED) { var k = MAX_SPEED / speed; n.vx *= k; n.vy *= k; }

      n.x += n.vx * dt;
      n.y += n.vy * dt;
      n.x = Math.max(16, Math.min(width - 16, n.x));
      n.y = Math.max(16, Math.min(height - 16, n.y));
    }
  }

  function render(nowMs) {
    var bg = ctx.createRadialGradient(width / 2, height * 0.45, 0, width / 2, height * 0.45, Math.max(width, height) * 0.7);
    bg.addColorStop(0, '#141a30');
    bg.addColorStop(1, '#090c14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    if (!nodes.length) {
      ctx.fillStyle = 'rgba(167,139,250,0.55)';
      ctx.font = '13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('sua primeira estrela aparece aqui', width / 2, height / 2);
      return;
    }

    var i, n;
    ctx.lineWidth = 1;
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      if (n.parent === -1) continue;
      var p = nodes[n.parent];
      ctx.strokeStyle = 'rgba(167,139,250,0.28)';
      ctx.beginPath();
      ctx.moveTo(n.x, n.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }

    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      var age = Math.min(1, (nowMs - n.createdAt) / 500);
      var pop = 1 + (1 - age) * 1.4;
      var r = (2.2 + (i === activeIndex ? 1.4 : 0)) * pop;
      ctx.fillStyle = 'rgba(' + VIOLET.join(',') + ',' + (0.35 + age * 0.25) + ')';
      ctx.beginPath();
      ctx.arc(n.x, n.y, r * 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(238,241,251,' + (0.7 + age * 0.3) + ')';
      ctx.beginPath();
      ctx.arc(n.x, n.y, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    if (activeIndex !== -1 && nodes[activeIndex]) {
      var active = nodes[activeIndex];
      ctx.font = '600 13px Manrope, system-ui, sans-serif';
      var textW = ctx.measureText(active.text).width;
      var padX = 10, padY = 7;
      var boxW = textW + padX * 2, boxH = 26;
      var boxX = Math.max(6, Math.min(width - boxW - 6, active.x - boxW / 2));
      var boxY = active.y - boxH - 14;
      if (boxY < 6) boxY = active.y + 14;
      ctx.fillStyle = 'rgba(20,26,44,0.92)';
      ctx.strokeStyle = 'rgba(167,139,250,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(boxX, boxY, boxW, boxH, 6); else ctx.rect(boxX, boxY, boxW, boxH);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#eef1fb';
      ctx.textAlign = 'left';
      ctx.fillText(active.text, boxX + padX, boxY + boxH / 2 + 4);
    }
  }

  function findNear(x, y) {
    var best = -1, bestD = 22 * 22;
    for (var i = 0; i < nodes.length; i++) {
      var dx = nodes[i].x - x, dy = nodes[i].y - y;
      var d2 = dx * dx + dy * dy;
      if (d2 < bestD) { bestD = d2; best = i; }
    }
    return best;
  }

  function toLocal(evt) {
    var rect = canvas.getBoundingClientRect();
    return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
  }

  canvas.addEventListener('pointermove', function (evt) {
    var p = toLocal(evt);
    activeIndex = findNear(p.x, p.y);
  });
  canvas.addEventListener('pointerleave', function () { activeIndex = -1; });
  canvas.addEventListener('pointerdown', function (evt) {
    var p = toLocal(evt);
    activeIndex = findNear(p.x, p.y);
  });

  function loop(nowMs) {
    if (!running) return;
    var dt = lastT ? Math.min(0.05, (nowMs - lastT) / 1000) : 1 / 60;
    lastT = nowMs;
    update(dt);
    render(nowMs);
    rafId = requestAnimationFrame(loop);
  }

  window.DERIVA.onVisible(section, function (visible) {
    running = visible;
    if (running) { lastT = null; if (!rafId) rafId = requestAnimationFrame(loop); }
    else if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  });

  window.addEventListener('resize', function () {
    clearTimeout(window.__constellationResizeT);
    window.__constellationResizeT = setTimeout(resize, 120);
  });

  form.addEventListener('submit', function (evt) {
    evt.preventDefault();
    var val = input.value.trim().slice(0, 40);
    if (!val) return;
    window.DERIVA.ensureContext();
    addNode(val);
    input.value = '';
    input.focus();
  });

  clearBtn.addEventListener('click', function () {
    nodes = [];
    activeIndex = -1;
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
  });

  resize();
  restore();
  render(performance.now());
})();

// Instrumento 03 — Jardim Procedural
(function () {
  'use strict';
  var section = document.getElementById('jardim');
  var canvas = document.getElementById('garden-canvas');
  if (!section || !canvas) return;
  var ctx = canvas.getContext('2d');
  var timeBtn = document.getElementById('garden-toggle-time');
  var statPlants = document.getElementById('stat-plants');

  var DPR = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  var width = 0, height = 0;
  var GROUND_MARGIN = 60;
  var MAX_DEPTH = 4;
  var MAX_PLANTS = 40;
  var REDUCED = window.DERIVA.reducedMotion;

  var STEM = [98, 150, 112];
  var PALETTE = [[94, 234, 212], [244, 114, 182], [251, 191, 36], [167, 139, 250]];

  var plants = [];
  var stars = [];
  var isNight = false;
  var running = false;
  var rafId = null;

  function groundY() { return height - GROUND_MARGIN; }

  function resize() {
    var rect = section.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * DPR);
    canvas.height = Math.round(height * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    var starCount = REDUCED ? 40 : Math.floor((width * (height - GROUND_MARGIN)) / 4200);
    stars = [];
    for (var i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * (height - GROUND_MARGIN - 10),
        r: 0.5 + Math.random() * 1.3,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpRGB(a, b, t) {
    return [Math.round(lerp(a[0], b[0], t)), Math.round(lerp(a[1], b[1], t)), Math.round(lerp(a[2], b[2], t))];
  }

  function growNode(depth, lengthFull, angleOffset, delay) {
    var node = {
      lengthFull: lengthFull,
      angleOffset: angleOffset,
      depth: depth,
      delay: delay,
      duration: 240 + Math.random() * 180,
      swaySeed: Math.random() * Math.PI * 2,
      children: [],
      isTip: false
    };
    if (depth >= MAX_DEPTH || lengthFull < 7) { node.isTip = true; return node; }
    var branchCount = depth < 1 ? 2 : (Math.random() < 0.6 ? 2 : 1);
    var childDelay = delay + node.duration * 0.55;
    if (branchCount === 1) {
      node.children.push(growNode(depth + 1, lengthFull * (0.7 + Math.random() * 0.15), (Math.random() - 0.5) * 0.55, childDelay));
    } else {
      var spread = 0.3 + Math.random() * 0.28;
      node.children.push(growNode(depth + 1, lengthFull * (0.66 + Math.random() * 0.14), -spread + (Math.random() - 0.5) * 0.15, childDelay));
      node.children.push(growNode(depth + 1, lengthFull * (0.66 + Math.random() * 0.14), spread + (Math.random() - 0.5) * 0.15, childDelay));
    }
    if (!node.children.length) node.isTip = true;
    return node;
  }

  function plantSeed(x, backdateMs) {
    if (plants.length >= MAX_PLANTS) plants.shift();
    var hue = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    var root = growNode(0, 32 + Math.random() * 22, (Math.random() - 0.5) * 0.3, 0);
    plants.push({ x: x, born: performance.now() - (backdateMs || 0), hue: hue, root: root });
    if (statPlants) statPlants.textContent = String(plants.length);
  }

  function drawBloom(x, y, rgb, scale) {
    if (scale <= 0) return;
    var r = 3.4 * scale;
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 5; i++) {
      var a = (i / 5) * Math.PI * 2;
      var px = x + Math.cos(a) * r * 1.1;
      var py = y + Math.sin(a) * r * 1.1;
      ctx.fillStyle = 'rgba(' + rgb.join(',') + ',0.72)';
      ctx.beginPath();
      ctx.arc(px, py, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,250,240,0.92)';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawNode(node, x0, y0, cumAngle, plant, nowMs) {
    var age = nowMs - plant.born - node.delay;
    if (age <= 0) return;
    var progress = Math.min(1, age / node.duration);
    var eased = 1 - Math.pow(1 - progress, 3);
    var sway = REDUCED ? 0 : Math.sin(nowMs / 1000 * 0.9 + node.swaySeed + node.depth * 0.4) * (0.04 + node.depth * 0.018);
    var angle = cumAngle + node.angleOffset + sway;
    var len = node.lengthFull * eased;
    var x1 = x0 + Math.sin(angle) * len;
    var y1 = y0 - Math.cos(angle) * len;

    var rgb = lerpRGB(STEM, plant.hue, Math.min(0.75, node.depth / MAX_DEPTH * 0.8));
    ctx.strokeStyle = 'rgba(' + rgb.join(',') + ',0.92)';
    ctx.lineWidth = Math.max(1, (5 - node.depth) * 0.85);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    if (node.isTip && progress > 0.82) {
      drawBloom(x1, y1, plant.hue, Math.min(1, (progress - 0.82) / 0.18));
    }

    for (var i = 0; i < node.children.length; i++) {
      drawNode(node.children[i], x1, y1, angle, plant, nowMs);
    }
  }

  function render(nowMs) {
    var sky = ctx.createLinearGradient(0, 0, 0, height);
    if (isNight) { sky.addColorStop(0, '#050810'); sky.addColorStop(1, '#0c1424'); }
    else { sky.addColorStop(0, '#101a30'); sky.addColorStop(1, '#1d2d48'); }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    if (isNight) {
      for (var s = 0; s < stars.length; s++) {
        var st = stars[s];
        var tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(nowMs / 1000 * 1.3 + st.phase));
        ctx.fillStyle = 'rgba(230,238,255,' + (tw * 0.85).toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    var gY = groundY();
    ctx.fillStyle = isNight ? '#070b14' : '#0c1526';
    ctx.fillRect(0, gY, width, height - gY);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, gY);
    ctx.lineTo(width, gY);
    ctx.stroke();

    for (var p = 0; p < plants.length; p++) {
      var plant = plants[p];
      drawNode(plant.root, plant.x, gY, 0, plant, nowMs);
    }
  }

  function loop(nowMs) {
    if (!running) return;
    render(nowMs);
    rafId = requestAnimationFrame(loop);
  }

  function toLocal(evt) {
    var rect = canvas.getBoundingClientRect();
    return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
  }

  canvas.addEventListener('pointerdown', function (evt) {
    var p = toLocal(evt);
    plantSeed(Math.max(12, Math.min(width - 12, p.x)));
  });

  timeBtn.addEventListener('click', function () {
    isNight = !isNight;
    timeBtn.textContent = isNight ? 'Alternar para dia' : 'Alternar para noite';
  });

  window.DERIVA.onVisible(section, function (visible) {
    running = visible;
    if (running && !rafId) rafId = requestAnimationFrame(loop);
    if (!running && rafId) { cancelAnimationFrame(rafId); rafId = null; }
  });

  window.addEventListener('resize', function () {
    clearTimeout(window.__gardenResizeT);
    window.__gardenResizeT = setTimeout(resize, 120);
  });

  resize();
  plantSeed(width * 0.28, 4000);
  plantSeed(width * 0.52, 4000);
  plantSeed(width * 0.72, 4000);
  render(performance.now());
})();

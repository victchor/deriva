// Shared audio engine + dock navigation for Deriva.
(function () {
  'use strict';

  var REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var ctx = null;
  var master = null;
  var enabled = false;

  function ensureContext() {
    if (!ctx) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
      } catch (e) {
        ctx = null;
      }
    }
    return ctx;
  }

  function playTone(freq, opts) {
    opts = opts || {};
    if (!enabled || !ctx || ctx.state !== 'running') return;
    try {
      var type = opts.type || 'sine';
      var dur = opts.duration || 0.35;
      var gainAmt = opts.gain != null ? opts.gain : 0.22;
      var delay = opts.delay || 0;
      var t0 = ctx.currentTime + delay;

      var osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);

      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gainAmt, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch (e) { /* audio glitches should never break the page */ }
  }

  var toggleBtn = document.getElementById('sound-toggle');
  var onIcon = toggleBtn.querySelector('.icon-sound-on');
  var offIcon = toggleBtn.querySelector('.icon-sound-off');
  var label = toggleBtn.querySelector('.sound-label');

  function setEnabled(next) {
    enabled = next;
    toggleBtn.classList.toggle('is-on', enabled);
    toggleBtn.setAttribute('aria-pressed', String(enabled));
    onIcon.hidden = enabled ? true : false;
    offIcon.hidden = enabled ? false : true;
    label.textContent = enabled ? 'Som ligado' : 'Ativar som';
  }
  setEnabled(false);

  toggleBtn.addEventListener('click', function () {
    ensureContext();
    if (!ctx) { setEnabled(false); return; }
    if (!enabled) {
      ctx.resume().then(function () { setEnabled(true); }).catch(function () { setEnabled(false); });
    } else {
      ctx.suspend().then(function () { setEnabled(false); }).catch(function () {});
    }
  });

  window.DERIVA = {
    get enabled() { return enabled; },
    reducedMotion: REDUCED_MOTION,
    ensureContext: ensureContext,
    playTone: playTone,
    getContext: function () { return ctx; },
    onVisible: function (el, cb) {
      if (!('IntersectionObserver' in window)) { cb(true); return function () {}; }
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) { cb(entry.isIntersecting); });
      }, { threshold: 0.08 });
      io.observe(el);
      return function () { io.disconnect(); };
    }
  };

  // Dock scroll-spy
  var dots = Array.prototype.slice.call(document.querySelectorAll('.dock-dot'));
  var sections = dots.map(function (d) { return document.getElementById(d.dataset.section); });

  if ('IntersectionObserver' in window && dots.length) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var idx = sections.indexOf(entry.target);
        if (idx === -1) return;
        dots.forEach(function (d) { d.classList.remove('is-active'); });
        dots[idx].classList.add('is-active');
      });
    }, { threshold: 0.5 });
    sections.forEach(function (s) { if (s) observer.observe(s); });
  }
})();

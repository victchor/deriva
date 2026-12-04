// Instrumento 02 — Sequenciador de Pulsos
(function () {
  'use strict';
  var grid = document.getElementById('synth-grid');
  if (!grid) return;

  var playBtn = document.getElementById('synth-play');
  var playIcon = playBtn.querySelector('.icon-play');
  var pauseIcon = playBtn.querySelector('.icon-pause');
  var playLabel = document.getElementById('synth-play-label');
  var tempoInput = document.getElementById('synth-tempo');
  var tempoValue = document.getElementById('synth-tempo-value');
  var randomBtn = document.getElementById('synth-random');
  var clearBtn = document.getElementById('synth-clear');

  var STEPS = 8;
  // Top row = highest pitch. A-minor pentatonic across ~1.5 oitavas.
  var NOTES = [
    { name: 'Lá4', freq: 440.00 },
    { name: 'Sol4', freq: 392.00 },
    { name: 'Mi4', freq: 329.63 },
    { name: 'Ré4', freq: 293.66 },
    { name: 'Dó4', freq: 261.63 },
    { name: 'Lá3', freq: 220.00 }
  ];
  var ROWS = NOTES.length;
  var MAGENTA = [244, 114, 182];
  var CYAN = [94, 234, 212];

  var state = [];
  for (var r = 0; r < ROWS; r++) { state.push(new Array(STEPS).fill(false)); }
  var DEFAULT_PATTERN = [5, 4, 3, 2, 1, 0, 2, 4]; // row index lit per column
  DEFAULT_PATTERN.forEach(function (row, col) { state[row][col] = true; });

  var cellEls = [];
  for (var row = 0; row < ROWS; row++) {
    var t = row / (ROWS - 1);
    var color = 'rgb(' +
      Math.round(MAGENTA[0] + (CYAN[0] - MAGENTA[0]) * t) + ',' +
      Math.round(MAGENTA[1] + (CYAN[1] - MAGENTA[1]) * t) + ',' +
      Math.round(MAGENTA[2] + (CYAN[2] - MAGENTA[2]) * t) + ')';
    cellEls.push([]);
    for (var col = 0; col < STEPS; col++) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'synth-cell';
      btn.style.setProperty('--note-color', color);
      btn.setAttribute('aria-pressed', state[row][col] ? 'true' : 'false');
      btn.setAttribute('aria-label', NOTES[row].name + ', passo ' + (col + 1));
      if (state[row][col]) btn.classList.add('is-on');
      (function (r2, c2, freq) {
        btn.addEventListener('click', function () {
          state[r2][c2] = !state[r2][c2];
          btn.classList.toggle('is-on', state[r2][c2]);
          btn.setAttribute('aria-pressed', state[r2][c2] ? 'true' : 'false');
          if (state[r2][c2]) window.DERIVA.playTone(freq, { type: 'triangle', duration: 0.4, gain: 0.2 });
        });
      })(row, col, NOTES[row].freq);
      grid.appendChild(btn);
      cellEls[row].push(btn);
    }
  }

  var playing = false;
  var currentStep = 0;
  var bpm = parseInt(tempoInput.value, 10) || 112;
  var lastStepTime = 0;
  var rafId = null;

  function stepIntervalMs() { return 60000 / bpm; }

  function clearPlayhead() {
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < STEPS; c++) cellEls[r][c].classList.remove('is-playhead');
    }
  }

  function advanceStep() {
    clearPlayhead();
    for (var r = 0; r < ROWS; r++) {
      cellEls[r][currentStep].classList.add('is-playhead');
      if (state[r][currentStep]) {
        window.DERIVA.playTone(NOTES[r].freq, { type: 'sine', duration: 0.5, gain: 0.18 });
      }
    }
    currentStep = (currentStep + 1) % STEPS;
  }

  function tick(now) {
    if (!playing) return;
    if (now - lastStepTime >= stepIntervalMs()) {
      lastStepTime += stepIntervalMs();
      if (now - lastStepTime > stepIntervalMs()) lastStepTime = now;
      advanceStep();
    }
    rafId = requestAnimationFrame(tick);
  }

  function setPlaying(next) {
    playing = next;
    playBtn.setAttribute('aria-pressed', String(playing));
    playIcon.hidden = playing;
    pauseIcon.hidden = !playing;
    playLabel.textContent = playing ? 'Pausar' : 'Tocar';
    if (playing) {
      window.DERIVA.ensureContext();
      lastStepTime = performance.now();
      currentStep = 0;
      rafId = requestAnimationFrame(tick);
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
      clearPlayhead();
    }
  }

  playBtn.addEventListener('click', function () { setPlaying(!playing); });

  tempoInput.addEventListener('input', function () {
    bpm = parseInt(tempoInput.value, 10) || 112;
    tempoValue.textContent = String(bpm);
  });

  randomBtn.addEventListener('click', function () {
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < STEPS; c++) {
        state[r][c] = Math.random() < 0.22;
        cellEls[r][c].classList.toggle('is-on', state[r][c]);
        cellEls[r][c].setAttribute('aria-pressed', state[r][c] ? 'true' : 'false');
      }
    }
  });

  clearBtn.addEventListener('click', function () {
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < STEPS; c++) {
        state[r][c] = false;
        cellEls[r][c].classList.remove('is-on');
        cellEls[r][c].setAttribute('aria-pressed', 'false');
      }
    }
  });
})();

// Timer configuration
const CONFIG = {
  focus: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
  roundsBeforeLongBreak: 4
};

// State
const STATE = {
  phase: 'focus',        // 'focus' | 'shortBreak' | 'longBreak'
  status: 'idle',        // 'idle' | 'running' | 'paused' | 'finished'
  timeLeft: CONFIG.focus,
  totalTime: CONFIG.focus,
  round: 1,
  completedRounds: 0
};

// DOM elements
const els = {
  timerText: document.getElementById('timerText'),
  phaseLabel: document.getElementById('phaseLabel'),
  roundInfo: document.getElementById('roundInfo'),
  btnStart: document.getElementById('btnStart'),
  btnPause: document.getElementById('btnPause'),
  btnReset: document.getElementById('btnReset'),
  btnSkip: document.getElementById('btnSkip'),
  btnPin: document.getElementById('btnPin'),
  btnMinimize: document.getElementById('btnMinimize'),
  btnClose: document.getElementById('btnClose'),
  ringProgress: document.getElementById('ringProgress'),
  roundDots: document.getElementById('roundDots')
};

let intervalId = null;
let isPinned = true;

// ─── Audio ────────────────────────────────────────────
function playBeep(freq, duration, type = 'sine') {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  } catch (_) { /* audio not available */ }
}

function playPhaseCompleteSound() {
  playBeep(880, 0.15, 'triangle');
  setTimeout(() => playBeep(1100, 0.2, 'triangle'), 150);
  setTimeout(() => playBeep(1320, 0.3, 'triangle'), 350);
}

function playClickSound() {
  playBeep(600, 0.08, 'sine');
}

// ─── Rendering ────────────────────────────────────────
function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function renderTimer() {
  els.timerText.textContent = formatTime(STATE.timeLeft);

  // Blur when paused
  if (STATE.status === 'paused') {
    els.timerText.classList.add('blurred');
  } else {
    els.timerText.classList.remove('blurred');
  }

  // Progress ring
  const circumference = 552.92; // 2 * PI * 88
  const progress = STATE.timeLeft / STATE.totalTime;
  els.ringProgress.style.strokeDashoffset = circumference * (1 - progress);

  // Ring color
  if (STATE.phase === 'focus') {
    els.ringProgress.classList.add('focus');
    els.ringProgress.classList.remove('break');
  } else {
    els.ringProgress.classList.add('break');
    els.ringProgress.classList.remove('focus');
  }

  // Phase label
  if (STATE.status === 'idle') {
    els.phaseLabel.textContent = '准备开始';
  } else if (STATE.phase === 'focus') {
    els.phaseLabel.textContent = '专注中...';
  } else if (STATE.phase === 'shortBreak') {
    els.phaseLabel.textContent = '短休息';
  } else if (STATE.phase === 'longBreak') {
    els.phaseLabel.textContent = '长休息';
  }

  // Round info
  els.roundInfo.textContent = `第 ${STATE.round} / ${CONFIG.roundsBeforeLongBreak} 轮`;

  // Start button
  if (STATE.status === 'running') {
    els.btnStart.textContent = '⏸ 暂停';
    els.btnStart.classList.add('running');
  } else if (STATE.status === 'paused') {
    els.btnStart.textContent = '▶ 继续';
    els.btnStart.classList.remove('running');
  } else {
    els.btnStart.textContent = STATE.phase === 'focus' ? '🍅 开始专注' : '☕ 开始休息';
    els.btnStart.classList.remove('running');
  }

  // Pause button
  els.btnPause.disabled = STATE.status !== 'running';
  els.btnPause.style.opacity = STATE.status === 'running' ? '1' : '0.4';

  // Round dots
  updateDots();
}

function updateDots() {
  const dots = els.roundDots.querySelectorAll('.dot');
  dots.forEach((dot, i) => {
    dot.classList.remove('active', 'done');
    if (i < STATE.completedRounds) {
      dot.classList.add('done');
    }
    if (i === STATE.round - 1 && STATE.completedRounds < i + 1) {
      dot.classList.add('active');
    }
  });
}

// ─── Timer logic ──────────────────────────────────────
function tick() {
  if (STATE.status !== 'running') return;

  STATE.timeLeft--;

  if (STATE.timeLeft <= 0) {
    onPhaseComplete();
  }

  renderTimer();
  notifyMain();
}

function startTimer() {
  if (STATE.status === 'idle' || STATE.status === 'finished') {
    STATE.timeLeft = STATE.totalTime;
  }
  STATE.status = 'running';
  playClickSound();

  if (intervalId) clearInterval(intervalId);
  intervalId = setInterval(tick, 1000);
  renderTimer();
  notifyMain();
}

function pauseTimer() {
  STATE.status = 'paused';
  playClickSound();
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
  renderTimer();
  notifyMain();
}

function resetTimer() {
  STATE.status = 'idle';
  STATE.phase = 'focus';
  STATE.timeLeft = CONFIG.focus;
  STATE.totalTime = CONFIG.focus;
  STATE.round = 1;
  STATE.completedRounds = 0;

  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
  renderTimer();
  notifyMain();
}

function skipPhase() {
  playClickSound();
  onPhaseComplete(true);
}

function onPhaseComplete(skipped = false) {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }

  const wasFocus = STATE.phase === 'focus';

  if (wasFocus) {
    STATE.completedRounds++;
    if (STATE.completedRounds >= CONFIG.roundsBeforeLongBreak) {
      STATE.phase = 'longBreak';
      STATE.totalTime = CONFIG.longBreak;
      STATE.completedRounds = 0;
    } else {
      STATE.phase = 'shortBreak';
      STATE.totalTime = CONFIG.shortBreak;
    }
    STATE.round = STATE.completedRounds + 1;
    if (STATE.round > CONFIG.roundsBeforeLongBreak) {
      STATE.round = 1;
    }
  } else {
    // Break ended, start next focus
    STATE.phase = 'focus';
    STATE.totalTime = CONFIG.focus;
  }

  STATE.timeLeft = STATE.totalTime;
  STATE.status = 'finished';

  playPhaseCompleteSound();
  renderTimer();
  notifyMain();

  // Send notification event
  const nextPhase = STATE.phase;
  window.electronAPI.sendPhaseComplete({
    phase: wasFocus ? 'focus' : 'break',
    nextPhase: nextPhase
  });

  // Auto-start next phase after 2 seconds
  setTimeout(() => {
    if (STATE.status === 'finished') {
      startTimer();
    }
  }, 2000);
}

function notifyMain() {
  window.electronAPI.sendTimerUpdate({
    timeLeft: STATE.timeLeft,
    state: STATE.status,
    phase: STATE.phase,
    round: STATE.round
  });
}

// ─── Event handlers ───────────────────────────────────
els.btnStart.addEventListener('click', () => {
  if (STATE.status === 'running') {
    pauseTimer();
  } else {
    startTimer();
  }
});

els.btnPause.addEventListener('click', () => {
  if (STATE.status === 'running') {
    pauseTimer();
  }
});

els.btnReset.addEventListener('click', resetTimer);
els.btnSkip.addEventListener('click', skipPhase);

// Pin / always-on-top
els.btnPin.addEventListener('click', () => {
  isPinned = !isPinned;
  els.btnPin.style.opacity = isPinned ? '1' : '0.4';
  window.electronAPI.sendAlwaysOnTop(isPinned);
});

// Minimize
els.btnMinimize.addEventListener('click', () => {
  window.electronAPI.sendTimerUpdate({
    timeLeft: STATE.timeLeft,
    state: STATE.status,
    phase: STATE.phase,
    round: STATE.round
  });
  // Send minimize via IPC
  window.close(); // This will trigger close event in main, hiding to tray
});

// Close
els.btnClose.addEventListener('click', () => {
  window.electronAPI.sendTimerUpdate({
    timeLeft: 0,
    state: 'quit',
    phase: STATE.phase,
    round: STATE.round
  });
});

// Tray actions
window.electronAPI.onTrayAction((action) => {
  switch (action) {
    case 'start':
      if (STATE.status !== 'running') startTimer();
      break;
    case 'pause':
      if (STATE.status === 'running') pauseTimer();
      break;
    case 'reset':
      resetTimer();
      break;
    case 'skip':
      skipPhase();
      break;
  }
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    if (STATE.status === 'running') {
      pauseTimer();
    } else {
      startTimer();
    }
  } else if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) {
    resetTimer();
  } else if (e.code === 'KeyS' && !e.ctrlKey && !e.metaKey) {
    skipPhase();
  }
});

// ─── Init ─────────────────────────────────────────────
renderTimer();
notifyMain();

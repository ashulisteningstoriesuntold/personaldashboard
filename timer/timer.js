(() => {
  'use strict';

  const KEY = 'deep-work-timer';
  const MOST = 5; // most sparkles you can choose for a day
  const MAX = 240; // longest block, in minutes
  const MINUTE = 60000;
  const MODES = {
    focus: { serif: 'Deep Work', script: 'block', step: 5 },
    short: { serif: 'Breather', script: 'take a', step: 1 },
    long: { serif: 'Cat Nap', script: 'a nice long', step: 5 },
  };
  const $ = (id) => document.getElementById(id);

  const state = {
    mode: 'focus',
    lengths: { focus: 25, short: 5, long: 15 }, // minutes
    total: 25 * MINUTE, // length of the current block
    left: 25 * MINUTE,  // time left while stopped
    endAt: null,        // clock time it finishes at while running
    day: '',
    done: 0,            // deep work blocks finished today
    goal: 3,            // sparkles chosen for the day
    sound: true,
  };

  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && MODES[saved.mode]) Object.assign(state, saved);
    if (!(state.goal >= 1 && state.goal <= MOST)) state.goal = 3;
  } catch { /* nothing saved, or storage is blocked */ }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage is blocked */ }
  }

  function checkDay() {
    const today = new Date().toDateString();
    if (state.day === today) return false;
    state.day = today;
    state.done = 0;
    return true;
  }

  const running = () => state.endAt !== null;
  const timeLeft = () => (running() ? Math.max(0, state.endAt - Date.now()) : state.left);
  const started = () => running() || state.left !== state.total;

  // ---------- Actions ----------
  function setMode(mode) {
    state.mode = mode;
    state.endAt = null;
    state.total = state.left = state.lengths[mode] * MINUTE;
    save();
    render();
  }

  function finish(quietly) {
    checkDay();
    const wasFocus = state.mode === 'focus';
    if (wasFocus) state.done += 1;
    const lastOne = state.done === state.goal; // all the day's sparkles lit earns the cat nap
    setMode(!wasFocus ? 'focus' : lastOne ? 'long' : 'short');
    $('announce').textContent = !wasFocus ? 'Break over. Ready for deep work?'
      : lastOne ? 'That is all your deep work for today. Time for a cat nap.' : 'Deep work block done. Time for a break.';
    if (!quietly && state.sound) chime();
  }

  function toggle() {
    if (running()) {
      state.left = timeLeft();
      state.endAt = null;
    } else {
      state.endAt = Date.now() + state.left;
      wakeAudio();
    }
    save();
    render();
  }

  function setLength(minutes) {
    state.lengths[state.mode] = Math.min(MAX, Math.max(1, minutes));
    setMode(state.mode);
  }

  // Before a block starts, + and − set its usual length.
  // Once it has started, they stretch or shorten just this one.
  function nudge(direction) {
    const { step } = MODES[state.mode];
    if (!started()) {
      const now = state.lengths[state.mode];
      setLength(direction > 0 ? Math.floor(now / step) * step + step : Math.ceil(now / step) * step - step);
      return;
    }
    const left = timeLeft();
    const goal = Math.min(MAX * MINUTE, Math.max(MINUTE, left + direction * step * MINUTE));
    const change = direction > 0 ? Math.max(0, goal - left) : Math.min(0, goal - left);
    state.total += change;
    if (running()) state.endAt += change;
    else state.left += change;
    save();
    render();
  }

  // ---------- Typing a time ----------
  function openEdit() {
    $('edit').value = state.lengths[state.mode];
    $('clock').hidden = true;
    $('edit').hidden = false;
    $('edit').focus();
    $('edit').select();
  }
  function closeEdit(keep) {
    if ($('edit').hidden) return;
    const minutes = parseInt($('edit').value, 10);
    $('edit').hidden = true;
    $('clock').hidden = false;
    if (keep && minutes > 0 && minutes !== state.lengths[state.mode]) setLength(minutes);
  }

  // ---------- Sound ----------
  let audio = null;
  function wakeAudio() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio = audio || new Audio();
    if (audio.state === 'suspended') audio.resume();
  }
  function chime() {
    wakeAudio();
    if (!audio) return;
    [659.25, 830.61, 987.77, 1318.51].forEach((pitch, i) => {
      const at = audio.currentTime + 0.05 + i * 0.18;
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.type = 'sine';
      tone.frequency.value = pitch;
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.exponentialRampToValueAtTime(0.2, at + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 1.2);
      tone.connect(volume).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 1.3);
    });
  }

  // ---------- The yarn and the cat ----------
  const pupils = [...document.querySelectorAll('.pupil')];
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let cursor = null; // null when the cursor is outside the widget
  let ball = null;   // where the middle of the yarn is now
  let turn = 0;
  let frame = 0;

  function goal() {
    const size = $('yarn').getBoundingClientRect();
    const radius = $('yarn').clientWidth / 2 || size.width / 2;
    // Sit just below and beside the cursor, so buttons stay readable.
    if (cursor) return { x: cursor.x + radius * 1.1, y: cursor.y + radius * 1.2, radius };
    const cat = $('cat').getBoundingClientRect();
    return { x: cat.left + cat.width / 2, y: cat.top + cat.width * (64 / 332) - radius, radius };
  }

  function drawYarn(radius) {
    $('yarn').style.transform = `translate(${ball.x - radius}px, ${ball.y - radius}px) rotate(${turn}rad)`;
    const cat = $('cat').getBoundingClientRect();
    const scale = cat.width / 332; // the drawing is 332 units wide and starts at x = 34
    pupils.forEach((pupil) => {
      const dx = ball.x - (cat.left + (Number(pupil.dataset.x) - 34) * scale);
      const dy = ball.y - (cat.top + 146 * scale);
      const distance = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, distance / (40 * scale));
      pupil.style.transform = `translate(${(dx / distance) * 13 * reach}px, ${(dy / distance) * 9 * reach}px)`;
    });
  }

  function roll() {
    frame = 0;
    const to = goal();
    const dx = to.x - ball.x;
    const dy = to.y - ball.y;
    const arrived = still.matches || Math.hypot(dx, dy) < 0.5;
    const ease = arrived ? 1 : 0.16;
    ball.x += dx * ease;
    ball.y += dy * ease;
    if (!still.matches) turn += (dx * ease) / to.radius;
    drawYarn(to.radius);
    if (!arrived) chase();
  }
  function chase() {
    if (!frame) frame = requestAnimationFrame(roll);
  }
  function settle() {
    const to = goal();
    ball = { x: to.x, y: to.y };
    drawYarn(to.radius);
  }

  // ---------- Drawing ----------
  const SPARKLE = '<svg viewBox="0 0 24 24"><path d="M12 0C12.8 8 16 11.2 24 12C16 12.8 12.8 16 12 24C11.2 16 8 12.8 0 12C8 11.2 11.2 8 12 0Z"/></svg>';
  $('picker').innerHTML = Array.from({ length: MOST }, (_, i) => `<button type="button" aria-label="${i + 1}">${SPARKLE}</button>`).join('');
  let shown = '';

  function renderTime() {
    const left = timeLeft();
    const seconds = Math.ceil(left / 1000);
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    const text = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    if (text !== shown) {
      shown = text;
      $('clock').innerHTML = [...text].map((c) => `<span${c === ':' ? ' class="colon"' : ''}>${c}</span>`).join('');
      $('clock').classList.toggle('long', text.length > 5);
      $('clock').setAttribute('aria-label', `${m} minutes ${s} seconds left${running() ? '' : '. Change the minutes'}`);
      document.title = started() ? `${text} ${MODES[state.mode].serif}` : 'Deep Work';
    }

  }

  function render() {
    document.body.dataset.mode = state.mode;
    $('title-serif').textContent = MODES[state.mode].serif;
    $('title-script').textContent = MODES[state.mode].script;
    $('start').textContent = running() ? 'Pause' : started() ? 'Resume' : 'Start';
    $('clock').disabled = running();
    $('sound').setAttribute('aria-pressed', String(state.sound));
    $('sound').title = state.sound ? 'Chime is on' : 'Chime is off';
    document.querySelectorAll('[data-set-mode]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.setMode === state.mode));
    });

    document.body.toggleAttribute('data-running', running());

    if ($('sparkles').children.length !== state.goal) {
      $('sparkles').innerHTML = SPARKLE.repeat(state.goal);
      $('sparkles').style.setProperty('--size', Math.min(20, 88 / state.goal - 3));
    }
    [...$('sparkles').children].forEach((el, i) => el.classList.toggle('on', i < state.done));
    [...$('picker').children].forEach((el, i) => {
      el.classList.toggle('on', i < state.goal);
      el.setAttribute('aria-pressed', String(i + 1 === state.goal));
    });
    $('today-word').textContent = state.done >= state.goal ? 'all done today' : 'today’s sparkles';
    const count = `${state.done} of ${state.goal} deep work ${state.goal === 1 ? 'block' : 'blocks'} done today`;
    $('caption').textContent = state.done > state.goal ? `${state.done} blocks done` : `${state.done} of ${state.goal} blocks done`;
    $('sparkles').title = `${count}. Tap to choose how many`;
    $('sparkles').setAttribute('aria-label', $('sparkles').title);
    shown = '';
    renderTime();
  }

  // ---------- Wiring ----------
  document.querySelectorAll('[data-set-mode]').forEach((b) => {
    b.addEventListener('click', () => setMode(b.dataset.setMode));
  });
  $('start').addEventListener('click', toggle);
  $('reset').addEventListener('click', () => setMode(state.mode));
  $('skip').addEventListener('click', () => setMode(state.mode === 'focus' ? 'short' : 'focus'));
  $('less').addEventListener('click', () => nudge(-1));
  $('more').addEventListener('click', () => nudge(1));
  $('sound').addEventListener('click', () => { state.sound = !state.sound; save(); render(); });

  function pick(open) {
    $('picker').hidden = !open;
    $('sparkles').hidden = open;
    if (open) $('caption').textContent = 'How many blocks today?';
    else render();
    (open ? $('picker').children[state.goal - 1] : $('sparkles')).focus();
  }
  $('sparkles').addEventListener('click', () => pick(true));
  [...$('picker').children].forEach((b, i) => {
    b.addEventListener('click', () => { state.goal = i + 1; save(); render(); pick(false); });
  });
  $('picker').addEventListener('keydown', (e) => { if (e.key === 'Escape') pick(false); });

  $('clock').addEventListener('click', openEdit);
  $('edit').addEventListener('input', () => { $('edit').value = $('edit').value.replace(/\D/g, ''); });
  $('edit').addEventListener('blur', () => closeEdit(true));
  $('edit').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    closeEdit(e.key === 'Enter');
    $('clock').focus();
  });

  ['pointermove', 'pointerdown'].forEach((type) => {
    document.addEventListener(type, (e) => { cursor = { x: e.clientX, y: e.clientY }; chase(); });
  });
  document.documentElement.addEventListener('pointerleave', () => { cursor = null; chase(); });
  window.addEventListener('resize', settle);
  window.addEventListener('load', settle);

  function tick() {
    if (running() && timeLeft() === 0) finish(false);
    else if (checkDay()) { save(); render(); }
    else if (running()) renderTime();
  }

  checkDay();
  // The block ran out while the page was closed.
  if (running() && timeLeft() === 0) finish(true);
  render();
  settle();
  setInterval(tick, 250);
  document.addEventListener('visibilitychange', tick);
})();

/* Zap It! — screens, scanner input and the round loop.
 * Each round is a deep-sea rescue: every right answer pops a bubble and frees a sea creature. */
(function () {
  'use strict';

  const Q = window.Questions;
  const Sound = window.Sound;
  const sfx = Sound.sfx;

  const W = 1920, H = 1080;
  const ROUND = 10;                 // questions in a round
  const SETTLE_MS = 700;            // scans are ignored while new targets fly in
  const READ_MS = 3000;             // with no voice: time to take in the question before the answers come up
  const GAP_MS = 1200;              // with a voice: the pause between the spoken question and the answers
  const AFTER_SPEECH_MS = 800;      // the clock starts this long after the answers are up, or have been named
  const SPEECH_LIMIT_MS = 9000;     // if the browser never says the speech ended, start the clock anyway
  const MAX_ASKS = 3;               // a missed question comes back at most this many times in a round
  const SCAN_GAP_MS = 120;          // a pause this long ends a scan that has no Enter key
  // 'auto' leaves the youngest level untimed: a clock helps fluency only once the answers are secure.
  const TIMER_MODES = ['auto', 'on', 'fast', 'off'];
  const TIMER_FACTOR = { auto: 1, on: 1, fast: 0.65, off: 1 };
  const timed = (level) => settings.timer !== 'off' && (settings.timer !== 'auto' || level > 0);
  // How much the answer bubbles move. It is a setting, not part of the level, so that a harder level
  // tests knowledge and not aim. 'auto' keeps them still for the youngest.
  const MOTION_MODES = ['auto', 'still', 'lively'];
  const sway = (level) => (settings.motion === 'still' ? 0 : settings.motion === 'lively' ? 16 : level > 0 ? 8 : 0);
  const COLOURS = ['#ff4f8b', '#ff8a3d', '#8f5bff', '#19b866', '#1e9bff', '#f5443b', '#00b3a4'];
  // Plain, specific praise. Inflated praise does least for the children who most need encouraging.
  const PRAISE = ['Yes!', 'You got it!', 'That’s right!', 'Creature rescued!'];
  const PRAISE_RETRY = ['You tried again and got it!', 'You kept going and got it!'];
  const CREATURES = ['🐢', '🐙', '🐠', '🐡', '🦀', '🐬', '🐳', '🦈', '🦑', '🐟', '🦐', '🐧', '🐋', '🐚'];

  const stage = document.getElementById('stage');
  const screen = document.getElementById('screen');
  const sky = document.getElementById('sky');
  const toastEl = document.getElementById('toast');

  const store = {
    get(k, d) { try { const v = localStorage.getItem('zapit.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('zapit.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };

  const TILE_DEFAULT = 232, TILE_MIN = 110, TILE_MAX = 280;   // side of a bubble's QR tile, in stage pixels
  const settings = { timer: store.get('timer', 'normal'), muted: store.get('muted', false), tile: store.get('tile', TILE_DEFAULT),
    motion: store.get('motion', 'auto') };
  function setTile(px) {
    settings.tile = Math.max(TILE_MIN, Math.min(TILE_MAX, Math.round(Number(px) || TILE_DEFAULT)));
    store.set('tile', settings.tile);
    stage.style.setProperty('--tile', settings.tile + 'px');
  }
  if (!TIMER_MODES.includes(settings.timer)) settings.timer = 'auto';
  if (!MOTION_MODES.includes(settings.motion)) settings.motion = 'auto';
  Sound.muted = settings.muted;
  setTile(settings.tile);

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => arr.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- timers that die with the screen ----------
  let timers = [];
  const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

  // ---------- fit the stage to the screen ----------
  function fit() {
    const s = Math.min(window.innerWidth / W, window.innerHeight / H);
    stage.style.transform = 'translate(-50%, -50%) scale(' + s + ')';
  }
  window.addEventListener('resize', fit);
  fit();

  // ---------- QR codes ----------
  const qrCache = {};
  function qr(code) {
    if (qrCache[code]) return qrCache[code];
    const q = window.qrcode(0, 'M');
    q.addData(code, 'Alphanumeric');
    q.make();
    const n = q.getModuleCount();
    const quiet = 3;                // the white tile around it adds the rest of the quiet zone
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (q.isDark(r, c)) d += 'M' + (c + quiet) + ' ' + (r + quiet) + 'h1v1h-1z';
      }
    }
    const size = n + quiet * 2;
    qrCache[code] = '<svg class="qr" viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges" aria-hidden="true">'
      + '<rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
    return qrCache[code];
  }

  // ---------- confetti ----------
  const fx = document.getElementById('fx').getContext('2d');
  let bits = [];
  let fxRunning = false;
  function burst(x, y, count, power) {
    for (let i = 0; i < count; i++) {
      const a = rnd(0, Math.PI * 2), v = rnd(0.3, 1) * (power || 16);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, r: rnd(8, 20), spin: rnd(-0.3, 0.3),
        rot: rnd(0, 6), life: rnd(50, 95), colour: pick(COLOURS.concat(['#ffd23f', '#ffffff'])), star: Math.random() < 0.35 });
    }
    if (!fxRunning) { fxRunning = true; requestAnimationFrame(drawFx); }
  }
  function drawFx() {
    fx.clearRect(0, 0, W, H);
    bits = bits.filter((b) => b.life > 0 && b.y < H + 40 && b.y > -40);
    for (const b of bits) {
      b.x += b.vx; b.y += b.vy; b.vy += b.star ? 0.45 : -0.12; b.vx *= 0.97; b.vy *= b.star ? 1 : 0.97; b.rot += b.spin; b.life--;
      fx.save();
      fx.translate(b.x, b.y);
      fx.rotate(b.rot);
      fx.globalAlpha = Math.min(1, b.life / 20);
      fx.fillStyle = b.colour;
      if (b.star) {
        fx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rad = i % 2 ? b.r * 0.45 : b.r;
          fx.lineTo(Math.cos(i * Math.PI / 5) * rad, Math.sin(i * Math.PI / 5) * rad);
        }
        fx.fill();
      } else {
        fx.globalAlpha *= 0.55;
        fx.beginPath();
        fx.arc(0, 0, b.r * 0.8, 0, Math.PI * 2);
        fx.fill();
        fx.lineWidth = 3;
        fx.strokeStyle = '#ffffff';
        fx.stroke();
      }
      fx.restore();
    }
    if (bits.length) requestAnimationFrame(drawFx);
    else { fxRunning = false; fx.clearRect(0, 0, W, H); }
  }

  // ---------- scenery ----------
  // Each game is a zone of the sea, with its own swimmers.
  const SCENES = {
    menu: ['🐠', '🐢', '🐟', '🐙', '🐬', '🐡'],
    numbers: ['🐟', '🐠', '🐬', '🐟', '🐢', '🐠'],       // sunlight zone
    maths: ['🐠', '🐡', '🦀', '🐠', '🦐', '🐡'],         // coral reef
    letters: ['🐢', '🐟', '🐧', '🐟', '🐢', '🐠'],       // kelp forest
    phonics: ['🦑', '🐙', '🐟', '🦈', '🐙', '🐟'],       // twilight zone
    reading: ['🐋', '🦑', '🐳', '🐙', '🐋', '🦈'],       // midnight zone
    mix: ['🐬', '🐳', '🐢', '🦈', '🐠', '🐙'],           // open ocean
  };
  const SEABED = ['🌿', '🐚', '🌱', '🌿', '🦀', '🌿', '🌱', '🐚', '🌿'];
  let sceneNow = '';
  function setScene(name) {
    if (name === sceneNow) return;
    sceneNow = name;
    stage.className = 'theme-' + name;
    let html = '<div class="rays"></div>';
    // Fish emoji face left, so the ones that swim right are flipped.
    html += SCENES[name].map((e, i) => {
      const right = i % 2 === 0;
      return '<span class="drift' + (right ? '' : ' back') + '" style="top:' + (40 + i * 150 + rnd(-30, 30)).toFixed(0) + 'px;font-size:'
        + rnd(70, 130).toFixed(0) + 'px;animation-duration:' + rnd(40, 80).toFixed(0) + 's;animation-delay:-' + rnd(0, 80).toFixed(0)
        + 's"><i' + (right ? ' class="flip"' : '') + '>' + e + '</i></span>';
    }).join('');
    for (let i = 0; i < 16; i++) {
      const size = rnd(14, 46).toFixed(0);
      html += '<span class="bubble" style="left:' + rnd(20, W - 60).toFixed(0) + 'px;width:' + size + 'px;height:' + size
        + 'px;animation-duration:' + rnd(9, 20).toFixed(1) + 's;animation-delay:-' + rnd(0, 20).toFixed(1) + 's"></span>';
    }
    html += '<div class="ground"></div>' + SEABED.map((e, i) =>
      '<span class="weed" style="left:' + (40 + i * 225 + rnd(-40, 40)).toFixed(0) + 'px;font-size:' + rnd(80, 150).toFixed(0)
      + 'px;animation-delay:-' + rnd(0, 4).toFixed(1) + 's">' + e + '</span>').join('');
    sky.innerHTML = html;
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }

  // ---------- input: scanner, keyboard, mouse ----------
  // `actions` are the things that can be zapped on the current screen.
  let actions = [];
  let buffer = '';
  let bufferTimer = null;

  function runAction(i) {
    Sound.wake();
    if (actions[i]) actions[i].run(i);
  }

  function onScan(text) {
    const exact = actions.findIndex((a) => a.code === text);
    if (exact >= 0) return runAction(exact);
    // Some scanners add their own letters before or after the data.
    let best = -1;
    actions.forEach((a, i) => {
      if (text.includes(a.code) && (best < 0 || a.code.length > actions[best].code.length)) best = i;
    });
    if (best >= 0) runAction(best);
    else sfx.huh();
  }

  function flush() {
    clearTimeout(bufferTimer);
    const text = buffer.toUpperCase().replace(/[^A-Z0-9]/g, '');
    buffer = '';
    if (!text) return;
    if (text.length > 1) return onScan(text);
    Sound.wake();
    if (/[1-9]/.test(text)) return runAction(Number(text) - 1);
    if (text === 'F') return toggleFullscreen();
    if (text === 'M') {
      settings.muted = !settings.muted;
      Sound.muted = settings.muted;
      store.set('muted', settings.muted);
      toast(settings.muted ? '🔇 Sound off' : '🔊 Sound on');
      refreshHelp();
    }
    if (text === 'T') {
      settings.timer = TIMER_MODES[(TIMER_MODES.indexOf(settings.timer) + 1) % TIMER_MODES.length];
      store.set('timer', settings.timer);
      toast('⏱️ Timer: ' + settings.timer);
      refreshHelp();
    }
    if (text === 'R' && round && round.q) Sound.say(spoken(round.q));
    if (text === 'W') {
      settings.motion = MOTION_MODES[(MOTION_MODES.indexOf(settings.motion) + 1) % MOTION_MODES.length];
      store.set('motion', settings.motion);
      toast('🫧 Bubbles: ' + settings.motion);
      refreshHelp();
    }
    if (text === 'V') {
      const name = Sound.nextVoice();
      toast(name ? '🗣️ ' + name.replace(/^Microsoft |^Google | - English.*$/g, '') : '🗣️ This browser has no voices');
      if (name) Sound.say('Hello! Shall we rescue some sea creatures?');
    }
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); flush(); return; }
    if (e.key === 'Escape' || e.key === 'Backspace') { buffer = ''; showMenu(); return; }
    if (e.key.length === 1) {
      if (e.key === ' ') e.preventDefault();
      buffer += e.key;
      clearTimeout(bufferTimer);
      bufferTimer = setTimeout(flush, SCAN_GAP_MS);
    }
  });

  screen.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (el) runAction(Number(el.dataset.action));
  });

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else goFullscreen();
  }
  function goFullscreen() {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {});
    if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {});
  }

  // ---------- shared pieces ----------
  function card(i, a, cls) {
    return '<button class="card ' + (cls || '') + '" data-action="' + i + '" style="--c:' + a.colour + '">'
      + '<span class="card-text"><span class="card-icon">' + a.icon + '</span><span class="card-name">' + esc(a.name) + '</span>'
      + (a.sub ? '<span class="card-sub">' + esc(a.sub) + '</span>' : '')
      + (a.sub2 ? '<span class="card-sub2">' + esc(a.sub2) + '</span>' : '') + '</span>'
      + '<span class="tile">' + qr(a.code) + '</span><span class="key">' + (i + 1) + '</span></button>';
  }
  const helpLine = () => '<p class="help">Grown-ups’ keys: '
    + '<b>1–9</b> choose · <b>F</b> full screen · <b>M</b> sound ' + (settings.muted ? 'off' : 'on')
    + ' · <b>T</b> timer ' + settings.timer + ' · <b>W</b> wobble ' + settings.motion + ' · <b>R</b> say again · <b>V</b> voice · <b>Esc</b> menu</p>';
  function refreshHelp() {
    const el = screen.querySelector('.help');
    if (el) el.outerHTML = helpLine();
  }

  function show(html, newActions, scene) {
    clearTimers();
    cancelAnimationFrame(clockFrame);
    Sound.hush();
    stage.classList.remove('asking');
    round = scene === 'play' ? round : null;
    actions = newActions;
    screen.innerHTML = html;
  }

  // ---------- menu ----------
  function showMenu() {
    setScene('menu');
    const ids = [...Q.TOPIC_IDS, 'mix'];
    const acts = ids.map((id, i) => ({
      code: Q.codeFor(id), colour: COLOURS[i],
      icon: id === 'mix' ? '🌈' : Q.TOPICS[id].icon,
      name: id === 'mix' ? 'Mix it up' : Q.TOPICS[id].name,
      run: () => { sfx.select(); showLevels(id); },
    }));
    acts.push({ code: Q.codeFor('check'), colour: '#10246e', icon: '🎯', name: 'Scanner check', run: () => { sfx.select(); showCalibrate(); } });
    show('<div class="menu"><h1 class="logo"><span>🐙</span>Zap It!<span>🐠</span></h1>'
      + '<p class="strap">Deep sea rescue! Zap a mission</p>'
      + '<div class="grid">' + acts.slice(0, 6).map((a, i) => card(i, a)).join('') + '</div>'
      + '<div class="corner">' + card(6, acts[6], 'small') + '</div>' + helpLine() + '</div>', acts);
  }

  function showLevels(topic) {
    setScene(topic);
    const t = topic === 'mix' ? { name: 'Mix it up', icon: '🌈', notes: ['a bit of everything', 'a bit of everything', 'a bit of everything'] } : Q.TOPICS[topic];
    const acts = Q.LEVELS.map((l, i) => {
      const best = store.get(BEST + topic + '.' + i, 0);
      return {
        code: Q.codeFor('level' + (i + 1)), colour: COLOURS[[3, 4, 2][i]], icon: l.icon, name: l.name,
        sub: t.notes[i], sub2: l.ages + (best ? '  ·  best ⭐ ' + best : ''),
        run: () => { sfx.select(); goFullscreen(); startRound(topic, i); },
      };
    });
    acts.push({ code: Q.codeFor('back'), colour: '#7a86a8', icon: '↩️', name: 'Back', run: () => { sfx.select(); showMenu(); } });
    show('<div class="menu"><h1 class="title">' + t.icon + ' ' + esc(t.name) + '</h1>'
      + '<p class="strap">How deep will you dive? Zap one!</p>'
      + '<div class="row four">' + acts.map((a, i) => card(i, a, 'tall')).join('') + '</div>' + helpLine() + '</div>', acts);
  }

  // ---------- a round ----------
  const BEST = 'best2.';            // scores from before the speed star went are not comparable
  let round = null;
  let clockFrame = 0;

  function startRound(topic, level) {
    setScene(topic);
    round = { topic, level, n: 0, stars: 0, firstTime: 0, streak: 0, marks: [], recent: [], q: null, crew: shuffle(CREATURES), queue: [] };
    show('<div class="countdown"><div class="count" id="count"></div></div>', [], 'play');
    const steps = ['3', '2', '1', 'Dive!'];
    steps.forEach((s, i) => later(() => {
      const el = document.getElementById('count');
      el.textContent = s;
      el.classList.remove('boom');
      void el.offsetWidth;
      el.classList.add('boom');
      if (i < 3) sfx.count(); else sfx.go();
    }, 200 + i * 750));
    later(nextQuestion, 200 + steps.length * 750);
    Sound.say('Sea creatures need your help! Get ready to dive!');
  }

  function hud() {
    const r = round;
    const t = r.topic === 'mix' ? { name: 'Mix it up', icon: '🌈' } : Q.TOPICS[r.topic];
    let dots = '';
    for (let i = 0; i < ROUND; i++) {
      const saved = r.marks[i] === 'good' || r.marks[i] === 'ok';
      dots += '<span class="dot ' + (r.marks[i] || (i === r.n ? 'now' : '')) + '" id="dot' + i + '">' + (saved ? r.crew[i] : '') + '</span>';
    }
    return '<div class="hud"><div class="hud-left">' + t.icon + ' ' + esc(t.name) + ' <small>' + Q.LEVELS[r.level].name + '</small></div>'
      + '<div class="dots">' + dots + '</div>'
      + '<div class="hud-right"><span class="streak" id="streak">' + (r.streak > 1 ? '🔥 ' + r.streak : '') + '</span>'
      + '<span class="stars" id="stars">⭐ ' + r.stars + '</span></div></div>';
  }

  function labelSize(c) {
    if (c.emoji) return 132;
    const n = c.label.length;
    return n <= 2 ? 128 : n <= 3 ? 104 : n <= 4 ? 88 : n <= 6 ? 68 : n <= 8 ? 54 : 46;
  }

  function nextQuestion() {
    const r = round;
    if (r.n >= ROUND) return showResults();
    // A question missed earlier comes back once a few others have gone by. Seeing it again, and getting
    // it right, is what makes it stick.
    const due = r.queue.findIndex((e) => e.due <= r.n);
    const again = due >= 0;
    const q = again ? r.queue.splice(due, 1)[0].q : Q.generate(r.topic, r.level, { voice: Sound.hasVoice(), avoid: r.recent });
    if (again) {
      const right = q.choices[q.answer];
      q.choices = shuffle(q.choices);          // so the child cannot just remember where it was
      q.answer = q.choices.indexOf(right);
    }
    q.asks = (q.asks || 0) + 1;
    r.q = q;
    r.clockOn = false;
    r.answered = false;
    r.recent.push(q.key);
    r.tries = 0;
    r.open = false;
    r.gone = [];

    const n = q.choices.length;
    const colours = shuffle(COLOURS);
    const gap = n === 4 ? 460 : 580;
    const acts = q.choices.map((c, i) => ({ code: c.code, run: zap }));
    const targets = q.choices.map((c, i) => {
      const x = W / 2 + (i - (n - 1) / 2) * gap;
      return '<div class="target' + (sway(r.level) ? '' : ' still') + '" id="t' + i + '" data-action="' + i + '" style="left:' + x + 'px;top:' + (Math.max(445, 455 + (232 - settings.tile) / 2) + rnd(0, 40)).toFixed(0)
        + 'px;--c:' + colours[i] + ';--delay:' + (i * 0.09).toFixed(2) + 's;--bob:' + rnd(2.6, 3.8).toFixed(2) + 's;--sway:' + sway(r.level) + 'px">'
        + '<div class="bob"><div class="balloon"><span class="label' + (c.emoji ? ' emoji' : '') + '" style="font-size:' + labelSize(c) + 'px">' + esc(c.label) + '</span>'
        + '<span class="tile">' + qr(c.code) + '</span><span class="key">' + (i + 1) + '</span></div><div class="string"></div></div></div>';
    }).join('');

    show(hud()
      + '<div class="prompt"><div class="prompt-text">' + esc(q.text) + '</div>'
      + '<div class="prompt-visual size-' + q.size + '" id="visual">' + esc(q.visual) + '</div></div>'
      + '<div class="clock"><div class="clock-bar" id="clock"></div></div>'
      + '<div class="targets waiting" id="targets">' + targets + '</div>', acts, 'play');
    fitVisual();
    stage.classList.add('asking');             // the scenery holds still while there is a question to answer

    // The question comes first, alone. After a pause the answers float up, and only then does the clock
    // start, so neither a slow voice nor a slow reader loses thinking time.
    const live = () => round === r && r.q === q;
    const begin = () => { if (live() && !r.clockOn && !r.answered) startClock(); };
    const release = () => {
      if (!live() || r.shown) return;
      r.shown = true;
      const box = document.getElementById('targets');
      if (box) box.classList.remove('waiting');
      later(() => { if (live() && !r.answered) r.open = true; }, SETTLE_MS);
      if (q.listOptions && Sound.hasVoice()) {
        Sound.say(options(q), () => later(begin, AFTER_SPEECH_MS));
        later(begin, SPEECH_LIMIT_MS);
      } else later(begin, SETTLE_MS + AFTER_SPEECH_MS);
    };
    r.shown = false;
    Sound.say((again ? 'Let’s try this one again. ' : '') + q.say, (said) => later(release, said ? GAP_MS : READ_MS));
    later(release, SPEECH_LIMIT_MS);
    if (q.needsVoice) {
      const repeat = () => { if (r.open) Sound.say(spoken(q)); later(repeat, 9000); };
      later(repeat, 12000);
    }
  }

  /* What to say for a question. Picture options are named aloud, left to right, as emoji can be unclear. */
  function spoken(q) {
    return q.listOptions ? q.say + ' ' + options(q) : q.say;
  }

  function options(q) {
    const words = q.choices.map((c) => c.word);
    return words.slice(0, -1).join(', ') + ', or ' + words[words.length - 1] + '?';
  }

  /* Bring a question back later in the round, with two or three others in between. */
  function askAgain(q) {
    const r = round;
    const due = Math.min(r.n + 2 + Math.floor(Math.random() * 2), ROUND - 1);
    if (q.asks < MAX_ASKS && due > r.n) r.queue.push({ q, due });
  }

  /* Shrink the question until it fits its panel. */
  function fitVisual() {
    const el = document.getElementById('visual');
    let size = parseFloat(getComputedStyle(el).fontSize);
    while (size > 40 && (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight)) {
      size -= 6;
      el.style.fontSize = size + 'px';
    }
  }

  function startClock() {
    const r = round;
    const bar = document.getElementById('clock');
    const total = Q.LEVELS[r.level].seconds * TIMER_FACTOR[settings.timer] * 1000;
    r.clockOn = true;
    r.started = performance.now();
    r.total = total;
    if (!bar) return;
    if (!timed(r.level)) { bar.parentNode.classList.add('off'); return; }
    const q = r.q;
    const frame = (now) => {
      if (round !== r || r.q !== q || !r.clockOn) return;
      if (!r.open) { clockFrame = requestAnimationFrame(frame); return; }
      const left = Math.max(0, 1 - (now - r.started) / total);
      bar.style.transform = 'scaleX(' + left + ')';
      bar.style.backgroundColor = left > 0.5 ? '#19b866' : left > 0.25 ? '#ffb020' : '#f5443b';
      if (left <= 0) return timeUp();
      clockFrame = requestAnimationFrame(frame);
    };
    clockFrame = requestAnimationFrame(frame);
  }

  const centreOf = (i) => {
    const el = document.getElementById('t' + i);
    return { x: parseFloat(el.style.left), y: parseFloat(el.style.top) + (settings.tile + 268) / 2 };
  };

  function zap(i) {
    const r = round;
    if (!r || !r.open || r.gone.includes(i)) return;
    sfx.zap();
    if (i === r.q.answer) hit(i); else miss(i);
  }

  function hit(i) {
    const r = round, q = r.q;
    r.open = false;
    r.clockOn = false;
    r.answered = true;
    stage.classList.remove('asking');
    // No bonus for speed: it paid children to guess fast, and mostly measured how quickly they could aim.
    let won = 0;
    if (r.tries === 0) {
      won = 2;
      r.streak++;
      r.firstTime++;
      r.marks[r.n] = 'good';
    } else {
      won = 1;
      r.marks[r.n] = 'ok';
    }
    const firstTry = r.tries === 0;
    r.stars += won;

    const c = centreOf(i);
    burst(c.x, c.y, 70, 20);
    later(sfx.pop, 60);
    later(sfx.right, 160);
    document.getElementById('t' + i).classList.add('popped');
    rescue(c, r.n);
    q.choices.forEach((_, k) => { if (k !== i && !r.gone.includes(k)) document.getElementById('t' + k).classList.add('away'); });
    reveal('⭐'.repeat(won), 'good');
    document.getElementById('stars').textContent = '⭐ ' + r.stars;
    document.getElementById('stars').classList.add('bump');
    document.getElementById('streak').textContent = r.streak > 1 ? '🔥 ' + r.streak : '';
    Sound.say(pick(firstTry ? PRAISE : PRAISE_RETRY) + ' ' + q.revealSay);
    r.n++;
    if (!firstTry) askAgain(q);
    later(nextQuestion, firstTry ? 2800 : 3300);
  }

  /* The freed creature swims from its bubble up to its place in the row at the top. */
  function rescue(from, n) {
    const box = stage.getBoundingClientRect();
    const scale = box.width / W;
    const dot = document.getElementById('dot' + n).getBoundingClientRect();
    const to = { x: (dot.left + dot.width / 2 - box.left) / scale, y: (dot.top + dot.height / 2 - box.top) / scale };
    const el = document.createElement('span');
    el.className = 'rescued';
    el.textContent = round.crew[n];
    el.style.left = from.x + 'px';
    el.style.top = from.y + 'px';
    screen.appendChild(el);
    later(() => {
      el.style.transform = 'translate(' + (to.x - from.x) + 'px,' + (to.y - from.y) + 'px) scale(0.2)';
    }, 700);
  }

  /* A wrong bubble sinks. `clue` is true when the game took it away itself because time ran out. */
  function miss(i, clue) {
    const r = round, q = r.q;
    r.tries++;
    r.streak = 0;
    r.gone.push(i);
    sfx.wrong();
    document.getElementById('t' + i).classList.add('wrong');
    document.getElementById('streak').textContent = '';
    // With one target left there is nothing to choose, so show the answer.
    if (q.choices.length - r.gone.length <= 1) { later(() => showAnswer('It was'), 500); return false; }
    Sound.say(clue ? 'Here’s a clue. It’s not that one.' : 'Not that one. Have another go!');
    return true;
  }

  /* Running out of time costs the same as a wrong guess, no more: one wrong bubble goes and the clock
     starts again. So there is never a reason to guess in a hurry. */
  function timeUp() {
    const r = round, q = r.q;
    const wrong = q.choices.map((_, k) => k).filter((k) => k !== q.answer && !r.gone.includes(k));
    r.clockOn = false;
    if (miss(pick(wrong), true)) startClock();
  }

  function showAnswer(lead) {
    const r = round, q = r.q;
    if (!r.open) return;
    r.open = false;
    r.clockOn = false;
    r.answered = true;
    stage.classList.remove('asking');
    cancelAnimationFrame(clockFrame);
    r.streak = 0;
    r.marks[r.n] = 'missed';
    sfx.miss();
    q.choices.forEach((_, k) => {
      const el = document.getElementById('t' + k);
      if (k === q.answer) el.classList.add('answer');
      else if (!r.gone.includes(k)) el.classList.add('away');
    });
    reveal(lead, 'missed');
    document.getElementById('streak').textContent = '';
    Sound.say('It was ' + q.revealSay);
    r.n++;
    askAgain(q);
    later(nextQuestion, 4000);
  }

  function reveal(note, cls) {
    const q = round.q;
    cancelAnimationFrame(clockFrame);
    const text = screen.querySelector('.prompt-text');
    text.textContent = note;
    text.classList.add(cls);
    const v = document.getElementById('visual');
    v.style.fontSize = '';
    v.textContent = q.reveal;
    v.classList.add('revealed');
    fitVisual();
  }

  // ---------- results ----------
  function showResults() {
    const r = round;
    const key = BEST + r.topic + '.' + r.level;
    const best = store.get(key, 0);
    const isBest = r.stars > best;
    if (isBest) store.set(key, r.stars);
    const head = r.firstTime >= 9 ? 'Mission complete!' : r.firstTime >= 6 ? 'Great rescue!' : r.firstTime >= 3 ? 'Good work, crew!' : 'Good try, crew!';
    const saved = r.crew.filter((_, i) => r.marks[i] === 'good' || r.marks[i] === 'ok');
    const topic = r.topic, level = r.level;
    const acts = [
      { code: Q.codeFor('again'), colour: COLOURS[3], icon: '🔁', name: 'Dive again', run: () => { sfx.select(); startRound(topic, level); } },
      { code: Q.codeFor('games'), colour: COLOURS[4], icon: '🧭', name: 'New mission', run: () => { sfx.select(); showMenu(); } },
    ];
    if (level < Q.LEVELS.length - 1 && r.firstTime >= 8) {
      acts.splice(1, 0, { code: Q.codeFor('harder'), colour: COLOURS[2], icon: '⚓', name: 'Dive deeper', run: () => { sfx.select(); startRound(topic, level + 1); } });
    }
    show('<div class="menu results"><h1 class="title">' + head + '</h1>'
      + '<div class="score"><span class="big-stars">⭐ ' + r.stars + '</span>'
      + '<span class="score-lines"><b>' + saved.length + '</b> sea creature' + (saved.length === 1 ? '' : 's') + ' rescued · <b>' + r.firstTime
      + '</b> first time<br><span class="saved">' + saved.join(' ') + '</span>'
      + '<br>' + (isBest ? '🏆 New best score!' : 'Best so far: ⭐ ' + best) + '</span></div>'
      + '<div class="row">' + acts.map((a, i) => card(i, a, 'tall')).join('') + '</div>' + helpLine() + '</div>', acts);
    sfx.fanfare();
    Sound.say(head + ' You rescued ' + saved.length + ' sea creatures and got ' + r.stars + ' stars!');
    const bursts = 3 + Math.floor(r.firstTime / 2);
    for (let i = 0; i < bursts; i++) later(() => burst(rnd(200, W - 200), rnd(150, 500), 60, 22), i * 380);
  }

  // ---------- scanner check ----------
  // Finds the smallest code the scanner reads from where the players stand. Each step shows one
  // code, smaller than the last, and ends when a code goes unread twice.
  const CAL_START = 300, CAL_SHRINK = 0.85, CAL_FLOOR = 50, CAL_SECONDS = 12, CAL_MARGIN = 1.3;
  const CAL_SPOTS = [W / 2, 420, 1500, W / 2, 1500, 420];
  let cal = null;

  function showCalibrate() {
    setScene('menu');
    goFullscreen();
    cal = { size: CAL_START, step: 0, smallest: 0, fails: 0, serial: 0 };
    calStep(true);
  }

  function calStep(first) {
    const c = cal;
    // A fresh code every time, so a scanner that ignores repeats cannot hold things up.
    const code = Q.codeFor('cal' + String.fromCharCode(65 + (c.serial++ % 26)) + c.step);
    const size = Math.round(c.size);
    const x = first ? W / 2 : CAL_SPOTS[c.serial % CAL_SPOTS.length];
    const note = first ? 'Stand where you will play. Then zap the code to start.'
      : c.fails ? 'Missed that one. Try once more!' : 'Zap it! The codes get smaller each time.';
    show('<div class="menu"><h1 class="title">🎯 Scanner check</h1><p class="cal-note">' + note + '</p>'
      + '<p class="cal-step">' + (first ? 'Press Esc to leave' : 'Code ' + (c.step + 1) + ' · ' + size + ' px') + '</p>'
      + '<div class="clock' + (first ? ' off' : '') + '"><div class="clock-bar" id="clock"></div></div>'
      + '<button class="cal-code tile" data-action="0" style="left:' + x + 'px;width:' + size + 'px;height:' + size
      + 'px;padding:' + (size * 10 / 232).toFixed(1) + 'px">' + qr(code) + '</button>' + helpLine() + '</div>',
      [{ code, run: calHit }]);
    if (first) return;
    const started = performance.now();
    const frame = (now) => {
      const left = Math.max(0, 1 - (now - started) / (CAL_SECONDS * 1000));
      const bar = document.getElementById('clock');
      if (!bar || cal !== c) return;
      bar.style.transform = 'scaleX(' + left + ')';
      if (left <= 0) return calMiss();
      clockFrame = requestAnimationFrame(frame);
    };
    clockFrame = requestAnimationFrame(frame);
  }

  function calHit() {
    const c = cal;
    sfx.zap();
    later(sfx.right, 120);
    burst(W / 2, 330, 26, 12);   // well above the next code, so nothing drifts across it
    c.smallest = Math.round(c.size);
    c.fails = 0;
    c.step++;
    c.size *= CAL_SHRINK;
    if (c.size < CAL_FLOOR) return calDone();
    calStep(false);
  }

  function calMiss() {
    cal.fails++;
    sfx.miss();
    if (cal.fails >= 2) return calDone();
    calStep(false);
  }

  function calDone() {
    const smallest = cal.smallest;
    cal = null;
    const old = settings.tile;
    // Play with codes a bit bigger than the smallest one read: bubbles move and children aim less steadily.
    const want = Math.round(smallest * CAL_MARGIN);
    setTile(want);
    const tooFar = want > TILE_MAX;
    const acts = [
      { code: Q.codeFor('keep'), colour: COLOURS[3], icon: '👍', name: 'Use this size', run: () => { sfx.select(); showMenu(); } },
      { code: Q.codeFor('retry'), colour: COLOURS[4], icon: '🎯', name: 'Check again', run: () => { sfx.select(); showCalibrate(); } },
      { code: Q.codeFor('standard'), colour: '#7a86a8', icon: '↩️', name: 'Standard size', run: () => { sfx.select(); setTile(TILE_DEFAULT); showMenu(); } },
    ];
    show('<div class="menu results"><h1 class="title">' + (tooFar ? 'Too far away!' : 'All set!') + '</h1>'
      + '<div class="cal-result"><div class="balloon" style="--c:' + COLOURS[4] + '"><span class="label" style="font-size:128px">7</span>'
      + '<span class="tile">' + qr(Q.codeFor('7')) + '</span></div>'
      + '<span class="score-lines">Smallest code read: <b>' + smallest + ' px</b><br>Game codes are now <b>' + settings.tile + ' px</b>'
      + (old !== settings.tile ? ' (they were ' + old + ' px)' : '') + '<br>'
      + (tooFar ? 'That is the biggest they go. Stand closer or turn the TV brightness up, then check again.'
        : 'The bubble on the left shows the new size.') + '</span></div>'
      + '<div class="row">' + acts.map((a, i) => card(i, a)).join('') + '</div>' + helpLine() + '</div>', acts);
    sfx.fanfare();
  }

  // Lets the page be checked without a scanner: window.zapit.scan('BB7').
  window.zapit = { scan: onScan, get round() { return round; }, get actions() { return actions; } };

  showMenu();
})();

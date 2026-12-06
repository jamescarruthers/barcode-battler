/* Sound effects (made with Web Audio, no files) and the speaking voice. */
(function (root) {
  'use strict';

  let ctx = null;
  let muted = false;
  let voice = null;

  function audio() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /* One note: a pitch slide with a quick fade. */
  function tone(o) {
    const ac = audio();
    if (!ac || muted) return;
    const t = ac.currentTime + (o.at || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.from, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(o.vol || 0.2, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + o.dur + 0.05);
  }

  function noise(o) {
    const ac = audio();
    if (!ac || muted) return;
    const t = ac.currentTime + (o.at || 0);
    const len = Math.floor(ac.sampleRate * o.dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    const gain = ac.createGain();
    src.buffer = buf;
    gain.gain.value = o.vol || 0.2;
    src.connect(gain).connect(ac.destination);
    src.start(t);
  }

  const notes = (list, type, step, dur, vol) =>
    list.forEach((f, i) => tone({ from: f, dur: dur, at: i * step, type: type, vol: vol }));

  const sfx = {
    zap() { tone({ from: 1500, dur: 0.35, vol: 0.16 }); tone({ from: 1500, dur: 0.3, at: 0.12, vol: 0.05 }); },  // sonar ping
    pop() { noise({ dur: 0.07, vol: 0.3 }); tone({ from: 300, to: 1500, dur: 0.12, vol: 0.28 }); },
    right() { notes([660, 880, 1320], 'triangle', 0.09, 0.22, 0.22); },
    bonus() { notes([1320, 1760, 2090], 'sine', 0.06, 0.16, 0.12); },
    wrong() { tone({ from: 420, to: 300, dur: 0.22, vol: 0.14 }); },   // a plain 'not that one', not a telling-off
    miss() { notes([440, 330, 262], 'triangle', 0.16, 0.3, 0.16); },
    tick() { tone({ from: 1000, dur: 0.05, type: 'square', vol: 0.06 }); },
    select() { tone({ from: 500, to: 1000, dur: 0.12, type: 'triangle', vol: 0.2 }); },
    count() { tone({ from: 520, dur: 0.18, type: 'triangle', vol: 0.22 }); },
    go() { tone({ from: 1040, dur: 0.4, type: 'triangle', vol: 0.25 }); notes([400, 600, 900, 1300], 'sine', 0.05, 0.12, 0.1); },
    huh() { tone({ from: 240, to: 300, dur: 0.12, type: 'sine', vol: 0.12 }); },
    fanfare() { notes([523, 659, 784, 1047, 784, 1047, 1319], 'triangle', 0.13, 0.3, 0.22); },
  };

  // ----- voice -----
  // Browsers offer anything from a robotic voice to a near-human one. Score them all and take the best,
  // unless a grown-up has picked one with the V key.
  const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|pipe|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|espeak/i;
  function scoreVoice(v) {
    const lang = (v.lang || '').replace('_', '-').toLowerCase();
    if (!lang.startsWith('en')) return -Infinity;
    let n = lang === 'en-gb' ? 100 : lang === 'en-ie' || lang === 'en-au' || lang === 'en-nz' ? 50 : 30;
    if (/natural|neural/i.test(v.name)) n += 60;            // Edge's online voices: the best there are
    if (/premium|enhanced|siri/i.test(v.name)) n += 40;     // downloaded high-quality voices on Apple devices
    if (/google/i.test(v.name)) n += 25;                    // Chrome's own voices
    if (/sonia|libby|maisie|serena|kate|martha|stephanie|female/i.test(v.name)) n += 10;
    if (/compact/i.test(v.name)) n -= 20;
    if (NOVELTY.test(v.name)) n -= 150;
    return n;
  }
  function voices() {
    if (!root.speechSynthesis) return [];
    return root.speechSynthesis.getVoices().map((v) => [scoreVoice(v), v]).filter((p) => p[0] > -Infinity)   // a poor English voice still beats none
     
      .sort((a, b) => b[0] - a[0]).map((p) => p[1]);
  }
  const savedVoice = () => { try { return localStorage.getItem('zapit.voice'); } catch (e) { return null; } };
  function chooseVoice() {
    const list = voices();
    voice = list.find((v) => v.name === savedVoice()) || list[0] || null;
  }
  if (root.speechSynthesis) {
    chooseVoice();
    root.speechSynthesis.addEventListener('voiceschanged', chooseVoice);
  }
  /* Step to the next voice in the list, remember it, and return its name. */
  function nextVoice() {
    const list = voices();
    if (!list.length) return null;
    voice = list[(list.indexOf(voice) + 1) % list.length];
    try { localStorage.setItem('zapit.voice', voice.name); } catch (e) { /* private mode */ }
    return voice.name;
  }

  let sayTimer = null;
  /* Speak a line. `done` is called when it has been said, or at once if nothing can be said. */
  function say(text, done) {
    const synth = root.speechSynthesis;
    if (!synth || muted || !voice) { if (done) done(false); return; }
    clearTimeout(sayTimer);
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.92;
    u.pitch = 1;                    // shifting the pitch makes the good voices sound worse
    if (done) u.onend = () => done(true);
    // Some browsers drop a line spoken straight after a cancel, so leave a short gap.
    if (synth.speaking || synth.pending) {
      synth.cancel();
      sayTimer = setTimeout(() => synth.speak(u), 80);
    } else {
      synth.speak(u);
    }
  }
  function hush() { clearTimeout(sayTimer); if (root.speechSynthesis) root.speechSynthesis.cancel(); }

  root.Sound = {
    sfx, say, hush,
    wake: audio,
    hasVoice: () => !!voice && !muted,
    nextVoice, voices,
    get voiceName() { return voice ? voice.name : null; },
    get muted() { return muted; },
    set muted(m) { muted = !!m; if (muted) hush(); },
  };
})(window);

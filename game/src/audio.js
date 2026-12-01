// Synthesized WebAudio sound effects: no audio files, no network. Every
// sound is a few oscillators and a noise buffer shaped by a gain envelope.
// The context is created on the first user gesture; before that every call
// is a harmless no-op, so the game can run muted in a headless browser.

export function createAudio() {
  const api = {
    ctx: null,
    master: null,
    muted: false,
    musicTimer: 0,
    musicStep: 0,
  };

  function ensure() {
    if (api.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      api.ctx = new AC();
      api.master = api.ctx.createGain();
      api.master.gain.value = 0.35;
      api.master.connect(api.ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  // The browser only lets audio start after a gesture.
  api.unlock = function unlock() {
    if (!ensure()) return;
    if (api.ctx.state === 'suspended') api.ctx.resume().catch(() => {});
  };

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || api.muted) return;
    const t0 = api.ctx.currentTime;
    const osc = api.ctx.createOscillator();
    const gain = api.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(api.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (!ensure() || api.muted) return;
    const t0 = api.ctx.currentTime;
    const len = Math.max(1, Math.floor(api.ctx.sampleRate * dur));
    const buf = api.ctx.createBuffer(1, len, api.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = api.ctx.createBufferSource();
    src.buffer = buf;
    const filter = api.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = api.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(api.master);
    src.start(t0);
  }

  api.shoot = function shoot() {
    tone(880, 0.09, 'square', 0.12, 220);
  };
  api.explode = function explode(big) {
    noise(big ? 0.5 : 0.28, big ? 0.5 : 0.3, big ? 900 : 1600);
    tone(big ? 120 : 180, 0.3, 'sawtooth', 0.2, 40);
  };
  api.hit = function hit() {
    tone(140, 0.25, 'sawtooth', 0.35, 50);
    noise(0.2, 0.3, 700);
  };
  api.pickup = function pickup() {
    tone(660, 0.07, 'sine', 0.18, 990);
  };
  api.gem = function gem() {
    tone(1180, 0.06, 'sine', 0.12, 1560);
  };
  api.powerup = function powerup() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => tone(f, 0.12, 'triangle', 0.2), i * 55);
    });
  };
  api.bomb = function bomb() {
    noise(0.7, 0.5, 500);
    tone(90, 0.6, 'sine', 0.4, 30);
  };
  api.waveClear = function waveClear() {
    [392, 523, 659, 784].forEach((f, i) => {
      setTimeout(() => tone(f, 0.14, 'triangle', 0.2), i * 70);
    });
  };
  api.bossWarn = function bossWarn() {
    tone(65, 0.7, 'sawtooth', 0.35, 45);
    tone(98, 0.7, 'sawtooth', 0.25, 60);
  };
  api.gameOver = function gameOver() {
    [392, 330, 262, 196].forEach((f, i) => {
      setTimeout(() => tone(f, 0.3, 'triangle', 0.22), i * 160);
    });
  };

  // A quiet two-note bass pulse that keeps time under the action. Called
  // from the main loop with the frame delta; it schedules nothing while
  // the tab is muted or the game is not playing.
  const BASS = [55, 55, 65.4, 49];
  api.music = function music(dt, playing) {
    if (!api.ctx || api.muted || !playing) return;
    api.musicTimer += dt;
    if (api.musicTimer >= 0.42) {
      api.musicTimer -= 0.42;
      const note = BASS[api.musicStep % BASS.length];
      api.musicStep++;
      tone(note, 0.38, 'triangle', 0.07);
    }
  };

  return api;
}

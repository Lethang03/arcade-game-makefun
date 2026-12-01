// Synthesized WebAudio sound effects — no audio files, no network.
// The context is created lazily on the first user gesture; every call is a
// silent no-op until then, and while muted.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  // One oscillator blip, optionally sliding down in pitch.
  _tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  // A burst of filtered noise (explosions, impacts).
  _noise(dur, gain, cutoff) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
  }

  shoot() { this._tone(880, 0.07, 'square', 0.08, 220); }
  enemyDown() {
    this._noise(0.18, 0.22, 1200);
    this._tone(220, 0.15, 'sawtooth', 0.12, 50);
  }
  hit() {
    this._tone(140, 0.18, 'square', 0.22, 55);
    this._noise(0.15, 0.25, 800);
  }
  coin() { this._tone(1320, 0.08, 'sine', 0.14, 1760); }
  power() {
    this._tone(523, 0.1, 'sine', 0.16);
    this._tone(784, 0.14, 'sine', 0.16, 1046);
  }
  bomb() {
    this._noise(0.5, 0.3, 500);
    this._tone(90, 0.45, 'sine', 0.25, 30);
  }
  wave() {
    this._tone(392, 0.12, 'triangle', 0.16);
    this._tone(523, 0.18, 'triangle', 0.16, 659);
  }
  boss() {
    this._tone(110, 0.4, 'sawtooth', 0.2, 55);
    this._noise(0.3, 0.15, 400);
  }
  over() {
    this._tone(330, 0.3, 'triangle', 0.18, 165);
    this._tone(220, 0.5, 'triangle', 0.18, 110);
  }
}

// Sunset Strikers — audio.js
// All sound is synthesized with the Web Audio API. No audio files ship
// with the game, so it stays offline and self-contained.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.crowdGain = null;
    this.crowdNodes = null;
  }

  // Browsers only allow audio after a user gesture; call from the first
  // keydown / click and everything after it just works.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startCrowdBed();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  // A soft looped crowd murmur: filtered noise, always underneath play.
  startCrowdBed() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0.035;
    src.connect(filter).connect(this.crowdGain).connect(this.master);
    src.start();
    this.crowdNodes = { src, filter };
  }

  crowdSwell(intensity = 1) {
    if (!this.ctx || !this.crowdGain) return;
    const t = this.ctx.currentTime;
    const g = this.crowdGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0.035 + 0.22 * intensity, t + 0.12);
    g.exponentialRampToValueAtTime(0.035, t + 2.4);
  }

  tone(freq, dur, type = 'sine', vol = 0.25, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noiseBurst(dur, vol, filterFreq = 1200) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
  }

  kick(power = 1) {
    this.noiseBurst(0.09, 0.35 * power, 900);
    this.tone(140, 0.08, 'triangle', 0.2 * power, 70);
  }

  pass() {
    this.noiseBurst(0.06, 0.18, 1600);
  }

  whistle(kind = 'short') {
    // A referee whistle: two detuned square waves through a bandpass.
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const blow = (start, dur) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 2350;
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'square';
      osc2.frequency.value = 2480;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2400;
      filter.Q.value = 6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.02);
      gain.gain.setValueAtTime(0.16, start + dur - 0.05);
      gain.gain.linearRampToValueAtTime(0.0001, start + dur);
      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain).connect(this.master);
      osc.start(start);
      osc2.start(start);
      osc.stop(start + dur);
      osc2.stop(start + dur);
    };
    if (kind === 'short') blow(t, 0.35);
    else if (kind === 'goal') { blow(t, 0.3); blow(t + 0.4, 0.3); }
    else if (kind === 'fulltime') { blow(t, 0.3); blow(t + 0.35, 0.3); blow(t + 0.7, 0.9); }
    else blow(t, 0.5);
  }

  goalHorn() {
    this.tone(220, 0.9, 'sawtooth', 0.14, 330);
    this.tone(277, 0.9, 'sawtooth', 0.12, 415);
    this.crowdSwell(1);
  }

  click() {
    this.tone(660, 0.06, 'sine', 0.15);
  }
}

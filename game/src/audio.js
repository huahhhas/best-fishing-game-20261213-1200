// All sound is synthesised live with WebAudio — no audio files, no network.
// A slow pentatonic pluck loop for the lake, plus one-shot effects.

export class LakeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.step = 0;
    this.nextNote = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // A gentle echo so plucks feel like they cross water.
    this.echo = this.ctx.createDelay(1);
    this.echo.delayTime.value = 0.34;
    const fb = this.ctx.createGain(); fb.gain.value = 0.32;
    const wet = this.ctx.createGain(); wet.gain.value = 0.25;
    this.echo.connect(fb); fb.connect(this.echo);
    this.echo.connect(wet); wet.connect(this.master);
    this.nextNote = this.ctx.currentTime + 0.2;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type = "sine", vol = 0.2, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.master); g.connect(this.echo);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  noise(dur, vol, filterFreq, type = "lowpass", when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const len = Math.max(1, (dur * this.ctx.sampleRate) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = filterFreq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
  }

  // Called every frame; schedules the next pluck of the lake melody.
  update(intensity = 0) {
    if (!this.ctx || this.muted) return;
    const scale = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 3, 2];
    while (this.nextNote < this.ctx.currentTime + 0.4) {
      const wait = Math.max(0, this.nextNote - this.ctx.currentTime);
      const idx = pattern[this.step % pattern.length];
      if (this.step % 2 === 0 || intensity > 0.4) {
        this.tone(scale[idx], 1.4, "triangle", 0.07 + intensity * 0.05, wait);
      }
      if (this.step % 16 === 0) this.tone(110, 3.2, "sine", 0.06, wait);
      this.step++;
      this.nextNote += intensity > 0.4 ? 0.3 : 0.52;
    }
  }

  cast()   { this.noise(0.35, 0.12, 1800, "bandpass"); this.tone(660, 0.3, "sine", 0.05, 0, 990); }
  splash(big = false) { this.noise(big ? 0.5 : 0.3, big ? 0.3 : 0.18, 900); this.tone(320, 0.25, "sine", 0.06, 0, 140); }
  nibble() { this.tone(880, 0.09, "sine", 0.08); }
  bite()   { this.tone(1174, 0.16, "square", 0.07); this.tone(1568, 0.22, "square", 0.06, 0.09); }
  hook(perfect) {
    this.tone(perfect ? 1046 : 784, 0.18, "triangle", 0.16);
    if (perfect) { this.tone(1318, 0.24, "triangle", 0.14, 0.08); this.tone(1568, 0.3, "triangle", 0.12, 0.16); }
    this.splash(true);
  }
  reelClick() { this.noise(0.03, 0.05, 3200, "highpass"); }
  surge()  { this.tone(196, 0.4, "sawtooth", 0.06, 0, 147); }
  snap()   { this.noise(0.12, 0.3, 4000, "highpass"); this.tone(1400, 0.3, "sine", 0.12, 0, 300); }
  escape() { this.tone(523, 0.5, "triangle", 0.1, 0, 262); this.splash(); }
  caught(rarity = 0) {
    const base = [523, 659, 784, 1046, 1318];
    const n = 3 + Math.min(2, rarity);
    for (let i = 0; i < n; i++) this.tone(base[i], 0.5, "triangle", 0.14, i * 0.11);
    this.noise(0.4, 0.16, 1100);
  }
  coin()   { this.tone(1568, 0.12, "square", 0.05); this.tone(2093, 0.2, "square", 0.045, 0.07); }
  buy()    { this.coin(); this.tone(1046, 0.25, "triangle", 0.1, 0.05); }
  quest()  { [784, 988, 1174, 1568].forEach((f, i) => this.tone(f, 0.4, "triangle", 0.12, i * 0.09)); }
  ui()     { this.tone(740, 0.07, "sine", 0.05); }
  counter() { this.tone(988, 0.14, "triangle", 0.15); this.tone(1318, 0.2, "triangle", 0.13, 0.07); this.noise(0.16, 0.1, 2400, "bandpass"); }
  wrongWay() { this.tone(330, 0.22, "sawtooth", 0.06, 0, 247); }
  frenzy() { [659, 784, 988, 1174, 1568].forEach((f, i) => this.tone(f, 0.32, "triangle", 0.11, i * 0.07)); }
  treasure() { [784, 1046, 1318, 1568, 2093].forEach((f, i) => this.tone(f, 0.45, "sine", 0.12, i * 0.09)); this.coin(); }
  combo(n = 1) { const base = 784 * Math.pow(1.059, Math.min(10, n)); this.tone(base, 0.22, "triangle", 0.12); this.tone(base * 1.335, 0.3, "triangle", 0.1, 0.08); }
  grade(perfect) { if (perfect) { this.tone(1568, 0.3, "sine", 0.12); this.tone(2093, 0.4, "sine", 0.1, 0.09); } }
}

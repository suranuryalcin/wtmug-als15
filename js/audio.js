export const Audio = {
  ctx: null,
  init() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  _tone(freq, dur, type = 'sine', vol = 0.2) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start();
    o.stop(this.ctx.currentTime + dur);
  },
  playHit(strength = 0.5) {
    this._tone(400 + strength * 400, 0.08, 'square', 0.15);
  },
  playBounce(vel = 1) {
    this._tone(180, 0.05, 'sine', Math.min(0.2, vel * 0.1));
  },
  playMiss() {
    this._tone(120, 0.25, 'sawtooth', 0.15);
  },
  playScore() {
    this._tone(660, 0.1, 'sine', 0.2);
    setTimeout(() => this._tone(880, 0.15, 'sine', 0.2), 100);
  },
  playSwing() {
    this._tone(250, 0.04, 'triangle', 0.1);
  }
};
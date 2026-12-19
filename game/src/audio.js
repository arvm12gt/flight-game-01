// Synthesised sound for Emberwing Ring Run: no audio files, everything is
// built from oscillators and filtered noise once the player first interacts.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
    this.propOsc = null;
  }

  ensureStarted() {
    if (this.ctx || typeof window === 'undefined' || !window.AudioContext) return;
    const ctx = new window.AudioContext();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(ctx.destination);

    // Engine: a low sawtooth through a muffling low-pass, pitch follows RPM.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 72;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();

    // Propeller chop: a square wave an octave up, kept very quiet.
    this.propOsc = ctx.createOscillator();
    this.propOsc.type = 'square';
    this.propOsc.frequency.value = 144;
    const propGain = ctx.createGain();
    propGain.gain.value = 0.012;
    this.propOsc.connect(propGain).connect(this.master);
    this.propOsc.start();
    this.propGain = propGain;

    // Wind: looping white noise through a band-pass that opens with speed.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 600;
    this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.0;
    noise.connect(this.windFilter).connect(this.windGain).connect(this.master);
    noise.start();
  }

  update(throttle, speedKt, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 0.35 + throttle * 0.65 : 0;
    this.engineOsc.frequency.setTargetAtTime(58 + rpm * 92, t, 0.12);
    this.propOsc.frequency.setTargetAtTime(116 + rpm * 184, t, 0.12);
    this.engineGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.075 : 0, t, 0.2);
    this.windGain.gain.setTargetAtTime(flying ? Math.min(0.14, speedKt / 1600) : 0, t, 0.3);
    this.windFilter.frequency.setTargetAtTime(380 + speedKt * 4.2, t, 0.3);
  }

  tone(freq, seconds, type = 'sine', gain = 0.16, slideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(g).connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + seconds + 0.02);
  }

  gateCleared(combo) {
    const base = 660 + Math.min(combo, 8) * 55;
    this.tone(base, 0.16, 'sine', 0.18);
    setTimeout(() => this.tone(base * 1.5, 0.22, 'sine', 0.16), 70);
  }

  gateMissed() {
    this.tone(220, 0.28, 'triangle', 0.14, 164);
  }

  warning() {
    this.tone(980, 0.12, 'square', 0.05);
  }

  touchdown(smooth) {
    this.tone(smooth ? 180 : 110, 0.35, 'triangle', 0.22, 70);
    if (smooth) setTimeout(() => this.tone(880, 0.3, 'sine', 0.14), 140);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }
}

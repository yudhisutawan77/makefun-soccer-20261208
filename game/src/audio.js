// Every sound in Storm Strikers is synthesised with WebAudio — no audio files, nothing to
// download, and nothing borrowed. A kick is a filtered thump, a whistle is two square tones,
// the crowd is shaped noise, thunder is a long low rumble. The engine stays silent until the
// first user gesture unlocks it, and screenshot scenes never wake it.

export class SoundEngine {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
  }

  /** Call from a key or click handler: browsers only let audio start after a gesture. */
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.context.destination);
    } catch {
      this.context = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  now() {
    return this.context ? this.context.currentTime : 0;
  }

  /** A short burst of filtered noise: the raw material of kicks, cheers and thunder. */
  noiseBuffer(seconds) {
    const rate = this.context.sampleRate;
    const buffer = this.context.createBuffer(1, Math.floor(rate * seconds), rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  playNoise({ at = 0, seconds = 0.2, type = 'lowpass', frequency = 800, gain = 0.5, sweepTo = null }) {
    if (!this.context || this.muted) return;
    const t = this.now() + at;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer(seconds + 0.05);
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(frequency, t);
    if (sweepTo !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t + seconds);
    const amp = this.context.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    source.connect(filter).connect(amp).connect(this.master);
    source.start(t);
    source.stop(t + seconds + 0.05);
  }

  playTone({ at = 0, seconds = 0.15, type = 'sine', frequency = 440, gain = 0.3, slideTo = null }) {
    if (!this.context || this.muted) return;
    const t = this.now() + at;
    const osc = this.context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, t);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + seconds);
    const amp = this.context.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(amp).connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.05);
  }

  /** Boot on the ball: a low thump whose pitch follows the power. */
  kick(power) {
    this.playNoise({ seconds: 0.09, frequency: 320 + power * 500, gain: 0.35 + power * 0.4 });
    this.playTone({ seconds: 0.08, type: 'triangle', frequency: 150 + power * 90, slideTo: 70, gain: 0.4 });
  }

  /** A crisp pass: shorter and softer than a shot. */
  pass() {
    this.playNoise({ seconds: 0.06, frequency: 900, gain: 0.22 });
  }

  /** The referee's whistle: two blasts, the second longer. */
  whistle(blasts = 2) {
    for (let i = 0; i < blasts; i += 1) {
      const at = i * 0.28;
      this.playTone({ at, seconds: 0.22, type: 'square', frequency: 2350, gain: 0.12 });
      this.playTone({ at, seconds: 0.22, type: 'square', frequency: 2480, gain: 0.08 });
    }
  }

  /** The crowd erupts: a swell of noise that peaks, then settles into a chant. */
  cheer(big = false) {
    this.playNoise({ seconds: big ? 2.6 : 1.4, type: 'bandpass', frequency: 1000, gain: big ? 0.5 : 0.32, sweepTo: 500 });
    this.playNoise({ at: 0.1, seconds: big ? 2.2 : 1.1, type: 'highpass', frequency: 2400, gain: 0.16 });
    if (big) {
      this.playTone({ at: 0.35, seconds: 0.5, type: 'sawtooth', frequency: 392, gain: 0.05 });
      this.playTone({ at: 0.35, seconds: 0.5, type: 'sawtooth', frequency: 494, gain: 0.05 });
      this.playTone({ at: 0.9, seconds: 0.6, type: 'sawtooth', frequency: 523, gain: 0.05 });
    }
  }

  /** Thunder: a slow low rumble that rolls in after the flash. */
  thunder() {
    this.playNoise({ seconds: 2.4, frequency: 220, gain: 0.55, sweepTo: 55 });
    this.playNoise({ at: 0.15, seconds: 1.6, frequency: 120, gain: 0.4, sweepTo: 45 });
  }

  /** The electric crackle when the ball takes a charge. */
  zap() {
    this.playNoise({ seconds: 0.25, type: 'highpass', frequency: 3200, gain: 0.22 });
    this.playTone({ seconds: 0.18, type: 'sawtooth', frequency: 1800, slideTo: 300, gain: 0.1 });
  }

  /** A soft click for menus and the kickoff countdown. */
  click() {
    this.playTone({ seconds: 0.05, type: 'square', frequency: 660, gain: 0.12 });
  }
}

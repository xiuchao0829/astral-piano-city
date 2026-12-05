/**
 * 纯 Web Audio API 音乐与环境奇观音频引擎
 * 零外部音频文件依赖，支持暖心钢琴 / 梦幻八音盒 / 空灵竖琴 + 混响踏板
 */

// 14 个白键（C4 - B5）频率表
export const WHITE_KEYS = [
  { index: 0, note: 'C4', freq: 261.63, keyLabel: 'A', code: 'KeyA' },
  { index: 1, note: 'D4', freq: 293.66, keyLabel: 'S', code: 'KeyS' },
  { index: 2, note: 'E4', freq: 329.63, keyLabel: 'D', code: 'KeyD' },
  { index: 3, note: 'F4', freq: 349.23, keyLabel: 'F', code: 'KeyF' },
  { index: 4, note: 'G4', freq: 392.00, keyLabel: 'G', code: 'KeyG' },
  { index: 5, note: 'A4', freq: 440.00, keyLabel: 'H', code: 'KeyH' },
  { index: 6, note: 'B4', freq: 493.88, keyLabel: 'J', code: 'KeyJ' },
  { index: 7, note: 'C5', freq: 523.25, keyLabel: 'K', code: 'KeyK' },
  { index: 8, note: 'D5', freq: 587.33, keyLabel: 'L', code: 'KeyL' },
  { index: 9, note: 'E5', freq: 659.25, keyLabel: ';', code: 'Semicolon' },
  { index: 10, note: 'F5', freq: 698.46, keyLabel: '', code: '' },
  { index: 11, note: 'G5', freq: 783.99, keyLabel: '', code: '' },
  { index: 12, note: 'A5', freq: 880.00, keyLabel: '', code: '' },
  { index: 13, note: 'B5', freq: 987.77, keyLabel: '', code: '' }
];

// 自由模式“五声音阶防错”映射表（无论点哪个白键都落入 C 大调治愈五声音阶）
const PENTATONIC_FREQS = [
  261.63, 293.66, 329.63, 392.00, 440.00,
  523.25, 587.33, 659.25, 783.99, 880.00,
  1046.50, 1174.66, 1318.51, 1567.98
];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.dryGain = null;
    this.wetGain = null;
    this.convolver = null;

    this.instrument = 'piano'; // 纯粹三角钢琴音色
    this.softPedal = false;    // 左踏板：柔音弱音踏板
    this.reverbEnabled = true; // 右踏板：大教堂延音混响踏板
    this.pentatonicLock = false;
    this.rainEnabled = false;
    this.rainGain = null;
    this.rainSource = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 0.78;
      this.dryGain.connect(this.masterGain);

      this.wetGain = this.ctx.createGain();
      this.wetGain.gain.value = this.reverbEnabled ? 0.42 : 0.06;

      this.convolver = this.ctx.createConvolver();
      this.convolver.buffer = this._createReverbImpulse(2.4, 2.8);
      this.convolver.connect(this.wetGain);
      this.wetGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (this.rainEnabled && !this.rainSource) {
      this._startRainLoop();
    }
    return this.ctx;
  }

  _startRainLoop() {
    if (!this.ctx || this.rainSource) return;
    const rate = this.ctx.sampleRate;
    const len = rate * 3;
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.96300 * b1 + white * 0.2965164;
        b2 = 0.57000 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.06;
      }
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1150;
    bp.Q.value = 0.55;

    const g = this.ctx.createGain();
    g.gain.value = 0.0001;
    g.gain.setTargetAtTime(this.rainEnabled ? 0.22 : 0.0001, this.ctx.currentTime, 0.35);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start();
    this.rainSource = src;
    this.rainGain = g;
  }

  setRainAmbience(enabled) {
    this.rainEnabled = enabled;
    if (this.ctx) {
      if (enabled && !this.rainSource) {
        this._startRainLoop();
      } else if (this.rainGain) {
        this.rainGain.gain.setTargetAtTime(enabled ? 0.22 : 0.0001, this.ctx.currentTime, 0.35);
      }
    }
  }

  _createReverbImpulse(duration, decay) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.45;
      }
    }
    return impulse;
  }

  setSoftPedal(enabled) {
    this.softPedal = enabled;
  }

  setReverb(enabled) {
    this.reverbEnabled = enabled;
    if (this.wetGain && this.ctx) {
      this.wetGain.gain.setTargetAtTime(enabled ? 0.48 : 0.05, this.ctx.currentTime, 0.08);
    }
  }

  playKeyIndex(whiteKeyIndex, velocity = 0.85, usePentatonic = false) {
    const idx = Math.max(0, Math.min(WHITE_KEYS.length - 1, whiteKeyIndex));
    const freq = usePentatonic ? PENTATONIC_FREQS[idx] : WHITE_KEYS[idx].freq;
    const finalVel = this.softPedal ? velocity * 0.52 : velocity;
    this.playNote(freq, finalVel);
  }

  playFrequency(freq, velocity = 0.75) {
    this.playNote(freq, this.softPedal ? velocity * 0.52 : velocity);
  }

  playNote(freq, velocity = 0.85) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    const noteOut = ctx.createGain();
    noteOut.connect(this.dryGain);
    noteOut.connect(this.convolver);

    // 温暖三角钢琴：基频 + 2/3次泛音 + 轻柔木槌低通衰减（开启柔音踏板时更温润）
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const maxCut = this.softPedal ? 2400 : 4800;
    filter.frequency.setValueAtTime(Math.min(maxCut, freq * (this.softPedal ? 4.5 : 7.5)), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.8), now + 1.35);
    filter.connect(noteOut);

    const partials = [
      { mult: 1, type: 'triangle', amp: 0.56 },
      { mult: 2, type: 'sine', amp: 0.24 },
      { mult: 3, type: 'sine', amp: 0.09 }
    ];
    partials.forEach((p) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(freq * p.mult, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(p.amp * velocity, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, now + (this.reverbEnabled ? 2.2 : 1.35));
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      osc.stop(now + 2.35);
    });
  }

  // 城市奇观专属音效（全部统一采用温暖钢琴和声 + 猫咪软萌喵声）
  playWonderSfx(id) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    if (id === 'clocktower') {
      [392, 523.25].forEach((f, i) => {
        setTimeout(() => this.playNote(f, 0.72), i * 260);
      });
    } else if (id === 'cat') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(540, now + 0.34);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(g);
      g.connect(this.dryGain);
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (id === 'chimes' || id === 'cloud') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        setTimeout(() => this.playNote(f, 0.5), i * 85);
      });
    } else if (id === 'sakura') {
      [392, 440, 523.25, 659.25, 783.99].forEach((f, i) => {
        setTimeout(() => this.playNote(f, 0.48), i * 65);
      });
    } else if (id === 'gazebo') {
      [261.63, 329.63, 392, 523.25, 659.25].forEach((f, i) => {
        setTimeout(() => this.playNote(f, 0.58), i * 100);
      });
    } else if (id === 'lid') {
      [329.63, 392, 493.88, 659.25].forEach((f, i) => {
        setTimeout(() => this.playNote(f, 0.46), i * 75);
      });
    } else if (id === 'balloon' || id === 'windmill') {
      [329.63, 392, 493.88, 659.25].forEach((f, i) => {
        setTimeout(() => this.playNote(f, 0.5), i * 90);
      });
    } else if (id === 'train') {
      // 温暖复古蒸汽小火车双音汽笛 + 欢快钢琴和弦
      [440, 554.37].forEach((f) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.16, now + 0.06);
        g.gain.setValueAtTime(0.14, now + 0.34);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
        osc.connect(g);
        g.connect(this.dryGain);
        osc.start(now);
        osc.stop(now + 0.65);
      });
      [523.25, 659.25, 783.99].forEach((f, i) => {
        setTimeout(() => this.playNote(f, 0.45), 140 + i * 75);
      });
    } else if (id === 'waterfall') {
      [261.63, 329.63, 392, 493.88, 587.33, 783.99].forEach((f, i) => {
        setTimeout(() => this.playNote(f, 0.48), i * 55);
      });
    } else {
      this.playNote(523.25, 0.55);
    }
  }
}

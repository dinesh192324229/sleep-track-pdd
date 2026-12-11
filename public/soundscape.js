/**
 * SleepTrack Procedural Sleep Soundscape Engine (Web Audio API)
 * Synthesizes Pink Noise, Brown Noise, Ocean Surf, and 2.5 Hz Delta Harmonics offline.
 */

export class SoundscapeEngine {
  constructor(onStateChange) {
    this.ctx = null;
    this.playing = false;
    this.fadeTimeout = null;
    this.fadeTickInterval = null;
    this.fadeEndTime = null;
    this.onStateChange = onStateChange || (() => {});

    this.volumes = {
      pink: 0.45,
      brown: 0.30,
      ocean: 0.25,
      delta: 0.15,
    };

    this.gains = {};
    this.nodes = [];
  }

  _initContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();
    const master = this.ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(this.ctx.destination);
    this.masterGain = master;

    // 2-second stereo noise buffer generator
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 3;

    // 1. Pink Noise (Paul Kellet algorithm)
    const pinkBuf = this.ctx.createBuffer(1, length, sampleRate);
    const pinkOut = pinkBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pinkOut[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
      b6 = white * 0.115926;
    }
    const pinkSrc = this.ctx.createBufferSource();
    pinkSrc.buffer = pinkBuf;
    pinkSrc.loop = true;
    const pinkGain = this.ctx.createGain();
    pinkGain.gain.value = this.volumes.pink * 0.4;
    pinkSrc.connect(pinkGain).connect(master);
    pinkSrc.start();
    this.gains.pink = { node: pinkGain, scale: 0.4 };

    // 2. Brown Noise
    const brownBuf = this.ctx.createBuffer(1, length, sampleRate);
    const brownOut = brownBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      brownOut[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = brownOut[i];
      brownOut[i] *= 1.8;
    }
    const brownSrc = this.ctx.createBufferSource();
    brownSrc.buffer = brownBuf;
    brownSrc.loop = true;
    const brownGain = this.ctx.createGain();
    brownGain.gain.value = this.volumes.brown * 0.55;
    brownSrc.connect(brownGain).connect(master);
    brownSrc.start();
    this.gains.brown = { node: brownGain, scale: 0.55 };

    // 3. Ocean Surf (lowpass filtered pink noise modulated by 0.11 Hz LFO)
    const oceanSrc = this.ctx.createBufferSource();
    oceanSrc.buffer = pinkBuf;
    oceanSrc.loop = true;
    const oceanFilter = this.ctx.createBiquadFilter();
    oceanFilter.type = 'lowpass';
    oceanFilter.frequency.value = 380;
    const swellGain = this.ctx.createGain();
    swellGain.gain.value = 0.55;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoDepth = this.ctx.createGain();
    lfoDepth.gain.value = 0.35;
    lfo.connect(lfoDepth).connect(swellGain.gain);
    lfo.start();
    const oceanGain = this.ctx.createGain();
    oceanGain.gain.value = this.volumes.ocean * 0.7;
    oceanSrc.connect(oceanFilter).connect(swellGain).connect(oceanGain).connect(master);
    oceanSrc.start();
    this.gains.ocean = { node: oceanGain, scale: 0.7 };

    // 4. Delta Harmonic Drone (110 Hz + 112.5 Hz gentle stereo/beating)
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.value = 110;
    osc2.frequency.value = 112.5;
    const deltaGain = this.ctx.createGain();
    deltaGain.gain.value = this.volumes.delta * 0.14;
    osc1.connect(deltaGain);
    osc2.connect(deltaGain);
    deltaGain.connect(master);
    osc1.start();
    osc2.start();
    this.gains.delta = { node: deltaGain, scale: 0.14 };
  }

  setChannelVolume(channel, pct) {
    const val = Math.max(0, Math.min(1, pct / 100));
    this.volumes[channel] = val;
    if (this.gains[channel] && this.ctx) {
      const target = val * this.gains[channel].scale;
      this.gains[channel].node.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  async start(fadeMinutes = 30) {
    this._initContext();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.playing = true;
    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.setTargetAtTime(0.9, this.ctx.currentTime, 0.6);

    this._clearTimers();
    if (fadeMinutes > 0) {
      this.fadeEndTime = Date.now() + fadeMinutes * 60 * 1000;
      this.fadeTimeout = setTimeout(() => this.stop(true), fadeMinutes * 60 * 1000);
      this.fadeTickInterval = setInterval(() => this._emitState(), 1000);
    } else {
      this.fadeEndTime = null;
    }
    this._emitState();
  }

  stop(graceful = false) {
    this._clearTimers();
    this.playing = false;
    this.fadeEndTime = null;
    if (this.ctx && this.masterGain) {
      const tau = graceful ? 2.5 : 0.25;
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, tau);
    }
    this._emitState();
  }

  _clearTimers() {
    if (this.fadeTimeout) clearTimeout(this.fadeTimeout);
    if (this.fadeTickInterval) clearInterval(this.fadeTickInterval);
    this.fadeTimeout = null;
    this.fadeTickInterval = null;
  }

  _emitState() {
    let remainingText = '';
    if (this.playing && this.fadeEndTime) {
      const secs = Math.max(0, Math.ceil((this.fadeEndTime - Date.now()) / 1000));
      const m = Math.floor(secs / 60);
      const s = secs % 60;
      remainingText = `Auto-fade in ${m}:${String(s).padStart(2, '0')}`;
    } else if (this.playing) {
      remainingText = 'Playing continuously';
    } else {
      remainingText = 'Stopped • Adjust layers below and press Play';
    }
    this.onStateChange({ playing: this.playing, statusText: remainingText });
  }
}

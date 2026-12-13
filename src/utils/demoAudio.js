// Real-time Web Audio API synthesizer for live audible playback in Demo mode

class DemoAudioEngine {
  constructor() {
    this.ctx = null;
    this.gain = null;
    this.timer = null;
    this.muted = false;
    this.volume = 0.7;
    this.step = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.gain = this.ctx.createGain();
      this.gain.gain.value = this.muted ? 0 : this.volume * 0.18;
      this.gain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolume(vol, muted) {
    this.volume = vol;
    this.muted = muted;
    if (this.gain && this.ctx) {
      this.gain.gain.setTargetAtTime(muted ? 0 : vol * 0.18, this.ctx.currentTime, 0.03);
    }
  }

  playBeat(chapter = 0) {
    if (!this.ctx || !this.gain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    const scales = [
      [220, 261.63, 293.66, 329.63, 392],
      [196, 233.08, 261.63, 293.66, 349.23],
      [246.94, 293.66, 329.63, 369.99, 440],
    ];
    const notes = scales[chapter % scales.length];
    const freq = notes[this.step % notes.length];
    this.step++;

    osc.type = this.step % 4 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);

    env.gain.setValueAtTime(0.001, now);
    env.gain.exponentialRampToValueAtTime(0.5, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(env);
    env.connect(this.gain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  start(getChapter) {
    this.ensureContext();
    this.stop();
    this.playBeat(getChapter());
    this.timer = setInterval(() => {
      this.playBeat(getChapter());
    }, 320);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const demoAudio = new DemoAudioEngine();

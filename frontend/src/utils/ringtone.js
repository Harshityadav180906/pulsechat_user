/**
 * Lightweight Web Audio API ringtone & ringback synthesizer.
 * Works completely offline with zero external audio assets.
 */
class RingtonePlayer {
  constructor() {
    this.ctx = null;
    this.timer = null;
    this.isPlaying = false;
  }

  _ensureContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _playTone(freqA, freqB, durationMs, gainLevel = 0.08) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const gain = ctx.createGain();

    oscA.type = 'sine';
    oscB.type = 'sine';
    oscA.frequency.setValueAtTime(freqA, now);
    oscB.frequency.setValueAtTime(freqB, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);

    oscA.connect(gain);
    oscB.connect(gain);
    gain.connect(ctx.destination);

    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + durationMs / 1000 + 0.05);
    oscB.stop(now + durationMs / 1000 + 0.05);
  }

  startIncoming() {
    this.stop();
    this.isPlaying = true;
    const burst = () => {
      if (!this.isPlaying) return;
      this._playTone(587.33, 880, 380, 0.09);
      setTimeout(() => {
        if (this.isPlaying) this._playTone(659.25, 987.77, 420, 0.09);
      }, 420);
    };
    burst();
    this.timer = setInterval(burst, 2400);
  }

  startOutgoing() {
    this.stop();
    this.isPlaying = true;
    const pulse = () => {
      if (!this.isPlaying) return;
      this._playTone(440, 480, 900, 0.04);
    };
    pulse();
    this.timer = setInterval(pulse, 3000);
  }

  /**
   * Short crisp bell chime played when a new 1-on-1 or group chat message arrives.
   */
  playMessageBell() {
    try {
      this._playTone(880, 1318.5, 160, 0.065);
      setTimeout(() => {
        this._playTone(1174.66, 1760, 220, 0.055);
      }, 110);
    } catch (_err) {
      // ignore if autoplay blocked before user gesture
    }
  }

  stop() {
    this.isPlaying = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const ringtone = new RingtonePlayer();

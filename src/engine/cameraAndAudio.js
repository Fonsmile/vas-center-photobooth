/**
 * Camera Controller, Live-Motion Rolling Frame Buffer, Studio Fallback & Web Audio Shutter
 * Optimized for iPadOS Safari (playsinline, WebKit audio unlock, Screen Wake Lock, memory cleanup).
 */

export const MOTION_FRAMES_PER_SLOT = 8; // 8 unique frames -> 14-frame seamless Ping-Pong Boomerang GIF
export const MOTION_CAPTURE_W = 360;
export const MOTION_CAPTURE_H = 456;
export const STILL_CAPTURE_W = 780;
export const STILL_CAPTURE_H = 987;

export class StudioSoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  unlock() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    } catch {
      // Audio optional
    }
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (this.enabled) this.unlock();
  }

  playTick(isFinal = false) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isFinal ? 880 : 660, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playShutter() {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    // Crisp mechanical shutter transient noise burst
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.065);
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.24));
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.Q.setValueAtTime(1.2, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.06);

    whiteNoise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    whiteNoise.start(now);

    // Subtle confirmation crystal chime
    const osc = this.ctx.createOscillator();
    const chimeGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1046.5, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(1318.5, now + 0.15);
    chimeGain.gain.setValueAtTime(0.08, now + 0.02);
    chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(chimeGain);
    chimeGain.connect(this.ctx.destination);
    osc.start(now + 0.02);
    osc.stop(now + 0.23);
  }
}

export class CameraController {
  constructor(videoEl, fallbackCanvasEl) {
    this.videoEl = videoEl;
    this.fallbackCanvas = fallbackCanvasEl;
    this.stream = null;
    this.facingMode = 'user'; // 'user' (mirrored front camera) | 'environment' (rear camera)
    this.usingFallback = false;
    this.fallbackRaf = null;
    this.fallbackPoseSeed = 0;
    this.wakeLock = null;
  }

  get isMirrored() {
    return this.usingFallback ? false : this.facingMode === 'user';
  }

  async requestWakeLock() {
    try {
      if ('wakeLock' in navigator) {
        this.wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch {
      // Ignore if wakeLock unsupported
    }
  }

  async start(facingMode = this.facingMode) {
    this.facingMode = facingMode;
    this.stop();

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: this.facingMode },
            width: { ideal: 1920 },
            height: { ideal: 1440 }
          }
        });

        this.videoEl.srcObject = this.stream;
        this.videoEl.classList.remove('hidden');
        this.videoEl.classList.toggle('unmirrored', this.facingMode !== 'user');
        this.fallbackCanvas.classList.add('hidden');
        this.usingFallback = false;

        await this.videoEl.play();
        this.requestWakeLock();
        return { ok: true, fallback: false };
      } catch {
        // Fall through to animated studio simulation if no physical camera is attached
      }
    }

    this.startStudioFallback();
    return { ok: true, fallback: true };
  }

  async flipCamera() {
    const nextMode = this.facingMode === 'user' ? 'environment' : 'user';
    if (this.usingFallback) {
      this.fallbackPoseSeed = (this.fallbackPoseSeed + 1) % 4;
      return;
    }
    await this.start(nextMode);
  }

  /**
   * Animated 60fps Boutique Studio Simulation when running in environments without a physical webcam
   */
  startStudioFallback() {
    this.usingFallback = true;
    this.videoEl.classList.add('hidden');
    this.fallbackCanvas.classList.remove('hidden');
    this.fallbackCanvas.classList.add('unmirrored');
    this.fallbackCanvas.width = 780;
    this.fallbackCanvas.height = 987;
    const ctx = this.fallbackCanvas.getContext('2d');

    const renderLoop = (now) => {
      const t = now * 0.001;
      const w = this.fallbackCanvas.width;
      const h = this.fallbackCanvas.height;

      // Warm boutique VAS clinic lighting backdrop
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#F5F1E9');
      grad.addColorStop(0.55, '#E4ECEB');
      grad.addColorStop(1, '#CFE5E5');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Soft animated studio bokeh orbs
      for (let i = 0; i < 5; i++) {
        const bx = w * (0.2 + 0.16 * i) + Math.sin(t * 1.3 + i) * 34;
        const by = h * (0.24 + 0.12 * (i % 3)) + Math.cos(t * 1.1 + i * 1.7) * 28;
        const rad = 75 + (i % 3) * 32;
        const orb = ctx.createRadialGradient(bx, by, 5, bx, by, rad);
        orb.addColorStop(0, i % 2 === 0 ? 'rgba(5, 136, 123, 0.16)' : 'rgba(224, 201, 117, 0.24)');
        orb.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = orb;
        ctx.fillRect(0, 0, w, h);
      }

      // Friendly animated studio portrait silhouette so Live Motion GIF visibly moves!
      const swayX = Math.sin(t * 2.6 + this.fallbackPoseSeed) * 18;
      const bobY = Math.cos(t * 3.2) * 10;
      const cx = w * 0.5 + swayX;
      const cy = h * 0.48 + bobY;

      // Shoulders / blazer
      ctx.fillStyle = '#1B4B4D';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 330, 235, 210, 0, Math.PI, 0, false);
      ctx.fill();

      // White collar accent
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(cx - 56, cy + 145);
      ctx.lineTo(cx, cy + 255);
      ctx.lineTo(cx + 56, cy + 145);
      ctx.closePath();
      ctx.fill();

      // Head
      ctx.fillStyle = '#F2D5C4';
      ctx.beginPath();
      ctx.arc(cx, cy + 15, 116, 0, Math.PI * 2);
      ctx.fill();

      // Hair
      ctx.fillStyle = '#243133';
      ctx.beginPath();
      ctx.arc(cx, cy - 12, 120, Math.PI * 1.06, Math.PI * 1.94);
      ctx.fill();

      // Smiling eyes & expression
      ctx.strokeStyle = '#243133';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx - 40, cy + 8, 14, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 40, cy + 8, 14, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      ctx.strokeStyle = '#C97A6E';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy + 44, 24, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();

      // Waving Peace / Heart hand gesture animating smoothly
      const handAngle = Math.sin(t * 4.2) * 0.22;
      ctx.save();
      ctx.translate(cx + 155, cy + 85);
      ctx.rotate(handAngle);
      ctx.fillStyle = '#F2D5C4';
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      // Peace V fingers
      ctx.lineWidth = 13;
      ctx.strokeStyle = '#F2D5C4';
      ctx.beginPath();
      ctx.moveTo(-10, -18);
      ctx.lineTo(-22, -66);
      ctx.moveTo(10, -18);
      ctx.lineTo(22, -66);
      ctx.stroke();
      ctx.restore();

      this.fallbackRaf = requestAnimationFrame(renderLoop);
    };

    this.fallbackRaf = requestAnimationFrame(renderLoop);
  }

  /**
   * Captures a center-cropped snapshot (mirrored if front camera) at the requested target resolution
   */
  captureFrameCanvas(targetW, targetH) {
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');

    const source = this.usingFallback ? this.fallbackCanvas : this.videoEl;
    const srcW = source.videoWidth || source.width || targetW;
    const srcH = source.videoHeight || source.height || targetH;

    const targetRatio = targetW / targetH;
    const srcRatio = srcW / srcH;

    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;

    if (srcRatio > targetRatio) {
      sw = srcH * targetRatio;
      sx = (srcW - sw) / 2;
    } else {
      sh = srcW / targetRatio;
      sy = (srcH - sh) / 2;
    }

    ctx.save();
    if (this.isMirrored) {
      ctx.translate(targetW, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, targetW, targetH);
    ctx.restore();

    return canvas;
  }

  stop() {
    if (this.fallbackRaf) {
      cancelAnimationFrame(this.fallbackRaf);
      this.fallbackRaf = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
  }
}

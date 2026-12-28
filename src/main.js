/**
 * VAS CENTER™ PHOTO BOOTH — Self-Service iPad Kiosk Application
 * - 2x2 Portrait 4-Cut Grid (1200x1800 Print JPG + 560x840 Ping-Pong Live Motion GIF)
 * - 4 Official VAS Tones with Baked-In Vector Stickers
 * - Speculative Background Web Worker GIF89a Pre-Encoding (Zero UI Freeze)
 * - <50ms Instant Cloudflare Edge QR Code + Background Google Drive Storage Sync
 * - Auto-Reset Countdown for Unattended iPad Operation
 */

import QRCode from 'qrcode';
import { BASE_WIDTH, BASE_HEIGHT, renderVasComposite } from './engine/vasFrames.js';
import {
  CameraController,
  StudioSoundEngine,
  MOTION_FRAMES_PER_SLOT,
  MOTION_CAPTURE_W,
  MOTION_CAPTURE_H,
  STILL_CAPTURE_W,
  STILL_CAPTURE_H
} from './engine/cameraAndAudio.js';
import { saveSessionToVault } from './engine/sessionVault.js';

const GIF_WIDTH = 560;
const GIF_HEIGHT = 840;
const GIF_DELAY_CS = 11; // 110ms per frame (~9.1 fps smooth Korean booth motion)
const QR_AUTO_RESET_SECONDS = 60;
const IDLE_PREVIEW_RESET_MS = 150_000; // Auto-reset unattended preview after 2.5 min of inactivity

// Seamless 14-frame Ping-Pong Boomerang sequence from 8 unique motion frames
const PING_PONG_SEQUENCE = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1];

// DOM References
const flashOverlay = document.getElementById('flash-overlay');
const videoEl = document.getElementById('camera-video');
const fallbackCanvasEl = document.getElementById('camera-fallback-canvas');
const cameraStage = document.getElementById('camera-stage');
const previewStage = document.getElementById('preview-stage');
const previewCanvas = document.getElementById('preview-frame-canvas');
const previewCtx = previewCanvas.getContext('2d');

const shotBadge = document.getElementById('shot-badge');
const countdownOverlay = document.getElementById('countdown-overlay');
const countdownNumber = document.getElementById('countdown-number');

const btnShoot = document.getElementById('btn-shoot');
const btnShootLabel = document.getElementById('btn-shoot-label');
const postShootActions = document.getElementById('post-shoot-actions');
const btnSaveQr = document.getElementById('btn-save-qr');
const btnRetakeAll = document.getElementById('btn-retake-all');

const btnFlipCamera = document.getElementById('btn-flip-camera');
const btnSoundToggle = document.getElementById('btn-sound-toggle');

const qrModal = document.getElementById('qr-modal');
const qrCodeCanvas = document.getElementById('qr-code-canvas');
const qrLoadingOverlay = document.getElementById('qr-loading-overlay');
const qrMiniPreviewCanvas = document.getElementById('qr-mini-preview-canvas');
const driveSyncBadge = document.getElementById('drive-sync-badge');
const driveSyncText = document.getElementById('drive-sync-text');
const btnExtendQr = document.getElementById('btn-extend-qr');
const btnFinishSession = document.getElementById('btn-finish-session');
const btnFinishLabel = document.getElementById('btn-finish-label');

const brandHeader = document.getElementById('brand-header');
const staffModal = document.getElementById('staff-modal');
const staffBridgeInput = document.getElementById('staff-bridge-input');
const btnStaffClose = document.getElementById('btn-staff-close');
const btnStaffSave = document.getElementById('btn-staff-save');

const IS_STATIC_GH_PAGES = window.location.hostname.endsWith('github.io');
const DEFAULT_GDRIVE_BRIDGE_URL =
  'https://script.google.com/macros/s/AKfycbwf3Zr6q8uTrK3wp7WEvRc1YnaBDW1p9bHVEE-6XNtxjIhCKwCEYm3j66P6VX2VAX95/exec';

// State
const sound = new StudioSoundEngine();
const camera = new CameraController(videoEl, fallbackCanvasEl);
const exportWorker = new Worker(new URL('./engine/exportWorker.js', import.meta.url), { type: 'module' });

let appMode = 'CAMERA'; // 'CAMERA' | 'SHOOTING' | 'PREVIEW' | 'QR'
let selectedTone = 'emerald';
let selectedFilter = 'natural';
let timerSeconds = 3;

// 4 Slots Data: { still: HTMLCanvasElement, motion: HTMLCanvasElement[] }
let slots = [null, null, null, null];

// Live Motion Preview Animation Loop
let previewRaf = null;
let previewPingPongTick = 0;
let lastPreviewFrameTime = 0;

// Speculative Background Export Cache
let currentExportJobId = 0;
let pendingWorkerResolvers = new Map();
let cachedExportKey = '';
let cachedExportPromise = null;

// Timers for Unattended iPad Kiosk Operation
let qrResetInterval = null;
let qrSecondsRemaining = QR_AUTO_RESET_SECONDS;
let idlePreviewTimeout = null;

exportWorker.onmessage = (e) => {
  const { ok, jobId, gifBuffer, error } = e.data;
  const handlers = pendingWorkerResolvers.get(jobId);
  if (!handlers) return;
  pendingWorkerResolvers.delete(jobId);
  if (ok) {
    handlers.resolve(new Uint8Array(gifBuffer));
  } else {
    handlers.reject(new Error(error || 'Worker GIF error'));
  }
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function uint8ToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, sub);
  }
  return btoa(binary);
}

function generateSessionId() {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  for (let i = 0; i < 6; i++) {
    rand += chars[arr[i] % chars.length];
  }
  return `VAS-${yy}${mm}${dd}-${rand}`;
}

function resetIdlePreviewWatchdog() {
  if (idlePreviewTimeout) {
    clearTimeout(idlePreviewTimeout);
    idlePreviewTimeout = null;
  }
  if (appMode === 'PREVIEW') {
    idlePreviewTimeout = setTimeout(() => {
      if (appMode === 'PREVIEW') {
        resetSessionToCamera();
      }
    }, IDLE_PREVIEW_RESET_MS);
  }
}

function updateLiveVideoFilterClass() {
  const cls = `filter-${selectedFilter}`;
  for (const el of [videoEl, fallbackCanvasEl]) {
    el.classList.remove('filter-natural', 'filter-glow', 'filter-mono');
    el.classList.add(cls);
  }
}

function updateSlotThumbnailsAndLeds(activeIdx = -1) {
  const thumbs = document.querySelectorAll('.slot-thumb');
  const leds = document.querySelectorAll('.led-dot');

  thumbs.forEach((thumb, idx) => {
    const slot = slots[idx];
    thumb.classList.toggle('active-capture', idx === activeIdx);
    thumb.classList.toggle('filled', Boolean(slot));

    const thumbCanvas = document.getElementById(`thumb-canvas-${idx}`);
    const tCtx = thumbCanvas.getContext('2d');
    if (slot?.still) {
      thumbCanvas.width = 130;
      thumbCanvas.height = 165;
      tCtx.clearRect(0, 0, 130, 165);
      tCtx.drawImage(slot.still, 0, 0, 130, 165);
    } else {
      thumbCanvas.width = 10;
      thumbCanvas.height = 10;
      tCtx.clearRect(0, 0, 10, 10);
    }
  });

  leds.forEach((led, idx) => {
    led.classList.toggle('done', Boolean(slots[idx]));
  });
}

function triggerSoftboxFlash() {
  flashOverlay.classList.add('active');
  requestAnimationFrame(() => {
    setTimeout(() => {
      flashOverlay.classList.remove('active');
    }, 85);
  });
}

/**
 * Captures a single slot with countdown + rolling pre-shutter live-motion frames
 */
async function captureSlotWithCountdown(slotIndex, totalLabel) {
  updateSlotThumbnailsAndLeds(slotIndex);
  shotBadge.textContent = totalLabel;
  shotBadge.classList.remove('hidden');
  countdownOverlay.classList.remove('hidden');

  const motionBuffer = [];
  // Continuously sample live motion frames every 165ms during countdown
  const motionSampler = setInterval(() => {
    const frameCanvas = camera.captureFrameCanvas(MOTION_CAPTURE_W, MOTION_CAPTURE_H);
    motionBuffer.push(frameCanvas);
    if (motionBuffer.length > MOTION_FRAMES_PER_SLOT - 1) {
      const evicted = motionBuffer.shift();
      evicted.width = 0;
      evicted.height = 0;
    }
  }, 165);

  for (let sec = timerSeconds; sec >= 1; sec--) {
    countdownNumber.textContent = String(sec);
    // Restart pop animation cleanly
    countdownNumber.style.animation = 'none';
    void countdownNumber.offsetWidth;
    countdownNumber.style.animation = '';
    sound.playTick(sec === 1);
    await sleep(920);
  }

  clearInterval(motionSampler);
  countdownOverlay.classList.add('hidden');

  // Shutter moment!
  sound.playShutter();
  triggerSoftboxFlash();

  const finalMotionFrame = camera.captureFrameCanvas(MOTION_CAPTURE_W, MOTION_CAPTURE_H);
  motionBuffer.push(finalMotionFrame);
  while (motionBuffer.length < MOTION_FRAMES_PER_SLOT) {
    motionBuffer.unshift(finalMotionFrame);
  }

  const hiResStill = camera.captureFrameCanvas(STILL_CAPTURE_W, STILL_CAPTURE_H);

  // Release any previous canvases in this slot if retaking
  if (slots[slotIndex]) {
    releaseSlotMemory(slots[slotIndex]);
  }

  slots[slotIndex] = {
    still: hiResStill,
    motion: motionBuffer.slice(-MOTION_FRAMES_PER_SLOT)
  };

  updateSlotThumbnailsAndLeds(-1);
}

function releaseSlotMemory(slotObj) {
  if (!slotObj) return;
  if (slotObj.still) {
    slotObj.still.width = 0;
    slotObj.still.height = 0;
  }
  if (Array.isArray(slotObj.motion)) {
    const seen = new Set();
    for (const c of slotObj.motion) {
      if (c && !seen.has(c)) {
        seen.add(c);
        c.width = 0;
        c.height = 0;
      }
    }
  }
}

/**
 * Hands-Free 4-Shot Photo Booth Session
 */
async function startFullFourShotSession() {
  if (appMode !== 'CAMERA') return;
  sound.unlock();
  appMode = 'SHOOTING';
  btnShoot.disabled = true;
  cachedExportKey = '';
  cachedExportPromise = null;

  // Clear previous slots cleanly
  slots.forEach(releaseSlotMemory);
  slots = [null, null, null, null];
  updateSlotThumbnailsAndLeds(-1);

  for (let i = 0; i < 4; i++) {
    btnShootLabel.textContent = `กำลังถ่าย ${i + 1} / 4`;
    await captureSlotWithCountdown(i, `${i + 1} / 4`);
    if (i < 3) {
      // Comfortable 1.15s breather between shots so guests on iPad can strike next pose
      await sleep(1150);
    } else {
      await sleep(450);
    }
  }

  shotBadge.classList.add('hidden');
  btnShoot.disabled = false;
  btnShootLabel.textContent = 'ถ่ายภาพ';

  enterLivePreviewMode();
}

/**
 * 1-Tap Single-Slot Retake from Preview Screen
 */
async function retakeSingleSlot(slotIndex) {
  if (appMode !== 'PREVIEW') return;
  sound.unlock();
  stopLivePreviewLoop();

  appMode = 'SHOOTING';
  previewStage.classList.add('hidden');
  cameraStage.classList.remove('hidden');
  postShootActions.classList.add('hidden');
  btnShoot.classList.remove('hidden');
  btnShoot.disabled = true;
  btnShootLabel.textContent = `ถ่ายซ้ำช่อง ${slotIndex + 1}`;

  await captureSlotWithCountdown(slotIndex, `ช่อง ${slotIndex + 1}`);
  await sleep(450);

  shotBadge.classList.add('hidden');
  btnShoot.disabled = false;
  btnShootLabel.textContent = 'ถ่ายภาพ';

  enterLivePreviewMode();
}

function enterLivePreviewMode() {
  appMode = 'PREVIEW';
  cameraStage.classList.add('hidden');
  previewStage.classList.remove('hidden');
  btnShoot.classList.add('hidden');
  postShootActions.classList.remove('hidden');

  previewPingPongTick = 0;
  startLivePreviewLoop();
  scheduleSpeculativeBackgroundExport();
  resetIdlePreviewWatchdog();
}

function startLivePreviewLoop() {
  stopLivePreviewLoop();
  const drawTick = (now) => {
    if (appMode !== 'PREVIEW' && appMode !== 'QR') return;

    if (now - lastPreviewFrameTime >= 115) {
      lastPreviewFrameTime = now;
      const frameIdx = PING_PONG_SEQUENCE[previewPingPongTick % PING_PONG_SEQUENCE.length];
      previewPingPongTick++;

      const slotSources = slots.map((s) => (s?.motion ? s.motion[frameIdx] || s.still : null));
      renderVasComposite(previewCtx, {
        width: previewCanvas.width,
        height: previewCanvas.height,
        toneId: selectedTone,
        filterId: selectedFilter,
        slotSources
      });
    }
    previewRaf = requestAnimationFrame(drawTick);
  };
  previewRaf = requestAnimationFrame(drawTick);
}

function stopLivePreviewLoop() {
  if (previewRaf) {
    cancelAnimationFrame(previewRaf);
    previewRaf = null;
  }
}

/**
 * Pre-encodes 1200x1800 Print JPG + 560x840 Ping-Pong Live Motion GIF in Web Worker
 * immediately after Shot 4 finishes (or when tone/filter changes), so tapping "บันทึก & รับ QR" is instant!
 */
function scheduleSpeculativeBackgroundExport() {
  if (slots.some((s) => !s)) return null;

  const key = `${selectedTone}:${selectedFilter}:${slots.map((s) => s.still.width).join(',')}:${Date.now()}`;
  const stateSignature = `${selectedTone}:${selectedFilter}`;

  const jobId = ++currentExportJobId;
  cachedExportKey = stateSignature;

  cachedExportPromise = (async () => {
    // Yield 1 frame so the preview stage paints immediately at 60fps
    await new Promise((r) => requestAnimationFrame(r));

    // 1. Render 300-DPI 1200x1800 Print JPG
    const jpgCanvas = document.createElement('canvas');
    jpgCanvas.width = BASE_WIDTH;
    jpgCanvas.height = BASE_HEIGHT;
    const jpgCtx = jpgCanvas.getContext('2d');
    renderVasComposite(jpgCtx, {
      width: BASE_WIDTH,
      height: BASE_HEIGHT,
      toneId: selectedTone,
      filterId: selectedFilter,
      slotSources: slots.map((s) => s.still)
    });
    const jpgBase64 = jpgCanvas.toDataURL('image/jpeg', 0.93);
    jpgCanvas.width = 0;
    jpgCanvas.height = 0;

    // 2. Extract 8 unique 560x840 composite RGBA buffers & transfer zero-copy to GIF89a Web Worker
    const gifCanvas = document.createElement('canvas');
    gifCanvas.width = GIF_WIDTH;
    gifCanvas.height = GIF_HEIGHT;
    const gifCtx = gifCanvas.getContext('2d', { willReadFrequently: true });

    const frameBuffers = [];
    for (let f = 0; f < MOTION_FRAMES_PER_SLOT; f++) {
      renderVasComposite(gifCtx, {
        width: GIF_WIDTH,
        height: GIF_HEIGHT,
        toneId: selectedTone,
        filterId: selectedFilter,
        slotSources: slots.map((s) => s.motion[f] || s.still)
      });
      const imgData = gifCtx.getImageData(0, 0, GIF_WIDTH, GIF_HEIGHT);
      frameBuffers.push(imgData.data.buffer);
    }
    gifCanvas.width = 0;
    gifCanvas.height = 0;

    const gifBytes = await new Promise((resolve, reject) => {
      pendingWorkerResolvers.set(jobId, { resolve, reject });
      exportWorker.postMessage(
        {
          jobId,
          width: GIF_WIDTH,
          height: GIF_HEIGHT,
          delayCs: GIF_DELAY_CS,
          frameBuffers,
          sequenceIndices: PING_PONG_SEQUENCE
        },
        frameBuffers
      );
    });

    const gifBase64 = uint8ToBase64(gifBytes);
    return { key, stateSignature, jpgBase64, gifBase64 };
  })();

  return cachedExportPromise;
}

/**
 * Single Unified Save + <50ms Instant Cloudflare QR + Background Google Drive Storage Upload
 */
async function handleSaveAndShowInstantQr() {
  if (appMode !== 'PREVIEW') return;
  sound.unlock();
  if (idlePreviewTimeout) {
    clearTimeout(idlePreviewTimeout);
    idlePreviewTimeout = null;
  }

  appMode = 'QR';
  const sessionId = generateSessionId();
  const pickupUrl = `${window.location.origin}/p/${sessionId}`;

  // 1. Render static mini framed preview inside QR dialog immediately
  const miniCtx = qrMiniPreviewCanvas.getContext('2d');
  renderVasComposite(miniCtx, {
    width: qrMiniPreviewCanvas.width,
    height: qrMiniPreviewCanvas.height,
    toneId: selectedTone,
    filterId: selectedFilter,
    slotSources: slots.map((s) => s.still)
  });

  // 2. On Cloudflare Pages / Local Server: render instant <10ms /p/:id QR Code.
  //    On static GitHub Pages: show crisp loading spinner until Google Drive folderUrl returns (~1.8s).
  if (IS_STATIC_GH_PAGES) {
    qrLoadingOverlay.classList.remove('hidden');
  } else {
    qrLoadingOverlay.classList.add('hidden');
    await QRCode.toCanvas(qrCodeCanvas, pickupUrl, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#112E30',
        light: '#FFFFFF'
      }
    });
  }

  // 3. Show QR Modal Immediately + Start Unattended 60s Auto-Reset Timer
  driveSyncBadge.className = 'drive-sync-badge syncing';
  driveSyncText.textContent = 'กำลังซิงก์ Google Drive...';
  driveSyncBadge.onclick = null;
  qrModal.classList.remove('hidden');
  startQrAutoResetCountdown();

  // 4. Retrieve pre-encoded JPG + Live Motion GIF & sync to Google Drive with 3x Auto-Retry
  try {
    const stateSignature = `${selectedTone}:${selectedFilter}`;
    const exportPromise =
      cachedExportPromise && cachedExportKey === stateSignature
        ? cachedExportPromise
        : scheduleSpeculativeBackgroundExport();

    const { jpgBase64, gifBase64 } = await exportPromise;

    // Backup locally in iPad IndexedDB Vault immediately
    saveSessionToVault({
      sessionId,
      toneId: selectedTone,
      filterId: selectedFilter,
      jpgBase64,
      gifBase64
    });

    const directBridgeUrl =
      localStorage.getItem('vas_gdrive_bridge_url') ||
      import.meta.env.VITE_GDRIVE_BRIDGE_URL ||
      DEFAULT_GDRIVE_BRIDGE_URL;
    const cleanJpg = jpgBase64.includes(',') ? jpgBase64.split(',')[1] : jpgBase64;
    const cleanGif = gifBase64.includes(',') ? gifBase64.split(',')[1] : gifBase64;

    if (IS_STATIC_GH_PAGES && !directBridgeUrl) {
      qrLoadingOverlay.classList.add('hidden');
      await QRCode.toCanvas(qrCodeCanvas, 'https://drive.google.com/drive/folders/10UVEz-T48GSmI1Nq1OQgdkFI4FNL3saC', {
        width: 240,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#112E30', light: '#FFFFFF' }
      });
      driveSyncBadge.className = 'drive-sync-badge error';
      driveSyncText.textContent = 'แตะตั้งค่าลิงก์ Google Drive';
      driveSyncBadge.onclick = () => openStaffSetupModal();
      return;
    }

    let uploaded = null;
    let lastErr = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        let data = null;

        if (!IS_STATIC_GH_PAGES) {
          const res = await fetch('/api/save-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sessionId,
              toneId: selectedTone,
              filterId: selectedFilter,
              jpgBase64,
              gifBase64
            })
          });
          if (res.ok) {
            data = await res.json();
          } else if (!directBridgeUrl) {
            const errBody = await res.json().catch(() => ({}));
            throw new Error(errBody.error || `HTTP ${res.status}`);
          }
        }

        if (!data && directBridgeUrl) {
          // Static HTTPS host mode (GitHub Pages): post text/plain directly to Google Apps Script (no CORS preflight)
          const bRes = await fetch(directBridgeUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
              action: 'upload',
              sessionId,
              jpgBase64: cleanJpg,
              gifBase64: cleanGif
            })
          });
          data = await bRes.json();
          if (data?.ok && data?.folderUrl) {
            await QRCode.toCanvas(qrCodeCanvas, data.folderUrl, {
              width: 240,
              margin: 1,
              errorCorrectionLevel: 'M',
              color: { dark: '#112E30', light: '#FFFFFF' }
            });
            qrLoadingOverlay.classList.add('hidden');
          }
        }

        if (!data?.ok) {
          throw new Error(data?.error || 'Upload failed');
        }
        uploaded = data;
        break;
      } catch (err) {
        lastErr = err;
        await sleep(700 * (attempt + 1));
      }
    }

    if (!uploaded) throw lastErr || new Error('Upload failed');

    qrLoadingOverlay.classList.add('hidden');
    driveSyncBadge.className = 'drive-sync-badge ready';
    driveSyncText.textContent = 'พร้อมดาวน์โหลด • Google Drive';
  } catch (err) {
    console.error('[Drive Sync Error]', err);
    qrLoadingOverlay.classList.add('hidden');
    driveSyncBadge.className = 'drive-sync-badge error';
    driveSyncText.textContent = 'ซิงก์ขัดข้อง • แตะเพื่อลองใหม่';
    driveSyncBadge.onclick = () => {
      driveSyncBadge.onclick = null;
      appMode = 'PREVIEW';
      handleSaveAndShowInstantQr();
    };
  }
}

function startQrAutoResetCountdown() {
  stopQrAutoResetCountdown();
  qrSecondsRemaining = QR_AUTO_RESET_SECONDS;
  btnFinishLabel.textContent = `เสร็จสิ้น (${qrSecondsRemaining})`;

  qrResetInterval = setInterval(() => {
    qrSecondsRemaining--;
    if (qrSecondsRemaining <= 0) {
      resetSessionToCamera();
    } else {
      btnFinishLabel.textContent = `เสร็จสิ้น (${qrSecondsRemaining})`;
    }
  }, 1000);
}

function stopQrAutoResetCountdown() {
  if (qrResetInterval) {
    clearInterval(qrResetInterval);
    qrResetInterval = null;
  }
}

function resetSessionToCamera() {
  stopQrAutoResetCountdown();
  stopLivePreviewLoop();
  if (idlePreviewTimeout) {
    clearTimeout(idlePreviewTimeout);
    idlePreviewTimeout = null;
  }

  qrModal.classList.add('hidden');
  previewStage.classList.add('hidden');
  postShootActions.classList.add('hidden');
  cameraStage.classList.remove('hidden');
  btnShoot.classList.remove('hidden');
  btnShoot.disabled = false;
  btnShootLabel.textContent = 'ถ่ายภาพ';

  // Free canvas RAM so iPad runs all day smoothly
  slots.forEach(releaseSlotMemory);
  slots = [null, null, null, null];
  cachedExportKey = '';
  cachedExportPromise = null;
  updateSlotThumbnailsAndLeds(-1);

  appMode = 'CAMERA';
}

// =========================================================================
// Event Listeners (iPad Self-Service Touch Controls)
// =========================================================================
document.querySelectorAll('[data-timer]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.unlock();
    timerSeconds = Number(btn.dataset.timer);
    document.querySelectorAll('[data-timer]').forEach((b) => b.classList.toggle('active', b === btn));
  });
});

document.querySelectorAll('[data-filter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.unlock();
    selectedFilter = btn.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('active', b === btn));
    updateLiveVideoFilterClass();
    if (appMode === 'PREVIEW') {
      scheduleSpeculativeBackgroundExport();
      resetIdlePreviewWatchdog();
    }
  });
});

document.querySelectorAll('[data-tone]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.unlock();
    selectedTone = btn.dataset.tone;
    document.querySelectorAll('[data-tone]').forEach((b) => {
      const isSelected = b === btn;
      b.classList.toggle('active', isSelected);
      b.setAttribute('aria-checked', String(isSelected));
    });
    if (appMode === 'PREVIEW') {
      scheduleSpeculativeBackgroundExport();
      resetIdlePreviewWatchdog();
    }
  });
});

document.querySelectorAll('.slot-retake-zone').forEach((zone) => {
  zone.addEventListener('click', () => {
    const idx = Number(zone.dataset.slot);
    retakeSingleSlot(idx);
  });
});

btnFlipCamera.addEventListener('click', () => {
  sound.unlock();
  camera.flipCamera();
});

btnSoundToggle.addEventListener('click', () => {
  const next = !sound.enabled;
  sound.setEnabled(next);
  btnSoundToggle.classList.toggle('active', next);
  btnSoundToggle.classList.toggle('muted', !next);
});

btnShoot.addEventListener('click', startFullFourShotSession);
btnSaveQr.addEventListener('click', handleSaveAndShowInstantQr);
btnRetakeAll.addEventListener('click', () => {
  sound.unlock();
  resetSessionToCamera();
});

btnExtendQr.addEventListener('click', () => {
  qrSecondsRemaining = Math.min(120, qrSecondsRemaining + 30);
  btnFinishLabel.textContent = `เสร็จสิ้น (${qrSecondsRemaining})`;
});

btnFinishSession.addEventListener('click', () => {
  sound.unlock();
  resetSessionToCamera();
});

// Hidden Staff Setup (5 rapid taps on top-left VAS CENTER™ logo)
let logoTapCount = 0;
let logoTapTimer = null;

function openStaffSetupModal() {
  staffBridgeInput.value =
    localStorage.getItem('vas_gdrive_bridge_url') ||
    import.meta.env.VITE_GDRIVE_BRIDGE_URL ||
    DEFAULT_GDRIVE_BRIDGE_URL;
  staffModal.classList.remove('hidden');
}

brandHeader.addEventListener('click', () => {
  logoTapCount++;
  clearTimeout(logoTapTimer);
  if (logoTapCount >= 5) {
    logoTapCount = 0;
    openStaffSetupModal();
    return;
  }
  logoTapTimer = setTimeout(() => {
    logoTapCount = 0;
  }, 1600);
});

btnStaffClose.addEventListener('click', () => {
  staffModal.classList.add('hidden');
});

btnStaffSave.addEventListener('click', () => {
  const val = staffBridgeInput.value.trim();
  if (val) {
    localStorage.setItem('vas_gdrive_bridge_url', val);
  } else {
    localStorage.removeItem('vas_gdrive_bridge_url');
  }
  staffModal.classList.add('hidden');
});

// Prevent pinch-zoom & double-tap zoom quirks on iPad Kiosk Safari
document.addEventListener('gesturestart', (e) => e.preventDefault());

// Boot Kiosk
(async function initBooth() {
  // Support 1-click iPad link bootstrap: ?bridge=https://script.google.com/macros/s/.../exec
  const params = new URLSearchParams(window.location.search);
  const bridgeParam = params.get('bridge');
  if (bridgeParam && bridgeParam.startsWith('https://script.google.com/')) {
    localStorage.setItem('vas_gdrive_bridge_url', bridgeParam.trim());
    params.delete('bridge');
    const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
    window.history.replaceState({}, '', cleanUrl);
  }

  updateLiveVideoFilterClass();
  updateSlotThumbnailsAndLeds(-1);
  await camera.start('user');
})();

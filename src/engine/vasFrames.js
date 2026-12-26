/**
 * VAS CENTER™ — 2x2 Portrait (4:6, 1200x1800) Frame & Baked-In Vector Sticker Renderer
 * Brand Colors from https://vas-center.com:
 *   Primary Emerald: #05887B
 *   Soft Aqua:       #85CACE
 *   Champagne Gold:  #E0C975
 *   Deep Slate Teal: #174542 / #235356
 *   Editorial Ivory: #F2EFE8
 */

export const BASE_WIDTH = 1200;
export const BASE_HEIGHT = 1800;

export const SLOT_RECTS = [
  { x: 66, y: 132, w: 520, h: 658, r: 22 },
  { x: 614, y: 132, w: 520, h: 658, r: 22 },
  { x: 66, y: 818, w: 520, h: 658, r: 22 },
  { x: 614, y: 818, w: 520, h: 658, r: 22 }
];

export const FRAME_TONES = {
  emerald: {
    id: 'emerald',
    name: 'Emerald',
    bgTop: '#069587',
    bgBottom: '#03665C',
    headerText: '#F4F9F8',
    ruleColor: 'rgba(224, 201, 117, 0.58)',
    slotMat: 'rgba(255, 255, 255, 0.92)',
    slotMatWidth: 4,
    logoPrimary: '#FFFFFF',
    logoGold: '#E0C975',
    brandTitle: '#FFFFFF',
    brandSub: '#DDF2EF',
    footerMeta: 'rgba(224, 201, 117, 0.92)',
    divider: '#E0C975'
  },
  ivory: {
    id: 'ivory',
    name: 'Ivory',
    bgTop: '#F7F4EE',
    bgBottom: '#EAE2D2',
    headerText: '#174542',
    ruleColor: 'rgba(23, 69, 66, 0.25)',
    slotMat: '#FFFFFF',
    slotMatWidth: 5,
    logoPrimary: '#05887B',
    logoGold: '#D4B14A',
    brandTitle: '#174542',
    brandSub: '#235356',
    footerMeta: '#05887B',
    divider: '#D4B14A'
  },
  aqua: {
    id: 'aqua',
    name: 'Aqua',
    bgTop: '#E2F3F5',
    bgBottom: '#85CACE',
    headerText: '#18474A',
    ruleColor: 'rgba(24, 71, 74, 0.26)',
    slotMat: '#FFFFFF',
    slotMatWidth: 6,
    logoPrimary: '#05887B',
    logoGold: '#D6B44E',
    brandTitle: '#153F42',
    brandSub: '#1E5255',
    footerMeta: '#153F42',
    divider: '#05887B'
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight',
    bgTop: '#184244',
    bgBottom: '#0B2123',
    headerText: '#E0C975',
    ruleColor: 'rgba(224, 201, 117, 0.45)',
    slotMat: 'rgba(224, 201, 117, 0.65)',
    slotMatWidth: 3,
    logoPrimary: '#FFFFFF',
    logoGold: '#E0C975',
    brandTitle: '#FFFFFF',
    brandSub: '#C9DFDF',
    footerMeta: '#E0C975',
    divider: '#E0C975'
  }
};

function roundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draws the official 5-Chevron Rotational VAS Starburst Emblem
 * 4 upper/side chevrons in primaryColor + bottom inverted-V chevron in goldColor (#E0C975)
 */
export function drawVasEmblem(ctx, cx, cy, radius, primaryColor = '#FFFFFF', goldColor = '#E0C975') {
  const anglesDeg = [-126, -54, 18, 162, 90];
  const innerApex = radius * 0.21;
  const outerLeg = radius * 0.96;
  const spreadX = radius * 0.43;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, radius * 0.215);

  for (const deg of anglesDeg) {
    ctx.save();
    ctx.rotate(((deg - 90) * Math.PI) / 180);
    ctx.beginPath();
    ctx.moveTo(-spreadX, outerLeg);
    ctx.lineTo(0, innerApex);
    ctx.lineTo(spreadX, outerLeg);
    ctx.strokeStyle = deg === 90 ? goldColor : primaryColor;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawFourPointStar(ctx, cx, cy, outerR, innerR, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/**
 * Applies hardware-accelerated studio color grading directly onto a canvas context
 * Compatible across all desktop browsers and all iPadOS Safari versions.
 */
export function applyStudioFilterOverlay(ctx, x, y, w, h, filterId) {
  if (!filterId || filterId === 'natural') return;

  ctx.save();
  if (filterId === 'glow') {
    // Haru-style bright airy studio highlight & warm skin luminosity
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = 'rgba(255, 246, 238, 0.14)';
    ctx.fillRect(x, y, w, h);

    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = 'rgba(255, 252, 248, 0.22)';
    ctx.fillRect(x, y, w, h);
  } else if (filterId === 'mono') {
    // Sculpture-style rich silver-halide monochrome
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = '#000000';
    ctx.fillRect(x, y, w, h);

    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = 'rgba(245, 245, 245, 0.22)';
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

function drawFrameBackgroundAndBrand(ctx, tone) {
  // Base canvas gradient
  const bgGrad = ctx.createLinearGradient(0, 0, BASE_WIDTH * 0.35, BASE_HEIGHT);
  bgGrad.addColorStop(0, tone.bgTop);
  bgGrad.addColorStop(1, tone.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);

  // Subtle tone-specific ambient luxury texture
  if (tone.id === 'emerald') {
    const glow = ctx.createRadialGradient(220, 200, 40, 220, 200, 920);
    glow.addColorStop(0, 'rgba(133, 202, 206, 0.22)');
    glow.addColorStop(1, 'rgba(5, 136, 123, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);

    // Fine Champagne Gold outer hairline border
    roundedRectPath(ctx, 26, 26, BASE_WIDTH - 52, BASE_HEIGHT - 52, 28);
    ctx.strokeStyle = 'rgba(224, 201, 117, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (tone.id === 'ivory') {
    // Warm champagne glow matching VAS doctor cards
    const glow = ctx.createRadialGradient(580, 760, 80, 580, 760, 880);
    glow.addColorStop(0, 'rgba(223, 210, 182, 0.48)');
    glow.addColorStop(1, 'rgba(247, 244, 238, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);

    roundedRectPath(ctx, 28, 28, BASE_WIDTH - 56, BASE_HEIGHT - 56, 28);
    ctx.strokeStyle = 'rgba(212, 177, 74, 0.42)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (tone.id === 'aqua') {
    const glow = ctx.createRadialGradient(980, 260, 40, 980, 260, 900);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
    glow.addColorStop(1, 'rgba(133, 202, 206, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);

    roundedRectPath(ctx, 26, 26, BASE_WIDTH - 52, BASE_HEIGHT - 52, 30);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (tone.id === 'midnight') {
    const glow = ctx.createRadialGradient(600, 320, 40, 600, 320, 950);
    glow.addColorStop(0, 'rgba(5, 136, 123, 0.24)');
    glow.addColorStop(1, 'rgba(11, 33, 35, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);

    // Double Metallic Gold Gala Border
    roundedRectPath(ctx, 24, 24, BASE_WIDTH - 48, BASE_HEIGHT - 48, 28);
    ctx.strokeStyle = 'rgba(224, 201, 117, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    roundedRectPath(ctx, 34, 34, BASE_WIDTH - 68, BASE_HEIGHT - 68, 22);
    ctx.strokeStyle = 'rgba(224, 201, 117, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // =========================================================================
  // Top Editorial Header Band (y = 74)
  // =========================================================================
  const headerY = 78;
  ctx.save();
  ctx.strokeStyle = tone.ruleColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(74, headerY);
  ctx.lineTo(356, headerY);
  ctx.moveTo(844, headerY);
  ctx.lineTo(1126, headerY);
  ctx.stroke();

  drawFourPointStar(ctx, 376, headerY, 7, 2.5, tone.logoGold);
  drawFourPointStar(ctx, 824, headerY, 7, 2.5, tone.logoGold);

  ctx.fillStyle = tone.headerText;
  ctx.font = '600 18px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P R E C I S I O N   F O R   P E R F E C T I O N', BASE_WIDTH / 2, headerY + 1);
  ctx.restore();

  // =========================================================================
  // Bottom Official VAS Center Signature Zone (y = 1476 .. 1800)
  // =========================================================================
  ctx.save();
  const lockupY = 1602;

  // Official VAS 5-Chevron Emblem
  drawVasEmblem(ctx, 294, lockupY, 44, tone.logoPrimary, tone.logoGold);

  // VAS CENTER™ Wordmark
  ctx.fillStyle = tone.brandTitle;
  ctx.font = '800 46px Montserrat, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('VAS CENTER', 356, lockupY + 2);

  // Superscript TM
  const wordWidth = ctx.measureText('VAS CENTER').width;
  ctx.font = '600 18px Montserrat, sans-serif';
  ctx.fillText('™', 358 + wordWidth, lockupY - 14);

  // Signature 4px Champagne Gold / Emerald Vertical Bar
  const dividerX = 358 + wordWidth + 34;
  roundedRectPath(ctx, dividerX, lockupY - 28, 4, 56, 2);
  ctx.fillStyle = tone.divider;
  ctx.fill();

  // Vascular & Interventional Specialty Two-Line Lockup
  ctx.fillStyle = tone.brandSub;
  ctx.font = '600 22px Montserrat, sans-serif';
  ctx.fillText('Vascular & Interventional', dividerX + 22, lockupY - 12);
  ctx.fillText('Specialty', dividerX + 22, lockupY + 16);

  // Refined Bottom Tagline & Domain Rule
  const metaY = 1714;
  ctx.strokeStyle = tone.ruleColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(180, metaY);
  ctx.lineTo(410, metaY);
  ctx.moveTo(790, metaY);
  ctx.lineTo(1020, metaY);
  ctx.stroke();

  ctx.fillStyle = tone.footerMeta;
  ctx.font = '600 17px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Precision for Perfection   •   vas-center.com', BASE_WIDTH / 2, metaY);
  ctx.restore();
}

function drawSinglePhotoSlot(ctx, rect, sourceImage, tone, filterId) {
  ctx.save();

  // Soft elevation shadow under each photo mat
  ctx.shadowColor = 'rgba(10, 28, 30, 0.22)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, rect.r);
  ctx.fillStyle = '#182A2C';
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Clip to rounded slot
  roundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, rect.r);
  ctx.clip();

  if (sourceImage) {
    const srcW = sourceImage.videoWidth || sourceImage.naturalWidth || sourceImage.width || rect.w;
    const srcH = sourceImage.videoHeight || sourceImage.naturalHeight || sourceImage.height || rect.h;
    const targetRatio = rect.w / rect.h;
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

    ctx.drawImage(sourceImage, sx, sy, sw, sh, rect.x, rect.y, rect.w, rect.h);
    applyStudioFilterOverlay(ctx, rect.x, rect.y, rect.w, rect.h, filterId);
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  }

  ctx.restore();

  // Crisp gallery mat inner/outer stroke
  ctx.save();
  roundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, rect.r);
  ctx.strokeStyle = tone.slotMat;
  ctx.lineWidth = tone.slotMatWidth;
  ctx.stroke();
  ctx.restore();
}

/**
 * Helper to draw a die-cut pill sticker with crisp white/gold sticker rim & soft shadow
 */
function drawDieCutPillSticker(ctx, { x, y, w, h, angleDeg = 0, fill, rimColor = '#FFFFFF', rimWidth = 7, text, textColor, dotColor }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((angleDeg * Math.PI) / 180);

  // Die-cut outer sticker backing + elevation shadow
  ctx.shadowColor = 'rgba(10, 28, 30, 0.24)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  roundedRectPath(ctx, -w / 2 - rimWidth, -h / 2 - rimWidth, w + rimWidth * 2, h + rimWidth * 2, (h + rimWidth * 2) / 2);
  ctx.fillStyle = rimColor;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Inner colored pill
  roundedRectPath(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();

  // Optional accent star/dot + label
  ctx.fillStyle = textColor;
  ctx.font = '700 20px Montserrat, sans-serif';
  ctx.textBaseline = 'middle';

  if (dotColor) {
    drawFourPointStar(ctx, -w / 2 + 28, 0, 8, 3, dotColor);
    ctx.textAlign = 'center';
    ctx.fillText(text, 10, 1);
  } else {
    ctx.textAlign = 'center';
    ctx.fillText(text, 0, 1);
  }

  ctx.restore();
}

/**
 * Draws bespoke VAS Center Baked-In Vector Stickers overlapping the frame & photo corners
 */
function drawBakedInStickers(ctx, toneId) {
  const crossX = 600;
  const crossY = 804;

  if (toneId === 'emerald') {
    // 1. Top-Left overlapping Slot 1: 3D Enamel VAS Lapel Pin Sticker (inspired by VAS doctors' coat pin)
    ctx.save();
    ctx.translate(82, 148);
    ctx.rotate((-10 * Math.PI) / 180);
    ctx.shadowColor = 'rgba(6, 28, 26, 0.28)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.beginPath();
    ctx.arc(0, 0, 43, 0, Math.PI * 2);
    ctx.strokeStyle = '#E0C975';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    drawVasEmblem(ctx, 0, 0, 29, '#05887B', '#D4B14A');
    ctx.restore();

    // 2. Top-Right overlapping Slot 2: Soft Aqua Pill Sticker "Precision Care"
    drawDieCutPillSticker(ctx, {
      x: 1018,
      y: 136,
      w: 222,
      h: 48,
      angleDeg: 4,
      fill: '#85CACE',
      rimColor: '#FFFFFF',
      rimWidth: 6,
      text: 'Precision Care',
      textColor: '#123A3C',
      dotColor: '#05887B'
    });

    // 3. Center 4-Way Crossroads: Golden Vital Pulse Wave Medallion
    ctx.save();
    ctx.translate(crossX, crossY);
    ctx.shadowColor = 'rgba(6, 28, 26, 0.26)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;
    roundedRectPath(ctx, -92, -30, 184, 60, 30);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    roundedRectPath(ctx, -85, -23, 170, 46, 23);
    ctx.fillStyle = '#05887B';
    ctx.fill();

    // Golden ECG / Vascular flow pulse wave
    ctx.beginPath();
    ctx.moveTo(-64, 2);
    ctx.lineTo(-32, 2);
    ctx.lineTo(-20, -11);
    ctx.lineTo(-7, 14);
    ctx.lineTo(7, -15);
    ctx.lineTo(20, 9);
    ctx.lineTo(31, 2);
    ctx.lineTo(64, 2);
    ctx.strokeStyle = '#E0C975';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // 4. Bottom-Right overlapping Slot 4: Champagne Gold Seal Stamp
    ctx.save();
    ctx.translate(1112, 1456);
    ctx.rotate((8 * Math.PI) / 180);
    ctx.shadowColor = 'rgba(6, 28, 26, 0.26)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fillStyle = '#E0C975';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.strokeStyle = '#04685E';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#0F3537';
    ctx.font = '800 18px Montserrat, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VAS', 0, -6);
    ctx.font = '700 10px Montserrat, sans-serif';
    ctx.fillText('CARE', 0, 11);
    ctx.restore();

    // Subtle Gold Sparkles
    drawFourPointStar(ctx, 76, 1466, 15, 5, '#E0C975');
    drawFourPointStar(ctx, 102, 1484, 9, 3, '#FFFFFF');
  } else if (toneId === 'ivory') {
    // 1. Top-Right overlapping Slot 2: Die-Cut Continuous Heart-Pulse Line Sticker
    ctx.save();
    ctx.translate(1106, 152);
    ctx.rotate((7 * Math.PI) / 180);
    ctx.shadowColor = 'rgba(23, 69, 66, 0.18)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(212, 177, 74, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Stylish heart + pulse vector
    ctx.beginPath();
    ctx.moveTo(0, 20);
    ctx.bezierCurveTo(-28, 2, -26, -20, -11, -20);
    ctx.bezierCurveTo(-3, -20, 0, -12, 0, -10);
    ctx.bezierCurveTo(0, -12, 3, -20, 11, -20);
    ctx.bezierCurveTo(26, -20, 28, 2, 0, 20);
    ctx.fillStyle = 'rgba(5, 136, 123, 0.12)';
    ctx.fill();
    ctx.strokeStyle = '#05887B';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-20, -1);
    ctx.lineTo(-8, -1);
    ctx.lineTo(-3, -10);
    ctx.lineTo(3, 8);
    ctx.lineTo(8, -1);
    ctx.lineTo(20, -1);
    ctx.strokeStyle = '#D4B14A';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // 2. Left Gutter overlapping Slot 3: VAS Signature 8px Gold-Bar Editorial Tag "Gentle & Precise"
    ctx.save();
    ctx.translate(182, 804);
    ctx.rotate((-3.5 * Math.PI) / 180);
    ctx.shadowColor = 'rgba(23, 69, 66, 0.18)';
    ctx.shadowBlur = 15;
    ctx.shadowOffsetY = 5;
    roundedRectPath(ctx, -120, -28, 240, 56, 14);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    // Signature VAS 8px left gold accent bar
    roundedRectPath(ctx, -112, -19, 8, 38, 4);
    ctx.fillStyle = '#D4B14A';
    ctx.fill();

    ctx.fillStyle = '#174542';
    ctx.font = '700 19px Montserrat, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Gentle & Precise', 6, 1);
    ctx.restore();

    // 3. Center Crossroads: Pearl & Gold VAS Medallion
    ctx.save();
    ctx.translate(crossX, crossY);
    ctx.shadowColor = 'rgba(23, 69, 66, 0.18)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.strokeStyle = '#D4B14A';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    drawVasEmblem(ctx, 0, 0, 25, '#05887B', '#D4B14A');
    ctx.restore();

    // 4. Corner Die-Cut Champagne Sparkles
    drawFourPointStar(ctx, 78, 142, 18, 6, '#D4B14A');
    drawFourPointStar(ctx, 108, 124, 11, 4, '#05887B');
    drawFourPointStar(ctx, 1118, 1468, 18, 6, '#D4B14A');
    drawFourPointStar(ctx, 1090, 1484, 11, 4, '#05887B');
  } else if (toneId === 'aqua') {
    // 1. Top-Left overlapping Slot 1: Korean Airy Pill Sticker "Feel Good Care"
    drawDieCutPillSticker(ctx, {
      x: 184,
      y: 136,
      w: 220,
      h: 46,
      angleDeg: -4.5,
      fill: '#05887B',
      rimColor: '#FFFFFF',
      rimWidth: 7,
      text: 'Feel Good Care',
      textColor: '#FFFFFF',
      dotColor: '#E0C975'
    });

    // 2. Center Crossroads: Frosted Glassmorphic VAS Medallion
    ctx.save();
    ctx.translate(crossX, crossY);
    ctx.shadowColor = 'rgba(21, 63, 66, 0.18)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.strokeStyle = '#85CACE';
    ctx.lineWidth = 3;
    ctx.stroke();

    drawVasEmblem(ctx, 0, 0, 28, '#05887B', '#D6B44E');
    ctx.restore();

    // 3. Top-Right overlapping Slot 2: Die-Cut White & Gold Chevron Badge
    ctx.save();
    ctx.translate(1110, 152);
    ctx.rotate((9 * Math.PI) / 180);
    ctx.shadowColor = 'rgba(21, 63, 66, 0.18)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    drawFourPointStar(ctx, -6, -4, 16, 6, '#85CACE');
    drawFourPointStar(ctx, 11, 10, 12, 4, '#D6B44E');
    ctx.restore();

    // 4. Bottom-Right overlapping Slot 4: Soft White Die-Cut Pill "Healthy Flow"
    drawDieCutPillSticker(ctx, {
      x: 1018,
      y: 1472,
      w: 206,
      h: 44,
      angleDeg: -3,
      fill: '#FFFFFF',
      rimColor: '#CBECEE',
      rimWidth: 5,
      text: 'Healthy Flow',
      textColor: '#05887B',
      dotColor: '#D6B44E'
    });
  } else if (toneId === 'midnight') {
    // 1. Top-Right overlapping Slot 2: VIP Metallic Gold & Dark Emerald Crest Seal
    ctx.save();
    ctx.translate(1108, 150);
    ctx.rotate((6 * Math.PI) / 180);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, Math.PI * 2);
    ctx.fillStyle = '#E0C975';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.beginPath();
    ctx.arc(0, 0, 43, 0, Math.PI * 2);
    ctx.fillStyle = '#102F31';
    ctx.fill();

    drawVasEmblem(ctx, 0, 0, 27, '#FFFFFF', '#E0C975');
    ctx.restore();

    // 2. Center Crossroads: Golden Precision Target Starburst
    ctx.save();
    ctx.translate(crossX, crossY);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fillStyle = '#102F31';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.strokeStyle = '#E0C975';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(224, 201, 117, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    drawFourPointStar(ctx, 0, 0, 22, 6, '#E0C975');
    ctx.restore();

    // 3. Bottom-Left overlapping Slot 3: Metallic Gold Foil Ribbon Pill "SIGNATURE CARE"
    drawDieCutPillSticker(ctx, {
      x: 196,
      y: 1472,
      w: 236,
      h: 46,
      angleDeg: -3,
      fill: '#E0C975',
      rimColor: '#102F31',
      rimWidth: 5,
      text: 'SIGNATURE CARE',
      textColor: '#0D2628',
      dotColor: '#05887B'
    });

    // 4. Luminous Gold Constellation Sparkles
    drawFourPointStar(ctx, 76, 140, 17, 5, '#E0C975');
    drawFourPointStar(ctx, 104, 122, 10, 3, '#FFFFFF');
    drawFourPointStar(ctx, 1120, 1468, 16, 5, '#E0C975');
  }
}

/**
 * Renders the complete 2x2 VAS Photo Booth Composite (Background + 4 Slots + Brand + Baked-In Stickers)
 * Scales seamlessly to any target width/height maintaining the 2:3 (1200x1800) ratio.
 */
export function renderVasComposite(ctx, { width, height, toneId = 'emerald', filterId = 'natural', slotSources = [] }) {
  const tone = FRAME_TONES[toneId] || FRAME_TONES.emerald;

  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.scale(width / BASE_WIDTH, height / BASE_HEIGHT);

  // Layer 1: Frame Background, Borders, Top Header & Bottom Official VAS Lockup
  drawFrameBackgroundAndBrand(ctx, tone);

  // Layer 2: 4 Photo Slots (2x2 Portrait Grid)
  for (let i = 0; i < 4; i++) {
    drawSinglePhotoSlot(ctx, SLOT_RECTS[i], slotSources[i] || null, tone, filterId);
  }

  // Layer 3: Foreground Baked-In VAS Die-Cut Stickers overlapping slot corners & crossroads
  drawBakedInStickers(ctx, tone.id);

  ctx.restore();
}

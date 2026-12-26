/**
 * Fast Pure-JS GIF89a Encoder with Brand-Anchored Median-Cut 256-Color Quantizer
 * Designed for 60fps UI responsiveness inside a Web Worker on iPadOS & Desktop.
 */

const VAS_BRAND_ANCHORS = [
  [5, 136, 123],   // #05887B VAS Emerald
  [3, 102, 92],    // #03665C Deep Emerald
  [133, 202, 206], // #85CACE VAS Soft Aqua
  [224, 201, 117], // #E0C975 VAS Champagne Gold
  [212, 177, 74],  // #D4B14A Rich Gold
  [23, 69, 66],    // #174542 Deep Forest Teal
  [16, 47, 49],    // #102F31 Midnight Teal
  [11, 33, 35],    // #0B2123 Midnight Base
  [247, 244, 238], // #F7F4EE Silk Ivory
  [234, 226, 210], // #EAE2D2 Champagne Cream
  [226, 243, 245], // #E2F3F5 Airy Aqua
  [255, 255, 255], // Pure White
  [24, 42, 44],    // #182A2C Ink
  [0, 0, 0]        // Pure Black
];

class ByteStream {
  constructor(initialCapacity = 512 * 1024) {
    this.buf = new Uint8Array(initialCapacity);
    this.len = 0;
  }

  ensure(extra) {
    if (this.len + extra <= this.buf.length) return;
    let nextCap = this.buf.length * 2;
    while (nextCap < this.len + extra) nextCap *= 2;
    const next = new Uint8Array(nextCap);
    next.set(this.buf.subarray(0, this.len));
    this.buf = next;
  }

  writeByte(b) {
    this.ensure(1);
    this.buf[this.len++] = b & 0xff;
  }

  writeUint16LE(v) {
    this.ensure(2);
    this.buf[this.len++] = v & 0xff;
    this.buf[this.len++] = (v >> 8) & 0xff;
  }

  writeBytes(arr, count = arr.length) {
    this.ensure(count);
    this.buf.set(arr.subarray(0, count), this.len);
    this.len += count;
  }

  writeAscii(str) {
    this.ensure(str.length);
    for (let i = 0; i < str.length; i++) {
      this.buf[this.len++] = str.charCodeAt(i) & 0xff;
    }
  }

  toUint8Array() {
    return this.buf.slice(0, this.len);
  }
}

/**
 * Builds a 256-color RGB palette (768 bytes) + 15-bit RGB555 O(1) Lookup Table (32768 entries)
 * Combines VAS brand anchor colors with Median-Cut buckets sampled from actual image pixels.
 */
function buildPaletteAndLut(rgbaSample) {
  const targetDynamicColors = 256 - VAS_BRAND_ANCHORS.length;
  const totalPixels = rgbaSample.length >> 2;
  const stride = Math.max(1, Math.floor(totalPixels / 18000));
  const samples = [];

  for (let p = 0; p < totalPixels; p += stride) {
    const idx = p << 2;
    samples.push([rgbaSample[idx], rgbaSample[idx + 1], rgbaSample[idx + 2]]);
  }

  let boxes = [samples];

  while (boxes.length < targetDynamicColors) {
    // Pick box with largest color range * population weight
    let bestIdx = -1;
    let bestScore = -1;
    let bestChannel = 0;

    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      if (box.length < 2) continue;

      let rMin = 255, rMax = 0, gMin = 255, gMax = 0, bMin = 255, bMax = 0;
      for (let j = 0; j < box.length; j++) {
        const c = box[j];
        if (c[0] < rMin) rMin = c[0];
        if (c[0] > rMax) rMax = c[0];
        if (c[1] < gMin) gMin = c[1];
        if (c[1] > gMax) gMax = c[1];
        if (c[2] < bMin) bMin = c[2];
        if (c[2] > bMax) bMax = c[2];
      }

      const rSpan = (rMax - rMin) * 1.05;
      const gSpan = (gMax - gMin) * 1.15;
      const bSpan = bMax - bMin;
      const maxSpan = Math.max(rSpan, gSpan, bSpan);
      if (maxSpan <= 0) continue;

      const score = maxSpan * Math.pow(box.length, 0.45);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
        bestChannel = rSpan >= gSpan && rSpan >= bSpan ? 0 : gSpan >= bSpan ? 1 : 2;
      }
    }

    if (bestIdx === -1) break;

    const targetBox = boxes[bestIdx];
    targetBox.sort((a, b) => a[bestChannel] - b[bestChannel]);
    const mid = targetBox.length >> 1;
    boxes.splice(bestIdx, 1, targetBox.slice(0, mid), targetBox.slice(mid));
  }

  const paletteColors = [...VAS_BRAND_ANCHORS];
  for (const box of boxes) {
    if (!box.length) continue;
    let rSum = 0, gSum = 0, bSum = 0;
    for (let i = 0; i < box.length; i++) {
      rSum += box[i][0];
      gSum += box[i][1];
      bSum += box[i][2];
    }
    paletteColors.push([
      Math.round(rSum / box.length),
      Math.round(gSum / box.length),
      Math.round(bSum / box.length)
    ]);
  }

  while (paletteColors.length < 256) {
    paletteColors.push([0, 0, 0]);
  }

  const paletteBytes = new Uint8Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    paletteBytes[i * 3] = paletteColors[i][0];
    paletteBytes[i * 3 + 1] = paletteColors[i][1];
    paletteBytes[i * 3 + 2] = paletteColors[i][2];
  }

  // Precompute 15-bit RGB555 lookup table (32,768 cells)
  const lut = new Uint8Array(32768);
  for (let r5 = 0; r5 < 32; r5++) {
    const r = (r5 << 3) | (r5 >> 2);
    for (let g5 = 0; g5 < 32; g5++) {
      const g = (g5 << 3) | (g5 >> 2);
      for (let b5 = 0; b5 < 32; b5++) {
        const b = (b5 << 3) | (b5 >> 2);
        let bestDist = Infinity;
        let bestIndex = 0;
        for (let p = 0; p < 256; p++) {
          const dr = r - paletteBytes[p * 3];
          const dg = g - paletteBytes[p * 3 + 1];
          const db = b - paletteBytes[p * 3 + 2];
          // Perceptual weighted RGB distance
          const dist = dr * dr * 2 + dg * dg * 4 + db * db * 1;
          if (dist < bestDist) {
            bestDist = dist;
            bestIndex = p;
            if (dist === 0) break;
          }
        }
        lut[(r5 << 10) | (g5 << 5) | b5] = bestIndex;
      }
    }
  }

  return { paletteBytes, lut };
}

// 4x4 Bayer matrix subtle ordered dither (-3..+4) for smooth skin & frame gradients
const BAYER_4X4 = [
  -3,  1, -2,  2,
   3, -1,  4,  0,
  -2,  2, -3,  1,
   4,  0,  3, -1
];

function mapRgbaToIndexed(rgba, width, height, lut, outIndexed) {
  let p = 0;
  for (let y = 0; y < height; y++) {
    const rowOff = (y & 3) << 2;
    for (let x = 0; x < width; x++) {
      const d = BAYER_4X4[rowOff + (x & 3)];
      const idx4 = p << 2;
      let r = rgba[idx4] + d;
      let g = rgba[idx4 + 1] + d;
      let b = rgba[idx4 + 2] + d;
      if (r < 0) r = 0; else if (r > 255) r = 255;
      if (g < 0) g = 0; else if (g > 255) g = 255;
      if (b < 0) b = 0; else if (b > 255) b = 255;
      outIndexed[p++] = lut[((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)];
    }
  }
}

/**
 * GIF89a LZW Image Data Encoder
 */
function writeLzwFrame(stream, indexedPixels, lzwTable) {
  const minCodeSize = 8;
  const clearCode = 256;
  const eoiCode = 257;

  stream.writeByte(minCodeSize);

  const subBlock = new Uint8Array(255);
  let subLen = 0;
  let bitBuf = 0;
  let bitCount = 0;

  const flushSubBlock = () => {
    if (subLen > 0) {
      stream.writeByte(subLen);
      stream.writeBytes(subBlock, subLen);
      subLen = 0;
    }
  };

  const emitCode = (code, bits) => {
    bitBuf |= code << bitCount;
    bitCount += bits;
    while (bitCount >= 8) {
      subBlock[subLen++] = bitBuf & 0xff;
      if (subLen === 255) flushSubBlock();
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  lzwTable.fill(-1);
  let codeSize = minCodeSize + 1; // 9
  let nextCode = 258;

  emitCode(clearCode, codeSize);

  let prefix = indexedPixels[0];
  const len = indexedPixels.length;

  for (let i = 1; i < len; i++) {
    const k = indexedPixels[i];
    const tableKey = (prefix << 8) | k;
    const hit = lzwTable[tableKey];

    if (hit !== -1) {
      prefix = hit;
    } else {
      emitCode(prefix, codeSize);

      if (nextCode === (1 << codeSize) && codeSize < 12) {
        codeSize++;
      }

      if (nextCode < 4096) {
        lzwTable[tableKey] = nextCode++;
      } else {
        emitCode(clearCode, codeSize);
        lzwTable.fill(-1);
        codeSize = minCodeSize + 1;
        nextCode = 258;
      }

      prefix = k;
    }
  }

  emitCode(prefix, codeSize);
  emitCode(eoiCode, codeSize);

  if (bitCount > 0) {
    subBlock[subLen++] = bitBuf & 0xff;
  }
  flushSubBlock();
  stream.writeByte(0x00); // Block terminator
}

/**
 * Encodes an array of RGBA Uint8ClampedArray/Uint8Array frames (plus ping-pong sequence indices)
 * into a complete looping GIF89a binary Uint8Array.
 */
export function encodeAnimatedGif({ width, height, uniqueFramesRgba, sequenceIndices, delayCs = 11 }) {
  if (!uniqueFramesRgba || uniqueFramesRgba.length === 0) {
    throw new Error('No frames provided for GIF encoding');
  }

  // Sample from middle frame for richest pose + sticker color coverage
  const midIdx = Math.floor(uniqueFramesRgba.length / 2);
  const { paletteBytes, lut } = buildPaletteAndLut(uniqueFramesRgba[midIdx]);

  // Pre-index each unique frame once so ping-pong reversed frames reuse indexed pixels cleanly!
  const indexedUnique = uniqueFramesRgba.map((rgba) => {
    const indexed = new Uint8Array(width * height);
    mapRgbaToIndexed(rgba, width, height, lut, indexed);
    return indexed;
  });

  const stream = new ByteStream(1024 * 1024);

  // 1. GIF89a Header
  stream.writeAscii('GIF89a');

  // 2. Logical Screen Descriptor (Global Color Table 256 colors = 0xF7)
  stream.writeUint16LE(width);
  stream.writeUint16LE(height);
  stream.writeByte(0xf7);
  stream.writeByte(0x00);
  stream.writeByte(0x00);

  // 3. Global Color Table (768 bytes)
  stream.writeBytes(paletteBytes, 768);

  // 4. Netscape 2.0 Infinite Loop Extension
  stream.writeByte(0x21);
  stream.writeByte(0xff);
  stream.writeByte(0x0b);
  stream.writeAscii('NETSCAPE2.0');
  stream.writeByte(0x03);
  stream.writeByte(0x01);
  stream.writeUint16LE(0);
  stream.writeByte(0x00);

  // Reusable LZW hash table (4096 * 256 = 1,048,576 ints = 4MB reused buffer)
  const lzwTable = new Int32Array(4096 * 256);
  const order = sequenceIndices && sequenceIndices.length
    ? sequenceIndices
    : indexedUnique.map((_, idx) => idx);

  // 5. Frames
  for (let f = 0; f < order.length; f++) {
    const frameIndex = order[f];
    const indexedPixels = indexedUnique[frameIndex];

    // Graphic Control Extension
    stream.writeByte(0x21);
    stream.writeByte(0xf9);
    stream.writeByte(0x04);
    stream.writeByte(0x04); // Do not dispose
    stream.writeUint16LE(delayCs);
    stream.writeByte(0x00);
    stream.writeByte(0x00);

    // Image Descriptor
    stream.writeByte(0x2c);
    stream.writeUint16LE(0);
    stream.writeUint16LE(0);
    stream.writeUint16LE(width);
    stream.writeUint16LE(height);
    stream.writeByte(0x00);

    // LZW Compressed Pixels
    writeLzwFrame(stream, indexedPixels, lzwTable);
  }

  // 6. GIF Trailer
  stream.writeByte(0x3b);

  return stream.toUint8Array();
}

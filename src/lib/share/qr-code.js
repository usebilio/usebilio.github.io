// ============================================================================
// Pure Zero-Dependency QR Code Matrix Encoder (ISO/IEC 18004, Byte Mode, ECC L)
// Supports Versions 1–40 (up to 2,953 UTF-8 bytes) for Canvas PNG rendering.
// ============================================================================

// GF(256) with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecCount - 1; j++) rem[j] = rem[j + 1];
    rem[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

// Version 1..40 ECC Level L spec: [ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data]
const QR_L_SPEC = [
  null,
  [7, 1, 19, 0, 0],     // V1
  [10, 1, 34, 0, 0],    // V2
  [15, 1, 55, 0, 0],    // V3
  [20, 1, 80, 0, 0],    // V4
  [26, 1, 108, 0, 0],   // V5
  [18, 2, 68, 0, 0],    // V6
  [20, 2, 78, 0, 0],    // V7
  [24, 2, 97, 0, 0],    // V8
  [30, 2, 116, 0, 0],   // V9
  [18, 2, 68, 2, 69],   // V10
  [20, 4, 81, 0, 0],    // V11
  [24, 2, 92, 2, 93],   // V12
  [26, 4, 107, 0, 0],   // V13
  [30, 3, 115, 1, 116], // V14
  [22, 5, 87, 1, 88],   // V15
  [24, 5, 98, 1, 99],   // V16
  [28, 1, 107, 5, 108], // V17
  [30, 5, 120, 1, 121], // V18
  [28, 3, 113, 4, 114], // V19
  [28, 3, 107, 5, 108], // V20
  [28, 4, 116, 4, 117], // V21
  [28, 2, 111, 7, 112], // V22
  [30, 4, 121, 5, 122], // V23
  [30, 6, 117, 4, 118], // V24
  [26, 8, 106, 4, 107], // V25
  [28, 10, 114, 2, 115],// V26
  [30, 8, 122, 4, 123], // V27
  [30, 3, 117, 10, 118],// V28
  [30, 7, 116, 7, 117], // V29
  [30, 5, 115, 10, 116],// V30
  [30, 13, 115, 3, 116],// V31
  [30, 17, 115, 0, 0],  // V32
  [30, 17, 115, 1, 116],// V33
  [30, 13, 115, 6, 116],// V34
  [30, 12, 121, 7, 122],// V35
  [30, 6, 121, 14, 122],// V36
  [30, 17, 122, 4, 123],// V37
  [30, 4, 122, 18, 123],// V38
  [30, 20, 117, 4, 118],// V39
  [30, 19, 118, 6, 119] // V40
];

// Alignment pattern coordinates (ISO/IEC 18004 Table E.1)
function getAlignmentPositions(version) {
  if (version === 1) return [];
  const size = version * 4 + 17;
  const numAlign = Math.floor(version / 7) + 2;
  const step = version === 32
    ? 26
    : Math.ceil((size - 13) / (numAlign * 2 - 2)) * 2;
  const res = [6];
  for (let pos = size - 7; res.length < numAlign; pos -= step) {
    res.splice(1, 0, pos);
  }
  return res;
}

function pickQrVersion(byteLen) {
  for (let v = 1; v <= 40; v++) {
    const [, g1b, g1d, g2b, g2d] = QR_L_SPEC[v];
    const totalDataBytes = g1b * g1d + g2b * g2d;
    const countBits = v <= 9 ? 8 : 16;
    const neededBits = 4 + countBits + byteLen * 8;
    if (neededBits <= totalDataBytes * 8) return v;
  }
  return 0;
}

function buildCodewords(bytes, version) {
  const [ecPerBlock, g1b, g1d, g2b, g2d] = QR_L_SPEC[version];
  const totalDataBytes = g1b * g1d + g2b * g2d;
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

  const capBits = totalDataBytes * 8;
  const term = Math.min(4, capBits - bits.length);
  pushBits(0, term);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = new Uint8Array(totalDataBytes);
  let byteIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let k = 0; k < 8; k++) b = (b << 1) | bits[i + k];
    dataBytes[byteIdx++] = b;
  }
  let padToggle = 0;
  while (byteIdx < totalDataBytes) {
    dataBytes[byteIdx++] = padToggle === 0 ? 0xec : 0x11;
    padToggle ^= 1;
  }

  // Split into RS blocks and interleave
  const blocks = [];
  let offset = 0;
  for (let i = 0; i < g1b; i++) {
    const slice = dataBytes.subarray(offset, offset + g1d);
    offset += g1d;
    blocks.push({ data: slice, ec: rsComputeEcc(slice, ecPerBlock) });
  }
  for (let i = 0; i < g2b; i++) {
    const slice = dataBytes.subarray(offset, offset + g2d);
    offset += g2d;
    blocks.push({ data: slice, ec: rsComputeEcc(slice, ecPerBlock) });
  }

  const maxDataLen = Math.max(g1d, g2d);
  const out = [];
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of blocks) {
      if (i < blk.data.length) out.push(blk.data[i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const blk of blocks) out.push(blk.ec[i]);
  }
  return new Uint8Array(out);
}

function computeFormatBits(mask) {
  // ECC Level L = 01 (2 bits) + mask (3 bits) -> 15-bit BCH(15,5) masked with 0x5412
  const data = (0b01 << 3) | (mask & 7);
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function computeVersionBits(version) {
  // 6-bit version -> 18-bit Golay(18,6) with generator 0x1f25
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) rem ^= 0x1f25 << (i - 12);
  }
  return (version << 12) | rem;
}

function maskBit(mask, r, c) {
  switch (mask) {
    case 0: return ((r + c) % 2) === 0;
    case 1: return (r % 2) === 0;
    case 2: return (c % 3) === 0;
    case 3: return ((r + c) % 3) === 0;
    case 4: return ((Math.floor(r / 2) + Math.floor(c / 3)) % 2) === 0;
    case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
    case 6: return (((r * c) % 2 + (r * c) % 3) % 2) === 0;
    default: return (((r + c) % 2 + (r * c) % 3) % 2) === 0;
  }
}

function createBaseGrid(version) {
  const size = version * 4 + 17;
  const modules = Array.from({ length: size }, () => new Uint8Array(size));
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r, c, dark) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    modules[r][c] = dark ? 1 : 0;
    isFunc[r][c] = 1;
  };

  // Timing patterns
  for (let i = 0; i < size; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Finder patterns + white separators
  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        const dark = dist === 0 || dist === 1 || dist === 3;
        setFunc(r, c, dark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns
  const alignPos = getAlignmentPositions(version);
  for (let i = 0; i < alignPos.length; i++) {
    for (let j = 0; j < alignPos.length; j++) {
      const r = alignPos[i];
      const c = alignPos[j];
      if ((i === 0 && j === 0) || (i === 0 && j === alignPos.length - 1) || (i === alignPos.length - 1 && j === 0)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(r + dr, c + dc, dist !== 1);
        }
      }
    }
  }

  // Reserve format info areas + Dark module
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      setFunc(8, i, false);
      setFunc(i, 8, false);
    }
  }
  for (let i = size - 8; i < size; i++) {
    setFunc(8, i, false);
    setFunc(i, 8, false);
  }
  setFunc(size - 8, 8, true);

  // Version info areas (versions >= 7)
  if (version >= 7) {
    const vBits = computeVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const dark = Boolean((vBits >>> i) & 1);
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunc(a, b, dark);
      setFunc(b, a, dark);
    }
  }

  return { size, modules, isFunc };
}

function placeDataAndMask(version, codewords, mask) {
  const { size, modules, isFunc } = createBaseGrid(version);
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // skip vertical timing column
    for (let step = 0; step < size; step++) {
      const r = upward ? (size - 1 - step) : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = right - dx;
        if (isFunc[r][c]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
          bitIdx++;
        }
        modules[r][c] = bit ^ (maskBit(mask, r, c) ? 1 : 0);
      }
    }
    upward = !upward;
  }

  // Write format info bits (ECC L + mask)
  const fBits = computeFormatBits(mask);
  for (let i = 0; i <= 5; i++) modules[8][i] = (fBits >>> (14 - i)) & 1;
  modules[8][7] = (fBits >>> 8) & 1;
  modules[8][8] = (fBits >>> 7) & 1;
  modules[7][8] = (fBits >>> 6) & 1;
  for (let i = 9; i < 15; i++) modules[14 - i][8] = (fBits >>> (14 - i)) & 1;

  for (let i = 0; i < 8; i++) modules[8][size - 1 - i] = (fBits >>> i) & 1;
  for (let i = 8; i < 15; i++) modules[size - 15 + i][8] = (fBits >>> i) & 1;
  modules[size - 8][8] = 1;

  return { size, modules };
}

function evaluatePenalty(size, modules) {
  let score = 0;
  // Rule 1: adjacent runs >= 5
  for (let r = 0; r < size; r++) {
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (modules[r][c] === modules[r][c - 1]) run++;
      else { if (run >= 5) score += run - 2; run = 1; }
    }
    if (run >= 5) score += run - 2;
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (modules[r][c] === modules[r - 1][c]) run++;
      else { if (run >= 5) score += run - 2; run = 1; }
    }
    if (run >= 5) score += run - 2;
  }
  // Rule 2: 2x2 blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) score += 3;
    }
  }
  // Rule 4: balance dark ratio near 50%
  let dark = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) dark += modules[r][c];
  }
  const pct = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return score;
}

/**
 * Generates a standard scannable QR Code matrix for `text`.
 * Returns `{ version, size, modules }` or `null` if text exceeds QR capacity (>2953 bytes).
 */
export function generateQrMatrix(text) {
  const str = String(text || '');
  if (!str) return null;
  const bytes = new TextEncoder().encode(str);
  const version = pickQrVersion(bytes.length);
  if (!version) return null;

  const codewords = buildCodewords(bytes, version);
  let best = null;
  let bestScore = Infinity;
  // Evaluate standard masks 0..7 (for large versions >= 18, check fast subset 0,1,2,3 to stay <5ms)
  const masks = version >= 18 ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 5, 6, 7];
  for (const m of masks) {
    const cand = placeDataAndMask(version, codewords, m);
    const pen = evaluatePenalty(cand.size, cand.modules);
    if (pen < bestScore) {
      bestScore = pen;
      best = cand;
    }
  }
  return best ? { version, size: best.size, modules: best.modules } : null;
}

/**
 * Draws a crisp, pixel-perfect, ISO-quiet-zone-padded QR Code onto a Canvas 2D context.
 * Uses integer module sizing when >= 2px/module (and contiguous Math.round otherwise)
 * so dark modules NEVER bleed into adjacent white modules or corrupt finder ratios.
 */
export function drawQrCodeOnCanvas(ctx, qr, x, y, boxSize, { fg = '#000000', bg = '#FFFFFF', quietModules = 4 } = {}) {
  if (!ctx || !qr || !qr.modules) return false;
  const qm = Math.max(2, Math.floor(Number(quietModules) || 4));
  const totalModules = qr.size + qm * 2;
  const intCell = Math.floor(boxSize / totalModules);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, boxSize, boxSize);

  ctx.fillStyle = fg;
  if (intCell >= 2) {
    // Pure integer pixel grid centered inside boxSize (guaranteed exact 1:1:3:1:1 finder ratios!)
    const drawnSize = intCell * qr.size;
    const ox = Math.floor(x + (boxSize - drawnSize) / 2);
    const oy = Math.floor(y + (boxSize - drawnSize) / 2);
    for (let r = 0; r < qr.size; r++) {
      const row = qr.modules[r];
      const py = oy + r * intCell;
      for (let c = 0; c < qr.size; c++) {
        if (row[c]) {
          ctx.fillRect(ox + c * intCell, py, intCell, intCell);
        }
      }
    }
  } else {
    // High-density fallback: contiguous Math.round boundaries (zero overlap/bleed into white modules)
    const cell = boxSize / totalModules;
    const baseX = x + qm * cell;
    const baseY = y + qm * cell;
    for (let r = 0; r < qr.size; r++) {
      const row = qr.modules[r];
      const y0 = Math.round(baseY + r * cell);
      const y1 = Math.round(baseY + (r + 1) * cell);
      const ph = Math.max(1, y1 - y0);
      for (let c = 0; c < qr.size; c++) {
        if (row[c]) {
          const x0 = Math.round(baseX + c * cell);
          const x1 = Math.round(baseX + (c + 1) * cell);
          ctx.fillRect(x0, y0, Math.max(1, x1 - x0), ph);
        }
      }
    }
  }
  ctx.restore();
  return true;
}

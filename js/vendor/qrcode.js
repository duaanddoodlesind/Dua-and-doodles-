/**
 * Self-contained pure-JavaScript QR Code generator (ISO/IEC 18004).
 * Zero external requests — keeps customer & order UPI data 100% local in the browser.
 * Supports Byte mode, Error Correction Level M, Versions 1–10 (up to 213 UTF-8 bytes),
 * which comfortably encodes all standard Indian UPI payment URIs.
 *
 * Exposes `renderQRCodeCanvas(container, text, { size, margin, darkColor, lightColor })`
 * and returns the <canvas> element (supporting PNG download via toDataURL).
 */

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
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function polyMul(p, q) {
  const out = new Uint8Array(p.length + q.length - 1);
  for (let i = 0; i < p.length; i++) {
    for (let j = 0; j < q.length; j++) {
      out[i + j] ^= gfMul(p[i], q[j]);
    }
  }
  return out;
}

function rsGeneratorPoly(degree) {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    poly = polyMul(poly, new Uint8Array([1, GF_EXP[i]]));
  }
  return poly;
}

function rsEncode(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Version tables for ECC Level M (ISO/IEC 18004 Table 9 & 10)
// [totalCodewords, ecPerBlock, g1Blocks, g1DataCW, g2Blocks, g2DataCW, alignmentCenters]
const VERSION_TABLE_M = {
  1:  [26,  10, 1, 16, 0, 0,  []],
  2:  [44,  16, 1, 28, 0, 0,  [6, 18]],
  3:  [70,  26, 1, 44, 0, 0,  [6, 22]],
  4:  [100, 18, 2, 32, 0, 0,  [6, 26]],
  5:  [134, 24, 2, 43, 0, 0,  [6, 30]],
  6:  [172, 16, 4, 27, 0, 0,  [6, 34]],
  7:  [196, 18, 4, 31, 0, 0,  [6, 22, 38]],
  8:  [242, 22, 2, 38, 2, 39, [6, 24, 42]],
  9:  [292, 22, 3, 36, 2, 37, [6, 26, 46]],
  10: [346, 26, 4, 43, 1, 44, [6, 28, 50]],
  11: [404, 30, 1, 50, 4, 51, [6, 30, 54]],
  12: [466, 22, 6, 36, 2, 37, [6, 32, 58]],
};

function chooseVersion(byteLen) {
  for (let v = 1; v <= 12; v++) {
    const [, , g1b, g1d, g2b, g2d] = VERSION_TABLE_M[v];
    const totalDataCW = g1b * g1d + g2b * g2d;
    const countBits = v <= 9 ? 8 : 16;
    const maxBytes = Math.floor((totalDataCW * 8 - 4 - countBits) / 8);
    if (byteLen <= maxBytes) return v;
  }
  throw new Error("QR payload too long for supported versions.");
}

function buildCodewords(bytes, version) {
  const [, ecPerBlock, g1b, g1d, g2b, g2d] = VERSION_TABLE_M[version];
  const totalDataCW = g1b * g1d + g2b * g2d;
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  // Byte mode indicator (0100) + character count
  pushBits(0b0100, 4);
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);

  // Terminator (up to 4 zeros)
  const capBits = totalDataCW * 8;
  for (let i = 0; i < 4 && bits.length < capBits; i++) bits.push(0);
  // Byte alignment
  while (bits.length % 8 !== 0) bits.push(0);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    data.push(val);
  }
  // Pad bytes alternating 0xEC, 0x11
  let toggle = false;
  while (data.length < totalDataCW) {
    data.push(toggle ? 0x11 : 0xec);
    toggle = !toggle;
  }

  // Split into RS blocks
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let i = 0; i < g1b; i++) {
    const blk = Uint8Array.from(data.slice(offset, offset + g1d));
    dataBlocks.push(blk);
    ecBlocks.push(rsEncode(blk, ecPerBlock));
    offset += g1d;
  }
  for (let i = 0; i < g2b; i++) {
    const blk = Uint8Array.from(data.slice(offset, offset + g2d));
    dataBlocks.push(blk);
    ecBlocks.push(rsEncode(blk, ecPerBlock));
    offset += g2d;
  }

  // Interleave data codewords, then EC codewords
  const out = [];
  const maxDataLen = Math.max(g1d, g2d);
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) if (i < blk.length) out.push(blk[i]);
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const ec of ecBlocks) out.push(ec[i]);
  }
  return out;
}

function bchFormatInfo(mask) {
  // ECC Level M = 00
  const data = (0b00 << 3) | mask;
  let rem = data << 10;
  const poly = 0x537;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= poly << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function bchVersionInfo(version) {
  let rem = version << 12;
  const poly = 0x1f25;
  for (let i = 17; i >= 12; i--) {
    if ((rem >> i) & 1) rem ^= poly << (i - 12);
  }
  return (version << 12) | rem;
}

function buildBaseMatrix(version) {
  const size = version * 4 + 17;
  const modules = Array.from({ length: size }, () => new Int8Array(size));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r, c, dark) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    modules[r][c] = dark ? 1 : 0;
    reserved[r][c] = 1;
  };

  const placeFinder = (row, col) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = row + r;
        const cc = col + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const dark =
          inOuter &&
          (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setFunc(rr, cc, dark);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment patterns
  const centers = VERSION_TABLE_M[version][6];
  for (const r of centers) {
    for (const c of centers) {
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(r + dr, c + dc, dark);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    if (!reserved[6][i]) setFunc(6, i, i % 2 === 0);
    if (!reserved[i][6]) setFunc(i, 6, i % 2 === 0);
  }

  // Dark module
  setFunc(size - 8, 8, true);

  // Reserve format info strips
  for (let i = 0; i < 9; i++) {
    reserved[8][i] = 1;
    reserved[i][8] = 1;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = 1;
    reserved[size - 1 - i][8] = 1;
  }

  // Version info for v >= 7
  if (version >= 7) {
    const vInfo = bchVersionInfo(version);
    for (let i = 0; i < 18; i++) {
      const bit = ((vInfo >> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = i % 3;
      setFunc(size - 11 + b, a, bit);
      setFunc(a, size - 11 + b, bit);
    }
  }

  return { size, modules, reserved };
}

function applyFormatInfo(modules, size, mask) {
  const fmt = bchFormatInfo(mask);
  // Top-left around finder
  for (let i = 0; i <= 5; i++) modules[8][i] = (fmt >> (14 - i)) & 1;
  modules[8][7] = (fmt >> 8) & 1;
  modules[8][8] = (fmt >> 7) & 1;
  modules[7][8] = (fmt >> 6) & 1;
  for (let i = 9; i < 15; i++) modules[14 - i][8] = (fmt >> (14 - i)) & 1;

  // Bottom-left & top-right
  for (let i = 0; i < 7; i++) modules[size - 1 - i][8] = (fmt >> (14 - i)) & 1;
  for (let i = 0; i < 8; i++) modules[8][size - 8 + i] = (fmt >> (7 - i)) & 1;
}

function maskBit(mask, r, c) {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function penaltyScore(modules, size) {
  let score = 0;
  // Rule 1: Runs in rows & cols
  for (let r = 0; r < size; r++) {
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (modules[r][c] === modules[r][c - 1]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else run = 1;
    }
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (modules[r][c] === modules[r - 1][c]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else run = 1;
    }
  }
  // Rule 2: 2x2 blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        score += 3;
      }
    }
  }
  // Rule 4: Dark ratio balance
  let dark = 0;
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) dark += modules[r][c];
  const pct = Math.abs((dark * 100) / (size * size) - 50);
  score += Math.floor(pct / 5) * 10;
  return score;
}

export function generateQRMatrix(text) {
  const bytes = new TextEncoder().encode(String(text));
  const version = chooseVersion(bytes.length);
  const codewords = buildCodewords(bytes, version);
  const base = buildBaseMatrix(version);
  const { size, reserved } = base;

  // Build bitstream from codewords
  const dataBits = [];
  for (const cw of codewords) {
    for (let i = 7; i >= 0; i--) dataBits.push((cw >> i) & 1);
  }

  let bestMatrix = null;
  let bestScore = Infinity;

  for (let mask = 0; mask < 8; mask++) {
    const m = base.modules.map((row) => new Int8Array(row));
    let bitIdx = 0;
    let up = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--; // skip timing column
      for (let i = 0; i < size; i++) {
        const r = up ? size - 1 - i : i;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (reserved[r][c]) continue;
          const bit = bitIdx < dataBits.length ? dataBits[bitIdx++] : 0;
          m[r][c] = maskBit(mask, r, c) ? bit ^ 1 : bit;
        }
      }
      up = !up;
    }
    applyFormatInfo(m, size, mask);
    const sc = penaltyScore(m, size);
    if (sc < bestScore) {
      bestScore = sc;
      bestMatrix = m;
    }
  }
  return { matrix: bestMatrix, size, version };
}

export function renderQRCodeCanvas(container, text, options = {}) {
  const {
    size = 240,
    margin = 4,
    darkColor = "#1f1210",
    lightColor = "#ffffff",
  } = options;
  const { matrix, size: count } = generateQRMatrix(text);
  const total = count + margin * 2;
  const scale = Math.max(4, Math.floor((size * 2) / total));
  const px = total * scale;

  const canvas = document.createElement("canvas");
  canvas.width = px;
  canvas.height = px;
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "UPI Payment QR code");

  const ctx = canvas.getContext("2d");
  ctx.fillStyle = lightColor;
  ctx.fillRect(0, 0, px, px);
  ctx.fillStyle = darkColor;

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (matrix[r][c]) {
        ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale);
      }
    }
  }

  container.innerHTML = "";
  container.appendChild(canvas);
  return canvas;
}

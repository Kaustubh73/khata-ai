/**
 * Pure-TypeScript, zero-dependency, zero-network-call UPI payment URI builder
 * and ISO/IEC 18004 standards-compliant QR Code generator (Byte mode, EC Level M,
 * Versions 1-12 supporting up to 287 UTF-8 bytes).
 */

export interface UpiUriParams {
  upiId: string;
  shopName: string;
  amount?: number;
  note?: string;
}

export interface QrSvgOptions {
  size?: number;
  margin?: number;
  fg?: string;
  bg?: string;
}

interface VersionSpec {
  version: number;
  totalCodewords: number;
  ecPerBlock: number;
  g1Blocks: number;
  g1Data: number;
  g2Blocks: number;
  g2Data: number;
  alignmentCoords: number[];
}

/**
 * ISO/IEC 18004 Table 9 (Error Correction Level M) & Annex E alignment coordinates
 * for QR Versions 1 through 12.
 */
const VERSION_SPECS_M: VersionSpec[] = [
  { version: 1, totalCodewords: 26, ecPerBlock: 10, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0, alignmentCoords: [] },
  { version: 2, totalCodewords: 44, ecPerBlock: 16, g1Blocks: 1, g1Data: 28, g2Blocks: 0, g2Data: 0, alignmentCoords: [6, 18] },
  { version: 3, totalCodewords: 70, ecPerBlock: 26, g1Blocks: 1, g1Data: 44, g2Blocks: 0, g2Data: 0, alignmentCoords: [6, 22] },
  { version: 4, totalCodewords: 100, ecPerBlock: 18, g1Blocks: 2, g1Data: 32, g2Blocks: 0, g2Data: 0, alignmentCoords: [6, 26] },
  { version: 5, totalCodewords: 134, ecPerBlock: 24, g1Blocks: 2, g1Data: 43, g2Blocks: 0, g2Data: 0, alignmentCoords: [6, 30] },
  { version: 6, totalCodewords: 172, ecPerBlock: 16, g1Blocks: 4, g1Data: 27, g2Blocks: 0, g2Data: 0, alignmentCoords: [6, 34] },
  { version: 7, totalCodewords: 196, ecPerBlock: 18, g1Blocks: 4, g1Data: 31, g2Blocks: 0, g2Data: 0, alignmentCoords: [6, 22, 38] },
  { version: 8, totalCodewords: 242, ecPerBlock: 22, g1Blocks: 2, g1Data: 38, g2Blocks: 2, g2Data: 39, alignmentCoords: [6, 24, 42] },
  { version: 9, totalCodewords: 292, ecPerBlock: 22, g1Blocks: 3, g1Data: 36, g2Blocks: 2, g2Data: 37, alignmentCoords: [6, 26, 46] },
  { version: 10, totalCodewords: 346, ecPerBlock: 26, g1Blocks: 4, g1Data: 43, g2Blocks: 1, g2Data: 44, alignmentCoords: [6, 28, 50] },
  { version: 11, totalCodewords: 404, ecPerBlock: 30, g1Blocks: 1, g1Data: 50, g2Blocks: 4, g2Data: 51, alignmentCoords: [6, 30, 54] },
  { version: 12, totalCodewords: 466, ecPerBlock: 22, g1Blocks: 6, g1Data: 36, g2Blocks: 2, g2Data: 37, alignmentCoords: [6, 32, 58] },
];

// --- GF(256) arithmetic with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d) ---

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(function initGaloisField() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildReedSolomonGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function computeReedSolomonEc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = buildReedSolomonGenerator(ecCount);
  const remainder = new Uint8Array(ecCount);

  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ remainder[0];
    // Shift remainder left by 1
    for (let j = 0; j < ecCount - 1; j++) {
      remainder[j] = remainder[j + 1];
    }
    remainder[ecCount - 1] = 0;

    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        remainder[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }

  return remainder;
}

/**
 * Builds an NPCI-compliant UPI payment deep-link URI.
 * Example: upi://pay?pa=sharmakirana@upi&pn=Sharma%20Kirana%20Store&am=450&cu=INR&tn=KhataAI+Udhaar
 */
export function buildUpiUri(params: UpiUriParams): string {
  const cleanUpi = params.upiId.trim();
  const cleanShop = params.shopName.trim() || 'Kirana Store';
  const cleanNote = (params.note ?? 'KhataAI Udhaar').trim() || 'KhataAI Udhaar';

  // Keep '@' literal in pa per NPCI UPI deep linking specification
  const encodedPa = encodeURIComponent(cleanUpi).replace(/%40/g, '@');
  const encodedPn = encodeURIComponent(cleanShop);
  const encodedTn = encodeURIComponent(cleanNote).replace(/%20/g, '+');

  const queryParts: string[] = [`pa=${encodedPa}`, `pn=${encodedPn}`];

  if (typeof params.amount === 'number' && Number.isFinite(params.amount) && params.amount > 0) {
    const rounded = Math.round(params.amount * 100) / 100;
    const formattedAmount = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
    queryParts.push(`am=${formattedAmount}`);
  }

  queryParts.push('cu=INR');
  queryParts.push(`tn=${encodedTn}`);

  return `upi://pay?${queryParts.join('&')}`;
}

function selectVersionSpec(byteLength: number): VersionSpec {
  for (const spec of VERSION_SPECS_M) {
    const totalDataCodewords = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;
    const countBits = spec.version <= 9 ? 8 : 16;
    const headerBits = 4 + countBits;
    const maxBytes = Math.floor((totalDataCodewords * 8 - headerBits) / 8);
    if (byteLength <= maxBytes) {
      return spec;
    }
  }
  throw new Error(`QR payload too long (${byteLength} bytes; max supported is 287 bytes at Level M).`);
}

function encodeDataCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const totalDataCodewords = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;
  const totalDataBits = totalDataCodewords * 8;
  const countBits = spec.version <= 9 ? 8 : 16;

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Byte mode indicator (0100)
  pushBits(0b0100, 4);
  // Character count indicator
  pushBits(bytes.length, countBits);
  // UTF-8 payload bytes
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bytes[i], 8);
  }
  // Terminator (up to 4 zero bits)
  const terminatorLen = Math.min(4, totalDataBits - bits.length);
  for (let i = 0; i < terminatorLen; i++) bits.push(0);
  // Pad to byte boundary
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = new Uint8Array(totalDataCodewords);
  let cwIndex = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let k = 0; k < 8; k++) {
      b = (b << 1) | bits[i + k];
    }
    codewords[cwIndex++] = b;
  }

  // Pad codewords alternating 0xEC and 0x11
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (cwIndex < totalDataCodewords) {
    codewords[cwIndex++] = padBytes[padIdx % 2];
    padIdx += 1;
  }

  return codewords;
}

function interleaveCodewords(dataCodewords: Uint8Array, spec: VersionSpec): Uint8Array {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let i = 0; i < spec.g1Blocks; i++) {
    const block = dataCodewords.slice(offset, offset + spec.g1Data);
    offset += spec.g1Data;
    dataBlocks.push(block);
    ecBlocks.push(computeReedSolomonEc(block, spec.ecPerBlock));
  }
  for (let i = 0; i < spec.g2Blocks; i++) {
    const block = dataCodewords.slice(offset, offset + spec.g2Data);
    offset += spec.g2Data;
    dataBlocks.push(block);
    ecBlocks.push(computeReedSolomonEc(block, spec.ecPerBlock));
  }

  const out = new Uint8Array(spec.totalCodewords);
  let outIdx = 0;
  const maxDataLen = Math.max(spec.g1Data, spec.g2Data);

  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) {
        out[outIdx++] = block[i];
      }
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const ec of ecBlocks) {
      out[outIdx++] = ec[i];
    }
  }

  return out;
}

function computeFormatBitsLevelM(mask: number): number {
  // Error correction level M = 00
  const data = (0b00 << 3) | (mask & 0b111);
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function computeVersionBits(version: number): number {
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) {
      rem ^= 0x1f25 << (i - 12);
    }
  }
  return (version << 12) | rem;
}

function drawFinderPattern(
  matrix: boolean[][],
  isFunction: boolean[][],
  topRow: number,
  leftCol: number
): void {
  const size = matrix.length;
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = topRow + dr;
      const c = leftCol + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      isFunction[r][c] = true;
      if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
        // White separator border
        matrix[r][c] = false;
      } else {
        const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        matrix[r][c] = dist !== 2;
      }
    }
  }
}

function drawAlignmentPattern(
  matrix: boolean[][],
  isFunction: boolean[][],
  centerRow: number,
  centerCol: number
): void {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const r = centerRow + dr;
      const c = centerCol + dc;
      isFunction[r][c] = true;
      matrix[r][c] = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
    }
  }
}

function drawFormatInfo(
  matrix: boolean[][],
  isFunction: boolean[][],
  formatBits: number,
  markFunction: boolean
): void {
  const size = matrix.length;
  const setMod = (r: number, c: number, dark: boolean) => {
    matrix[r][c] = dark;
    if (markFunction) isFunction[r][c] = true;
  };
  const bit = (idx: number) => ((formatBits >>> idx) & 1) === 1;

  // Copy 1 around top-left finder
  for (let c = 0; c <= 5; c++) setMod(8, c, bit(14 - c));
  setMod(8, 7, bit(8));
  setMod(8, 8, bit(7));
  setMod(7, 8, bit(6));
  for (let r = 5; r >= 0; r--) setMod(r, 8, bit(r));

  // Copy 2 bottom-left & top-right
  for (let i = 0; i < 7; i++) {
    setMod(size - 1 - i, 8, bit(14 - i));
  }
  for (let i = 0; i < 8; i++) {
    setMod(8, size - 8 + i, bit(7 - i));
  }

  // Fixed dark module at (size - 8, 8)
  setMod(size - 8, 8, true);
}

function drawVersionInfo(
  matrix: boolean[][],
  isFunction: boolean[][],
  version: number
): void {
  if (version < 7) return;
  const size = matrix.length;
  const bits = computeVersionBits(version);
  for (let i = 0; i < 18; i++) {
    const dark = ((bits >>> i) & 1) === 1;
    const a = Math.floor(i / 3);
    const b = size - 11 + (i % 3);
    matrix[a][b] = dark;
    isFunction[a][b] = true;
    matrix[b][a] = dark;
    isFunction[b][a] = true;
  }
}

function maskCondition(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function computePenaltyScore(matrix: boolean[][]): number {
  const size = matrix.length;
  let penalty = 0;

  // Rule 1: Runs of >= 5 same-colored modules in rows and columns
  for (let r = 0; r < size; r++) {
    let runColor = matrix[r][0];
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      if (matrix[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = matrix[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  for (let c = 0; c < size; c++) {
    let runColor = matrix[0][c];
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      if (matrix[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = matrix[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const color = matrix[r][c];
      if (
        matrix[r][c + 1] === color &&
        matrix[r + 1][c] === color &&
        matrix[r + 1][c + 1] === color
      ) {
        penalty += 3;
      }
    }
  }

  // Rule 3: Finder-like 1:1:3:1:1 patterns preceded or followed by 4 light modules
  const patA = [true, false, true, true, true, false, true, false, false, false, false];
  const patB = [false, false, false, false, true, false, true, true, true, false, true];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size - 11; c++) {
      let matchA = true;
      let matchB = true;
      for (let k = 0; k < 11; k++) {
        const v = matrix[r][c + k];
        if (v !== patA[k]) matchA = false;
        if (v !== patB[k]) matchB = false;
      }
      if (matchA) penalty += 40;
      if (matchB) penalty += 40;
    }
  }
  for (let c = 0; c < size; c++) {
    for (let r = 0; r <= size - 11; r++) {
      let matchA = true;
      let matchB = true;
      for (let k = 0; k < 11; k++) {
        const v = matrix[r + k][c];
        if (v !== patA[k]) matchA = false;
        if (v !== patB[k]) matchB = false;
      }
      if (matchA) penalty += 40;
      if (matchB) penalty += 40;
    }
  }

  // Rule 4: Dark/light balance deviation from 50%
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix[r][c]) darkCount += 1;
    }
  }
  const total = size * size;
  const k = Math.floor(Math.abs(darkCount * 20 - total * 10) / total);
  penalty += k * 10;

  return penalty;
}

/**
 * Generates an ISO/IEC 18004 QR code boolean matrix (true = dark module, false = light module)
 * using Byte mode and Error Correction Level M, with automatic version & optimal mask selection.
 */
export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const spec = selectVersionSpec(bytes.length);
  const size = 21 + 4 * (spec.version - 1);

  const baseMatrix: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const isFunction: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));

  // 1. Finder patterns + separators (top-left, top-right, bottom-left)
  drawFinderPattern(baseMatrix, isFunction, 0, 0);
  drawFinderPattern(baseMatrix, isFunction, 0, size - 7);
  drawFinderPattern(baseMatrix, isFunction, size - 7, 0);

  // 2. Timing patterns (row 6 and col 6)
  for (let i = 8; i < size - 8; i++) {
    const dark = i % 2 === 0;
    baseMatrix[6][i] = dark;
    isFunction[6][i] = true;
    baseMatrix[i][6] = dark;
    isFunction[i][6] = true;
  }

  // 3. Alignment patterns (skip corners overlapping finder patterns)
  const coords = spec.alignmentCoords;
  for (let i = 0; i < coords.length; i++) {
    for (let j = 0; j < coords.length; j++) {
      const isTopLeft = i === 0 && j === 0;
      const isTopRight = i === 0 && j === coords.length - 1;
      const isBottomLeft = i === coords.length - 1 && j === 0;
      if (isTopLeft || isTopRight || isBottomLeft) continue;
      drawAlignmentPattern(baseMatrix, isFunction, coords[i], coords[j]);
    }
  }

  // 4. Reserve format information modules + dark module (placeholder mask 0)
  drawFormatInfo(baseMatrix, isFunction, computeFormatBitsLevelM(0), true);

  // 5. Version information for version >= 7
  drawVersionInfo(baseMatrix, isFunction, spec.version);

  // 6. Encode data + Reed-Solomon ECC + interleave
  const dataCodewords = encodeDataCodewords(bytes, spec);
  const finalCodewords = interleaveCodewords(dataCodewords, spec);

  // 7. Place codeword bits in standard upward/downward 2-column zigzag skipping column 6
  let bitIdx = 0;
  const totalBits = finalCodewords.length * 8;
  let upward = true;

  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let offset = 0; offset < 2; offset++) {
        const c = rightCol - offset;
        if (!isFunction[r][c]) {
          let dark = false;
          if (bitIdx < totalBits) {
            dark = ((finalCodewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) === 1;
            bitIdx += 1;
          }
          baseMatrix[r][c] = dark;
        }
      }
    }
    upward = !upward;
  }

  // 8. Evaluate all 8 mask patterns and choose the lowest-penalty masked matrix
  let bestMatrix: boolean[][] | null = null;
  let bestPenalty = Number.POSITIVE_INFINITY;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseMatrix.map((row, r) =>
      row.map((val, c) => (isFunction[r][c] ? val : maskCondition(mask, r, c) ? !val : val))
    );
    drawFormatInfo(candidate, isFunction, computeFormatBitsLevelM(mask), false);
    const penalty = computePenaltyScore(candidate);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMatrix = candidate;
    }
  }

  return bestMatrix!;
}

/**
 * Renders a crisp standalone SVG QR code with quiet-zone margin using a single compact <path>.
 */
export function generateQrSvg(text: string, options: QrSvgOptions = {}): string {
  const matrix = generateQrMatrix(text);
  const size = options.size ?? 240;
  const margin = options.margin ?? 4;
  const fg = options.fg ?? '#000000';
  const bg = options.bg ?? '#FFFFFF';

  const moduleCount = matrix.length;
  const totalModules = moduleCount + margin * 2;

  const pathParts: string[] = [];
  for (let r = 0; r < moduleCount; r++) {
    const y = r + margin;
    let c = 0;
    while (c < moduleCount) {
      if (!matrix[r][c]) {
        c += 1;
        continue;
      }
      // Run-length horizontal merge keeps SVG path compact while preserving crisp edges
      let runEnd = c + 1;
      while (runEnd < moduleCount && matrix[r][runEnd]) {
        runEnd += 1;
      }
      const runLen = runEnd - c;
      pathParts.push(`M${c + margin} ${y}h${runLen}v1h-${runLen}z`);
      c = runEnd;
    }
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalModules} ${totalModules}" ` +
    `width="${size}" height="${size}" role="img" aria-label="UPI Payment QR Code" shape-rendering="crispEdges">` +
    `<rect width="${totalModules}" height="${totalModules}" fill="${bg}"/>` +
    `<path d="${pathParts.join('')}" fill="${fg}"/>` +
    `</svg>`
  );
}

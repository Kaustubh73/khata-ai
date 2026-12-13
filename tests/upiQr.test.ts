import { describe, expect, it } from 'vitest';
import { buildUpiUri, generateQrMatrix, generateQrSvg } from '../src/lib/upiQr';

function assertFinderPatternAt(matrix: boolean[][], topRow: number, leftCol: number) {
  for (let dr = 0; dr < 7; dr++) {
    for (let dc = 0; dc < 7; dc++) {
      const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
      const expected = dist !== 2;
      expect(matrix[topRow + dr][leftCol + dc]).toBe(expected);
    }
  }
}

/**
 * Minimal independent ISO/IEC 18004 Byte-mode Level-M decoder to verify that
 * generated QR matrices decode back to the exact original UTF-8 text and pass
 * format BCH & Reed-Solomon syndrome checks.
 */
function verifyAndDecodeQrMatrix(matrix: boolean[][]): {
  version: number;
  mask: number;
  ecLevelBits: number;
  decodedText: string;
} {
  const size = matrix.length;
  const version = (size - 21) / 4 + 1;

  // Read Format Info Copy 1
  const readBit = (r: number, c: number) => (matrix[r][c] ? 1 : 0);
  let copy1 = 0;
  for (let c = 0; c <= 5; c++) copy1 = (copy1 << 1) | readBit(8, c);
  copy1 = (copy1 << 1) | readBit(8, 7);
  copy1 = (copy1 << 1) | readBit(8, 8);
  copy1 = (copy1 << 1) | readBit(7, 8);
  for (let r = 5; r >= 0; r--) copy1 = (copy1 << 1) | readBit(r, 8);

  // Read Format Info Copy 2
  let copy2 = 0;
  for (let i = 0; i < 7; i++) copy2 = (copy2 << 1) | readBit(size - 1 - i, 8);
  for (let i = 0; i < 8; i++) copy2 = (copy2 << 1) | readBit(8, size - 8 + i);

  expect(copy1).toBe(copy2);

  // Unmask format info with 0x5412 and verify BCH(15,5) remainder === 0
  const unmaskedFmt = copy1 ^ 0x5412;
  let bch = unmaskedFmt;
  for (let i = 14; i >= 10; i--) {
    if ((bch >>> i) & 1) bch ^= 0x537 << (i - 10);
  }
  expect(bch).toBe(0);

  const ecLevelBits = (unmaskedFmt >>> 13) & 0b11;
  const mask = (unmaskedFmt >>> 10) & 0b111;
  expect(ecLevelBits).toBe(0b00); // Level M

  // Build function-module mask independently
  const isFn: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const markRect = (r0: number, c0: number, h: number, w: number) => {
    for (let r = r0; r < r0 + h; r++) {
      for (let c = c0; c < c0 + w; c++) {
        if (r >= 0 && r < size && c >= 0 && c < size) isFn[r][c] = true;
      }
    }
  };
  markRect(0, 0, 9, 9); // top-left finder + sep + format
  markRect(0, size - 8, 9, 8); // top-right finder + sep + format
  markRect(size - 8, 0, 8, 9); // bottom-left finder + sep + format + dark module
  for (let i = 0; i < size; i++) {
    isFn[6][i] = true;
    isFn[i][6] = true;
  }

  const alignTable: Record<number, number[]> = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
  };
  const coords = alignTable[version] ?? [];
  for (let i = 0; i < coords.length; i++) {
    for (let j = 0; j < coords.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === coords.length - 1) || (i === coords.length - 1 && j === 0)) {
        continue;
      }
      markRect(coords[i] - 2, coords[j] - 2, 5, 5);
    }
  }
  if (version >= 7) {
    markRect(0, size - 11, 6, 3);
    markRect(size - 11, 0, 3, 6);
  }

  const isMasked = (r: number, c: number) => {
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
  };

  // Extract bits in zigzag order
  const bits: number[] = [];
  let upward = true;
  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let offset = 0; offset < 2; offset++) {
        const c = rightCol - offset;
        if (!isFn[r][c]) {
          const raw = matrix[r][c];
          const val = isMasked(r, c) ? !raw : raw;
          bits.push(val ? 1 : 0);
        }
      }
    }
    upward = !upward;
  }

  const totalBytes = Math.floor(bits.length / 8);
  const codewords = new Uint8Array(totalBytes);
  for (let i = 0; i < totalBytes; i++) {
    let b = 0;
    for (let k = 0; k < 8; k++) b = (b << 1) | bits[i * 8 + k];
    codewords[i] = b;
  }

  // De-interleave Level-M blocks for V1..V10
  const blockTable: Record<number, [number, number, number, number, number]> = {
    // version: [ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data]
    1: [10, 1, 16, 0, 0],
    2: [16, 1, 28, 0, 0],
    3: [26, 1, 44, 0, 0],
    4: [18, 2, 32, 0, 0],
    5: [24, 2, 43, 0, 0],
    6: [16, 4, 27, 0, 0],
    7: [18, 4, 31, 0, 0],
    8: [22, 2, 38, 2, 39],
    9: [22, 3, 36, 2, 37],
    10: [26, 4, 43, 1, 44],
  };
  const [ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] = blockTable[version];
  const totalBlocks = g1Blocks + g2Blocks;
  const blocks: number[][] = Array.from({ length: totalBlocks }, () => []);
  const ecBlocks: number[][] = Array.from({ length: totalBlocks }, () => []);

  let idx = 0;
  const maxData = Math.max(g1Data, g2Data);
  for (let i = 0; i < maxData; i++) {
    for (let b = 0; b < totalBlocks; b++) {
      const cap = b < g1Blocks ? g1Data : g2Data;
      if (i < cap) blocks[b].push(codewords[idx++]);
    }
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (let b = 0; b < totalBlocks; b++) {
      ecBlocks[b].push(codewords[idx++]);
    }
  }

  // Verify Reed-Solomon syndromes === 0 for every block over GF(256) poly 0x11d
  const gfExp = new Uint8Array(512);
  const gfLog = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    gfExp[i] = x;
    gfLog[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) gfExp[i] = gfExp[i - 255];
  const gfMul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : gfExp[gfLog[a] + gfLog[b]]);

  for (let b = 0; b < totalBlocks; b++) {
    const full = [...blocks[b], ...ecBlocks[b]];
    for (let root = 0; root < ecPerBlock; root++) {
      const alpha = gfExp[root];
      let evalVal = 0;
      for (const coef of full) {
        evalVal = gfMul(evalVal, alpha) ^ coef;
      }
      expect(evalVal).toBe(0);
    }
  }

  // Reconstruct data bitstream and decode Byte mode UTF-8 payload
  const dataBytes = blocks.flat();
  const dataBits: number[] = [];
  for (const byte of dataBytes) {
    for (let k = 7; k >= 0; k--) dataBits.push((byte >>> k) & 1);
  }

  const readN = (pos: number, len: number) => {
    let v = 0;
    for (let i = 0; i < len; i++) v = (v << 1) | dataBits[pos + i];
    return v;
  };

  const mode = readN(0, 4);
  expect(mode).toBe(0b0100);
  const countBits = version <= 9 ? 8 : 16;
  const charCount = readN(4, countBits);
  const payload = new Uint8Array(charCount);
  let bitPos = 4 + countBits;
  for (let i = 0; i < charCount; i++) {
    payload[i] = readN(bitPos, 8);
    bitPos += 8;
  }

  return {
    version,
    mask,
    ecLevelBits,
    decodedText: new TextDecoder().decode(payload),
  };
}

describe('UPI URI builder (buildUpiUri)', () => {
  it('1. formats a standard UPI payment URI cleanly with @ readable and KhataAI+Udhaar note', () => {
    const uri = buildUpiUri({
      upiId: 'sharmakirana@upi',
      shopName: 'Sharma Kirana Store',
      amount: 450,
    });
    expect(uri).toBe(
      'upi://pay?pa=sharmakirana@upi&pn=Sharma%20Kirana%20Store&am=450&cu=INR&tn=KhataAI+Udhaar'
    );
  });

  it('2. formats decimal rupee amounts to 2 decimal places', () => {
    const uri = buildUpiUri({
      upiId: 'shop@okaxis',
      shopName: 'Gupta Provision',
      amount: 145.5,
    });
    expect(uri).toContain('&am=145.50&cu=INR');
  });

  it('3. omits am parameter when amount is zero, negative, or omitted', () => {
    const u0 = buildUpiUri({ upiId: 'a@upi', shopName: 'My Shop', amount: 0 });
    const uNeg = buildUpiUri({ upiId: 'a@upi', shopName: 'My Shop', amount: -25 });
    const uNone = buildUpiUri({ upiId: 'a@upi', shopName: 'My Shop' });
    expect(u0).not.toContain('am=');
    expect(uNeg).not.toContain('am=');
    expect(uNone).not.toContain('am=');
    expect(u0).toBe('upi://pay?pa=a@upi&pn=My%20Shop&cu=INR&tn=KhataAI+Udhaar');
  });

  it('4. encodes special characters in shopName and custom note safely', () => {
    const uri = buildUpiUri({
      upiId: 'ram.kirana@ybl',
      shopName: 'Ram & Sons (Kirana)',
      amount: 1200,
      note: 'Udhaar Bill #42',
    });
    expect(uri).toContain('pa=ram.kirana@ybl');
    expect(uri).toContain('pn=Ram%20%26%20Sons%20(Kirana)');
    expect(uri).toContain('tn=Udhaar+Bill+%2342');
  });

  it('5. trims whitespace and falls back cleanly if shopName is blank', () => {
    const uri = buildUpiUri({
      upiId: '  sharma@upi  ',
      shopName: '   ',
      amount: 100,
    });
    expect(uri).toContain('pa=sharma@upi');
    expect(uri).toContain('pn=Kirana%20Store');
  });
});

describe('ISO/IEC 18004 QR Code Matrix generator (generateQrMatrix)', () => {
  it('6. generates Version 1 (21x21) for short strings <= 14 bytes', () => {
    const matrix = generateQrMatrix('HELLO');
    expect(matrix.length).toBe(21);
    expect(matrix.every((row) => row.length === 21)).toBe(true);
  });

  it('7. places exact 7x7 finder patterns and white separators at all 3 corners', () => {
    const uri = buildUpiUri({
      upiId: 'sharmakirana@upi',
      shopName: 'Sharma Kirana Store',
      amount: 450,
    });
    const matrix = generateQrMatrix(uri);
    const size = matrix.length;

    assertFinderPatternAt(matrix, 0, 0);
    assertFinderPatternAt(matrix, 0, size - 7);
    assertFinderPatternAt(matrix, size - 7, 0);

    // Check white separators around top-left finder
    for (let i = 0; i < 8; i++) {
      expect(matrix[7][i]).toBe(false);
      expect(matrix[i][7]).toBe(false);
    }
  });

  it('8. places alternating timing patterns on row 6 and column 6 and fixed dark module', () => {
    const matrix = generateQrMatrix('upi://pay?pa=test@upi&pn=Test&am=100&cu=INR');
    const size = matrix.length;

    for (let i = 8; i < size - 8; i++) {
      const expected = i % 2 === 0;
      expect(matrix[6][i]).toBe(expected);
      expect(matrix[i][6]).toBe(expected);
    }
    // Fixed dark module at (size - 8, 8)
    expect(matrix[size - 8][8]).toBe(true);
  });

  it('9. scales versions automatically with exact 21 + 4*(v-1) dimensions across V1..V10', () => {
    const mV1 = generateQrMatrix('A'.repeat(10)); // V1 <= 14 bytes -> 21
    const mV2 = generateQrMatrix('A'.repeat(20)); // V2 <= 26 bytes -> 25
    const mV4 = generateQrMatrix('A'.repeat(55)); // V4 <= 62 bytes -> 33
    const mV6 = generateQrMatrix('A'.repeat(95)); // V6 <= 106 bytes -> 41
    const mV8 = generateQrMatrix('A'.repeat(140)); // V8 <= 152 bytes -> 49
    const mV10 = generateQrMatrix('A'.repeat(200)); // V10 <= 213 bytes -> 57

    expect(mV1.length).toBe(21);
    expect(mV2.length).toBe(25);
    expect(mV4.length).toBe(33);
    expect(mV6.length).toBe(41);
    expect(mV8.length).toBe(49);
    expect(mV10.length).toBe(57);
  });

  it('10. writes matching 18-bit version info blocks for Version >= 7', () => {
    const matrix = generateQrMatrix('U'.repeat(115)); // V7 (45x45)
    const size = matrix.length;
    expect(size).toBe(45);

    // Top-right 6x3 block and bottom-left 3x6 block must be transposes of each other
    for (let a = 0; a < 6; a++) {
      for (let b = 0; b < 3; b++) {
        expect(matrix[a][size - 11 + b]).toBe(matrix[size - 11 + b][a]);
      }
    }
  });

  it('11. round-trip decodes standard UPI URI with zero Reed-Solomon syndrome errors', () => {
    const uri = buildUpiUri({
      upiId: 'sharmakirana@upi',
      shopName: 'Sharma Kirana Store',
      amount: 450,
    });
    const matrix = generateQrMatrix(uri);
    const decoded = verifyAndDecodeQrMatrix(matrix);
    expect(decoded.ecLevelBits).toBe(0);
    expect(decoded.decodedText).toBe(uri);
  });

  it('12. round-trip decodes multi-block Version 4, Version 7, and Version 10 payloads cleanly', () => {
    const payloads = [
      'upi://pay?pa=abdul@okicici&pn=Abdul%20Kirana&am=1850&cu=INR&tn=Udhaar',
      'upi://pay?pa=sharmakirana.mainbazaar@okhdfcbank&pn=Sharma%20Kirana%20%26%20General%20Store%20Sector%204&am=2450.50&cu=INR&tn=KhataAI+Monthly+Udhaar',
      'upi://pay?pa=superlongmerchantid.sector12.kirana@okhdfcbank&pn=Shree%20Ganesh%20Kirana%20And%20Provision%20Departmental%20Store%20New%20Delhi&am=12500.75&cu=INR&tn=KhataAI+Udhaar+Settlement+Invoice+2026+Dec',
    ];
    for (const p of payloads) {
      const matrix = generateQrMatrix(p);
      const decoded = verifyAndDecodeQrMatrix(matrix);
      expect(decoded.decodedText).toBe(p);
    }
  });

  it('13. encodes and round-trip decodes UTF-8 Devanagari text accurately', () => {
    const text = 'शर्मा किराना स्टोर ₹450';
    const matrix = generateQrMatrix(text);
    const decoded = verifyAndDecodeQrMatrix(matrix);
    expect(decoded.decodedText).toBe(text);
  });
});

describe('Standalone SVG QR Code renderer (generateQrSvg)', () => {
  it('14. produces valid standalone SVG with xmlns, viewBox, quiet zone, and dark path', () => {
    const uri = buildUpiUri({
      upiId: 'sharmakirana@upi',
      shopName: 'Sharma Kirana Store',
      amount: 450,
    });
    const matrix = generateQrMatrix(uri);
    const svg = generateQrSvg(uri);

    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    const expectedViewBox = matrix.length + 8; // default margin = 4 on each side
    expect(svg).toContain(`viewBox="0 0 ${expectedViewBox} ${expectedViewBox}"`);
    expect(svg).toContain('width="240" height="240"');
    expect(svg).toContain('fill="#FFFFFF"');
    expect(svg).toContain('fill="#000000"');
    expect(svg).toContain('<path d="M');
  });

  it('15. honors custom size, margin, fg, and bg options', () => {
    const svg = generateQrSvg('upi://pay?pa=test@upi&pn=Shop&cu=INR', {
      size: 320,
      margin: 2,
      fg: '#1b4332',
      bg: '#faf7f2',
    });
    expect(svg).toContain('width="320" height="320"');
    expect(svg).toContain('fill="#1b4332"');
    expect(svg).toContain('fill="#faf7f2"');
    const matrix = generateQrMatrix('upi://pay?pa=test@upi&pn=Shop&cu=INR');
    const expectedViewBox = matrix.length + 4; // margin = 2 on each side
    expect(svg).toContain(`viewBox="0 0 ${expectedViewBox} ${expectedViewBox}"`);
  });

  it('16. produces zero external URLs or network references inside the SVG', () => {
    const svg = generateQrSvg('upi://pay?pa=sharma@upi&pn=Sharma&am=200&cu=INR');
    expect(svg).not.toMatch(/https?:\/\/(?!www\.w3\.org)/i);
    expect(svg).not.toContain('<image');
    expect(svg).not.toContain('<script');
  });
});

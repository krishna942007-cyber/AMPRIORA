/**
 * Pure JavaScript QR Code Generator (Version 3 [29x29, <=53B] & Version 5 [37x37, <=106B], EC-L)
 * Generates valid, scannable QR codes for URLs up to 106 bytes with zero dependencies.
 */
window.AmprioraQR = (function () {
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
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
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(data.length + ecLen);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  function encodeData(text) {
    const rawBytes = new TextEncoder().encode(String(text || ''));
    const useV5 = rawBytes.length > 53;
    const DATA_CW = useV5 ? 108 : 55;
    const EC_CW = useV5 ? 26 : 15;
    const maxBytes = DATA_CW - 2; // 4-bit mode + 8-bit length (+ 4-bit terminator)
    const bytes = rawBytes.slice(0, maxBytes);
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);
    pushBits(0, Math.min(4, DATA_CW * 8 - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);

    const data = new Uint8Array(DATA_CW);
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      data[i >> 3] = byte;
    }
    const pads = [0xec, 0x11];
    let p = 0;
    for (let i = bits.length >> 3; i < DATA_CW; i++) {
      data[i] = pads[p % 2];
      p++;
    }
    const ec = rsEncode(data, EC_CW);
    const all = new Uint8Array(DATA_CW + EC_CW);
    all.set(data);
    all.set(ec, DATA_CW);
    return { codewords: all, size: useV5 ? 37 : 29, alignCoord: useV5 ? 30 : 22 };
  }

  function buildMatrix(text) {
    const encoded = encodeData(text);
    const size = encoded.size;
    const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const fixed = Array.from({ length: size }, () => new Uint8Array(size));

    function setModule(r, c, val, isFixed = true) {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        grid[r][c] = val ? 1 : 0;
        if (isFixed) fixed[r][c] = 1;
      }
    }

    function placeFinder(r0, c0) {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = r0 + r, cc = c0 + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const dark = inBox && (
            r === 0 || r === 6 || c === 0 || c === 6 ||
            (r >= 2 && r <= 4 && c >= 2 && c <= 4)
          );
          setModule(rr, cc, dark, true);
        }
      }
    }

    function placeAlignment(cr, cc) {
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          const dark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
          setModule(cr + r, cc + c, dark, true);
        }
      }
    }

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);
    placeAlignment(encoded.alignCoord, encoded.alignCoord);

    for (let i = 8; i < size - 8; i++) {
      setModule(6, i, i % 2 === 0, true);
      setModule(i, 6, i % 2 === 0, true);
    }
    setModule(size - 8, 8, 1, true); // Dark module

    // Reserve format info cells
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        fixed[8][i] = 1;
        fixed[i][8] = 1;
      }
    }
    for (let i = size - 8; i < size; i++) {
      fixed[8][i] = 1;
      if (i !== size - 8) fixed[i][8] = 1;
    }

    // Place data bits (mask 0: (r + c) % 2 === 0)
    const codewords = encoded.codewords;
    const bitStream = [];
    for (const cw of codewords) {
      for (let b = 7; b >= 0; b--) bitStream.push((cw >> b) & 1);
    }

    let bitIdx = 0;
    let up = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const r = up ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!fixed[r][c]) {
            const bit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
            const masked = (r + c) % 2 === 0 ? bit ^ 1 : bit;
            grid[r][c] = masked;
          }
        }
      }
      up = !up;
    }

    // Format info for EC level L (01) and Mask 0 (000) -> 0x77C4 (111011111000100)
    const fmt = 0x77c4;
    const fmtCoords1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    const fmtCoords2 = [
      [size - 1, 8], [size - 2, 8], [size - 3, 8], [size - 4, 8], [size - 5, 8], [size - 6, 8], [size - 7, 8],
      [8, size - 8], [8, size - 7], [8, size - 6], [8, size - 5], [8, size - 4], [8, size - 3], [8, size - 2], [8, size - 1]
    ];
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> (14 - i)) & 1;
      grid[fmtCoords1[i][0]][fmtCoords1[i][1]] = bit;
      grid[fmtCoords2[i][0]][fmtCoords2[i][1]] = bit;
    }

    return grid;
  }

  function toSVG(text, opts = {}) {
    const fg = opts.fg || '#121316';
    const bg = opts.bg || '#ffffff';
    const sizePx = opts.size || 176;
    const matrix = buildMatrix(text);
    const n = matrix.length;
    const pad = 2;
    const total = n + pad * 2;
    let rects = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c] === 1) {
          rects += `<rect x="${c + pad}" y="${r + pad}" width="1" height="1" rx="0.18" fill="${fg}"/>`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${sizePx}" height="${sizePx}" role="img" aria-label="Smart Portfolio QR Code"><rect width="${total}" height="${total}" rx="2" fill="${bg}"/>${rects}</svg>`;
  }

  return { toSVG };
})();

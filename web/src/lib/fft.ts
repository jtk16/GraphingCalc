// Minimal radix-2 FFT utilities for real convolution in browser

function reverseBits(x: number, bits: number): number {
  let y = 0;
  for (let i = 0; i < bits; i++) { y = (y << 1) | (x & 1); x >>>= 1; }
  return y;
}

export function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  const levels = Math.floor(Math.log2(n));
  if ((1 << levels) !== n) throw new Error('FFT length must be power of 2');
  // Bit-reversed permutation
  for (let i = 0; i < n; i++) {
    const j = reverseBits(i, levels);
    if (j > i) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr;
      const ti = im[i]; im[i] = im[j]; im[j] = ti;
    }
  }
  // Cooley–Tukey
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >>> 1;
    const theta = (-2 * Math.PI) / size;
    const wpr = Math.cos(theta);
    const wpi = Math.sin(theta);
    for (let i = 0; i < n; i += size) {
      let wr = 1, wi = 0;
      for (let j = 0; j < half; j++) {
        const k = i + j;
        const l = k + half;
        const tr = wr * re[l] - wi * im[l];
        const ti = wr * im[l] + wi * re[l];
        re[l] = re[k] - tr; im[l] = im[k] - ti;
        re[k] += tr; im[k] += ti;
        const wtmp = wr;
        wr = wtmp * wpr - wi * wpi;
        wi = wtmp * wpi + wi * wpr;
      }
    }
  }
}

export function ifft(re: Float64Array, im: Float64Array): void {
  // Conjugate
  for (let i = 0; i < re.length; i++) im[i] = -im[i];
  fft(re, im);
  // Conjugate and scale
  const n = re.length;
  for (let i = 0; i < n; i++) { re[i] = re[i] / n; im[i] = -im[i] / n; }
}

export function convolveReal(a: number[], b: number[]): number[] {
  const n = a.length, m = b.length;
  const size = nextPow2(n + m - 1);
  const are = new Float64Array(size);
  const aim = new Float64Array(size);
  const bre = new Float64Array(size);
  const bim = new Float64Array(size);
  for (let i = 0; i < n; i++) are[i] = isFinite(a[i]) ? a[i] : 0;
  for (let j = 0; j < m; j++) bre[j] = isFinite(b[j]) ? b[j] : 0;
  fft(are, aim);
  fft(bre, bim);
  // Pointwise multiply
  for (let i = 0; i < size; i++) {
    const r = are[i] * bre[i] - aim[i] * bim[i];
    const ii = are[i] * bim[i] + aim[i] * bre[i];
    are[i] = r; aim[i] = ii;
  }
  ifft(are, aim);
  const outLen = n + m - 1;
  const out = new Array(outLen);
  for (let i = 0; i < outLen; i++) out[i] = are[i];
  return out as number[];
}


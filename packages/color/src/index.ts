// TypeScript port of design/colorAudit.js — color math behind the PCS Color palette audit.
// Numbers shown in the portal must come from here.

export type Hex = `#${string}`;
export type Rgb = [number, number, number];
export type CvdMode = 'normal' | 'grayscale' | 'protanopia' | 'deuteranopia' | 'tritanopia';

export const auditedPalette: { family: string; hexes: Hex[] }[] = [
  { family: 'Yellow', hexes: ['#CDA33F', '#D4B038', '#D3AF56', '#DEB834', '#F0CB51', '#FED105'] },
  { family: 'Blue', hexes: ['#05294B', '#0F365C', '#163B6D', '#184268'] },
  { family: 'Light Blue', hexes: ['#80C8F0'] },
  { family: 'Gray', hexes: ['#9D9D9D'] },
];

export const hexToRgb = (h: string): Rgb => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toLin = (c: number) => {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const fromLin = (c: number) => {
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(1, v)) * 255);
};
export const rgbToHex = (r: number, g: number, b: number): Hex =>
  ('#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()) as Hex;
const lin = (h: string): Rgb => hexToRgb(h).map(toLin) as Rgb;

export const luminance = (h: string) => {
  const [r, g, b] = lin(h);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
export const wcag = (r: number) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'AA Large / UI' : 'Fail');

export const hsl = (h: string) => {
  const [r, g, b] = hexToRgb(h).map((x) => x / 255) as Rgb;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let hh = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hh = (hh * 60 + 360) % 360;
  }
  return { h: hh, s: s * 100, l: l * 100 };
};

const oklabLin = ([r, g, b]: Rgb): Rgb => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
export const oklch = (h: string) => {
  const [L, a, b] = oklabLin(lin(h));
  const C = Math.hypot(a, b);
  return { l: L, c: C, h: C < 1e-4 ? null : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
};

export const lab = (h: string): Rgb => {
  const [r, g, b] = lin(h);
  const X = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const Y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const Z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
};

export const deltaE2000 = (h1: string, h2: string) => {
  const [L1, a1, b1] = lab(h1), [L2, a2, b2] = lab(h2), rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Math.pow(Cb, 7) / (Math.pow(Cb, 7) + Math.pow(25, 7))));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2, C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const hp = (a: number, b: number) => (a === 0 && b === 0 ? 0 : (Math.atan2(b, a) / rad + 360) % 360);
  const h1p = hp(a1p, b1), h2p = hp(a2p, b2), dL = L2 - L1, dC = C2p - C1p;
  let dh = 0;
  if (C1p * C2p) {
    dh = h2p - h1p;
    if (dh > 180) dh -= 360;
    else if (dh < -180) dh += 360;
  }
  const dH = 2 * Math.sqrt(C1p * C2p) * Math.sin((dh / 2) * rad), Lb = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2;
  let hb = h1p + h2p;
  if (C1p * C2p) hb = Math.abs(h1p - h2p) > 180 ? (h1p + h2p + (h1p + h2p < 360 ? 360 : -360)) / 2 : (h1p + h2p) / 2;
  const T = 1 - 0.17 * Math.cos((hb - 30) * rad) + 0.24 * Math.cos(2 * hb * rad) + 0.32 * Math.cos((3 * hb + 6) * rad) - 0.2 * Math.cos((4 * hb - 63) * rad);
  const dTh = 30 * Math.exp(-Math.pow((hb - 275) / 25, 2));
  const Rc = 2 * Math.sqrt(Math.pow(Cbp, 7) / (Math.pow(Cbp, 7) + Math.pow(25, 7)));
  const Sl = 1 + (0.015 * Math.pow(Lb - 50, 2)) / Math.sqrt(20 + Math.pow(Lb - 50, 2));
  const Sc = 1 + 0.045 * Cbp, Sh = 1 + 0.015 * Cbp * T, Rt = -Math.sin(2 * dTh * rad) * Rc;
  return Math.sqrt(Math.pow(dL / Sl, 2) + Math.pow(dC / Sc, 2) + Math.pow(dH / Sh, 2) + Rt * (dC / Sc) * (dH / Sh));
};

// Brettel, Viénot & Mollon (1997), linear RGB (coefficients as in libDaltonLens)
type Cvd = { a: number[]; b: number[]; n: Rgb };
const CVD: Record<'protanopia' | 'deuteranopia' | 'tritanopia', Cvd> = {
  protanopia: { a: [0.1451, 1.20165, -0.34675, 0.10447, 0.85316, 0.04237, 0.00429, -0.00603, 1.00174], b: [0.14115, 1.16729, -0.30844, 0.10495, 0.8577, 0.03735, 0.00431, -0.00586, 1.00155], n: [0.00048, 0.00416, -0.00464] },
  deuteranopia: { a: [0.36198, 0.86755, -0.22953, 0.26099, 0.64512, 0.09389, -0.01975, 0.02686, 0.99289], b: [0.37009, 0.8854, -0.25549, 0.25767, 0.63782, 0.10451, -0.0195, 0.02595, 0.99355], n: [-0.00293, -0.00645, 0.00938] },
  tritanopia: { a: [1.01354, 0.14268, -0.15622, -0.01181, 0.87561, 0.13619, 0.07707, 0.81208, 0.11085], b: [0.93337, 0.19999, -0.13336, 0.05809, 0.82565, 0.11626, -0.37923, 1.13825, 0.24098], n: [0.0396, -0.02831, -0.01129] },
};

export const simulate = (h: string, mode?: CvdMode): Hex => {
  if (!mode || mode === 'normal') return h.toUpperCase() as Hex;
  if (mode === 'grayscale') {
    const L = oklch(h).l, v = fromLin(L * L * L);
    return rgbToHex(v, v, v);
  }
  const P = CVD[mode], c = lin(h);
  const d = c[0] * P.n[0] + c[1] * P.n[1] + c[2] * P.n[2], k = d >= 0 ? P.a : P.b;
  const m = (i: number) => fromLin(k[i * 3]! * c[0] + k[i * 3 + 1]! * c[1] + k[i * 3 + 2]! * c[2]);
  return rgbToHex(m(0), m(1), m(2));
};

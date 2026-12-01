// Ported from design/colorAudit.test.js — same reference values and tolerances.
import { describe, expect, it } from 'vitest';
import { contrast, deltaE2000, oklch, simulate } from './index';

const near = (v: number, r: number, t: number) => expect(Math.abs(v - r)).toBeLessThanOrEqual(t);

const ref: [string, number, number, number | null, number, number][] = [
  ['#CDA33F', 0.736, 0.126, 86, 2.36, 8.91], ['#D4B038', 0.769, 0.139, 92, 2.09, 10.07],
  ['#D3AF56', 0.768, 0.116, 87, 2.09, 10.04], ['#DEB834', 0.794, 0.147, 92, 1.91, 11.01],
  ['#F0CB51', 0.852, 0.144, 92, 1.57, 13.37], ['#FED105', 0.874, 0.178, 93, 1.46, 14.34],
  ['#05294B', 0.277, 0.074, 251, 14.73, 1.43], ['#0F365C', 0.328, 0.08, 251, 12.33, 1.7],
  ['#163B6D', 0.355, 0.096, 257, 11.17, 1.88], ['#184268', 0.37, 0.08, 249, 10.41, 2.02],
  ['#80C8F0', 0.8, 0.092, 234, 1.84, 11.44], ['#9D9D9D', 0.696, 0, null, 2.71, 7.74],
];

describe('OKLCH and contrast vs white/black', () => {
  it.each(ref)('%s', (h, L, C, H, w, b) => {
    const o = oklch(h);
    near(o.l, L, 0.002);
    near(o.c, C, 0.002);
    if (H != null) near(o.h!, H, 1);
    near(contrast(h, '#FFFFFF'), w, 0.02);
    near(contrast(h, '#000000'), b, 0.02);
  });
});

const dE: [string, string, number][] = [
  ['CDA33F', 'D4B038', 4.6], ['CDA33F', 'D3AF56', 3.7], ['CDA33F', 'DEB834', 6.8], ['CDA33F', 'F0CB51', 10.7],
  ['CDA33F', 'FED105', 14.0], ['D4B038', 'D3AF56', 4.0], ['D4B038', 'DEB834', 2.5], ['D4B038', 'F0CB51', 6.9],
  ['D4B038', 'FED105', 10.0], ['D3AF56', 'DEB834', 5.6], ['D3AF56', 'F0CB51', 8.2], ['D3AF56', 'FED105', 12.5],
  ['DEB834', 'F0CB51', 4.8], ['DEB834', 'FED105', 7.5], ['F0CB51', 'FED105', 5.3], ['05294B', '0F365C', 4.3],
  ['05294B', '163B6D', 6.7], ['05294B', '184268', 8.2], ['0F365C', '163B6D', 3.0], ['0F365C', '184268', 4.0],
  ['163B6D', '184268', 3.6], ['DEB834', '80C8F0', 49.0], ['DEB834', '9D9D9D', 28.2], ['80C8F0', '9D9D9D', 20.9],
];

describe('ΔE2000', () => {
  it.each(dE)('%s–%s', (a, b, v) => near(deltaE2000('#' + a, '#' + b), v, 0.2));
});

describe('pairwise contrast', () => {
  it.each([
    ['#CDA33F', '#184268', 4.41], ['#FED105', '#05294B', 10.06], ['#163B6D', '#9D9D9D', 4.12],
    ['#184268', '#9D9D9D', 3.84], ['#80C8F0', '#9D9D9D', 1.48],
  ] as const)('%s / %s', (a, b, v) => near(contrast(a, b), v, 0.02));
});

describe('simulate', () => {
  it('passes through normal and keeps gray neutral', () => {
    expect(simulate('#44799a')).toBe('#44799A');
    const g = simulate('#9D9D9D', 'grayscale');
    expect(g.slice(1, 3)).toBe(g.slice(3, 5));
  });
});

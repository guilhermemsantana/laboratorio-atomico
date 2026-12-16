import { describe, expect, it } from 'vitest';
import { layoutNucleons } from '../src/render/nucleonLayout';

/** Razão entre o maior e o menor eixo principal (raiz dos autovalores do tensor de inércia simplificado). */
function elongation(points: [number, number, number][]): number {
  const n = points.length;
  const m = [0, 0, 0].map(() => [0, 0, 0]);
  for (const p of points) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) m[a]![b]! += (p[a]! * p[b]!) / n;
  // Autovalores de matriz simétrica 3×3 (método analítico).
  const [a, b, c, d, e, f] = [m[0]![0]!, m[1]![1]!, m[2]![2]!, m[0]![1]!, m[1]![2]!, m[0]![2]!];
  const q = (a + b + c) / 3;
  const p1 = d * d + e * e + f * f;
  const p2 = (a - q) ** 2 + (b - q) ** 2 + (c - q) ** 2 + 2 * p1;
  const p = Math.sqrt(p2 / 6);
  if (p < 1e-12) return 1;
  const B = [[a - q, d, f], [d, b - q, e], [f, e, c - q]].map((r) => r.map((x) => x / p));
  const det = B[0]![0]! * (B[1]![1]! * B[2]![2]! - B[1]![2]! * B[2]![1]!) - B[0]![1]! * (B[1]![0]! * B[2]![2]! - B[1]![2]! * B[2]![0]!) + B[0]![2]! * (B[1]![0]! * B[2]![1]! - B[1]![1]! * B[2]![0]!);
  const phi = Math.acos(Math.min(1, Math.max(-1, det / 2))) / 3;
  const l1 = q + 2 * p * Math.cos(phi);
  const l3 = q + 2 * p * Math.cos(phi + (2 * Math.PI) / 3);
  return Math.sqrt(l1 / l3);
}

describe('arranjo dos núcleons', () => {
  it('fica compacto e quase esférico para qualquer A (inclusive ferro-56 e urânio-238)', () => {
    for (const [Z, N] of [[2, 2], [6, 6], [8, 8], [26, 30], [50, 70], [79, 118], [92, 146], [118, 176]] as const) {
      const slots = layoutNucleons(Z, N, 1);
      const pts = slots.map((s) => s.position);
      const A = Z + N;
      expect(slots).toHaveLength(A);
      expect(slots.filter((s) => s.kind === 'proton')).toHaveLength(Z);
      // Raio do arranjo ∝ A^(1/3): o núcleon mais distante fica perto do raio de uma esfera com A núcleons.
      const rMax = Math.max(...pts.map((p) => Math.hypot(...p)));
      expect(rMax).toBeLessThan(1.9 * Math.cbrt(A) * 1.0);
      if (A >= 12) expect(elongation(pts)).toBeLessThan(1.25);
      // Nenhum par de núcleons sobreposto além do encosto leve.
      for (let i = 0; i < pts.length; i++)
        for (let j = i + 1; j < pts.length; j++) expect(Math.hypot(pts[i]![0] - pts[j]![0], pts[i]![1] - pts[j]![1], pts[i]![2] - pts[j]![2])).toBeGreaterThan(1.8);
    }
  });

  it('é determinístico e centrado', () => {
    const a = layoutNucleons(26, 30, 1);
    expect(layoutNucleons(26, 30, 1)).toEqual(a);
    const c = a.reduce<[number, number, number]>((s, x) => [s[0] + x.position[0], s[1] + x.position[1], s[2] + x.position[2]], [0, 0, 0]);
    for (const v of c) expect(Math.abs(v / a.length)).toBeLessThan(1e-9);
  });
});

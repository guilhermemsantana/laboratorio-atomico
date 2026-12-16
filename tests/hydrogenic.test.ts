import { describe, expect, it } from 'vitest';
import { generalizedLaguerre, radialCutoff, radialProbabilityDensity, radialWavefunction } from '../src/physics/hydrogenic';

/** Integral numérica por Simpson em [0, rMax]. */
function integrate(f: (r: number) => number, rMax: number, steps = 20000): number {
  const h = rMax / steps;
  let s = f(0) + f(rMax);
  for (let i = 1; i < steps; i++) s += f(i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
}

describe('funções de onda radiais hidrogenoides', () => {
  it('R₁₀ coincide com a forma fechada 2 Z^(3/2) e^(−Zr)', () => {
    for (const Z of [1, 2, 3]) {
      for (const r of [0, 0.3, 1, 2.5, 6]) {
        expect(radialWavefunction(1, 0, Z, r)).toBeCloseTo(2 * Z ** 1.5 * Math.exp(-Z * r), 12);
      }
    }
  });

  it('R₂₁ coincide com a forma fechada (1/(2√6)) r e^(−r/2) para Z = 1', () => {
    for (const r of [0.5, 2, 5]) {
      expect(radialWavefunction(2, 1, 1, r)).toBeCloseTo((1 / (2 * Math.sqrt(6))) * r * Math.exp(-r / 2), 12);
    }
  });

  it('é normalizada: ∫ r² R² dr = 1 para todo n ≤ 5, l < n (erro < 10⁻⁶)', () => {
    for (let n = 1; n <= 5; n++) {
      for (let l = 0; l < n; l++) {
        for (const Z of [1, 2]) {
          const total = integrate((r) => radialProbabilityDensity(n, l, Z, r), radialCutoff(n, Z));
          expect(Math.abs(total - 1)).toBeLessThan(1e-6);
        }
      }
    }
  });

  it('tem n − l − 1 nós radiais', () => {
    for (let n = 1; n <= 5; n++) {
      for (let l = 0; l < n; l++) {
        const rMax = radialCutoff(n, 1);
        let nodes = 0;
        let prev = radialWavefunction(n, l, 1, 1e-6);
        for (let i = 1; i <= 50000; i++) {
          const cur = radialWavefunction(n, l, 1, (i / 50000) * rMax);
          if (Math.sign(cur) !== Math.sign(prev) && Math.abs(cur) > 1e-14) nodes++;
          if (Math.abs(cur) > 1e-14) prev = cur;
        }
        expect(nodes).toBe(n - l - 1);
      }
    }
  });

  it('o raio mais provável do 1s é a₀/Z', () => {
    let best = 0;
    let bestR = 0;
    for (let r = 0.001; r < 5; r += 0.001) {
      const p = radialProbabilityDensity(1, 0, 1, r);
      if (p > best) [best, bestR] = [p, r];
    }
    expect(bestR).toBeCloseTo(1, 2);
  });

  it('polinômios de Laguerre generalizados batem com casos conhecidos', () => {
    expect(generalizedLaguerre(1, 1, 2)).toBeCloseTo(0); // L₁¹(x) = 2 − x
    expect(generalizedLaguerre(2, 1, 1)).toBeCloseTo(0.5 * (1 - 6 + 6)); // L₂¹(x) = (x² − 6x + 6)/2
  });
});

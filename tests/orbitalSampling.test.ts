import { describe, expect, it } from 'vitest';
import { cumulativeRadial1s } from '../src/physics/hydrogenic';
import { sampleOrbitalPoints, sampleRadii } from '../src/physics/orbitalSampling';
import { ksPValue, ksStatistic } from './stats';

describe('amostragem de Monte Carlo do orbital 1s', () => {
  it('histograma radial de 100 mil pontos segue P(r) = 4r²e^(−2r) (Kolmogorov-Smirnov, p > 0,01)', () => {
    const n = 100_000;
    const points = sampleOrbitalPoints({ Z: 1, n: 1, l: 0, m: 0, count: n, seed: 2026 });
    const radii = new Float64Array(n);
    for (let i = 0; i < n; i++) radii[i] = Math.hypot(points[3 * i]!, points[3 * i + 1]!, points[3 * i + 2]!);
    const d = ksStatistic(radii, (r) => cumulativeRadial1s(1, r));
    const p = ksPValue(d, n);
    expect(p).toBeGreaterThan(0.01);
  });

  it('vale para outras sementes e para íons de um elétron (He⁺, Z = 2)', () => {
    for (const [Z, seed] of [[1, 1], [1, 99], [2, 7]] as const) {
      const radii = sampleRadii({ Z, n: 1, l: 0, m: 0, count: 50_000, seed });
      expect(ksPValue(ksStatistic(radii, (r) => cumulativeRadial1s(Z, r)), radii.length)).toBeGreaterThan(0.01);
    }
  });

  it('o raio médio é 3/2 a₀ (valor exato ⟨r⟩ do 1s)', () => {
    const radii = sampleRadii({ Z: 1, n: 1, l: 0, m: 0, count: 200_000, seed: 3 });
    const mean = radii.reduce((a, b) => a + b, 0) / radii.length;
    expect(mean).toBeCloseTo(1.5, 2);
  });

  it('a nuvem é isotrópica (orbital s não tem direção preferida)', () => {
    const n = 100_000;
    const pts = sampleOrbitalPoints({ Z: 1, n: 1, l: 0, m: 0, count: n, seed: 5 });
    const second = [0, 0, 0];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) second[k]! += pts[3 * i + k]! ** 2;
    // ⟨x²⟩ = ⟨y²⟩ = ⟨z²⟩ = ⟨r²⟩/3 = 1 a₀² para o 1s.
    for (const s of second) expect(s / n).toBeCloseTo(1, 1);
  });

  it('é determinística: mesma semente ⇒ mesmos pontos', () => {
    const a = sampleOrbitalPoints({ Z: 1, n: 1, l: 0, m: 0, count: 1000, seed: 42 });
    const b = sampleOrbitalPoints({ Z: 1, n: 1, l: 0, m: 0, count: 1000, seed: 42 });
    const c = sampleOrbitalPoints({ Z: 1, n: 1, l: 0, m: 0, count: 1000, seed: 43 });
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('recusa orbitais p/d/f em vez de desenhar algo errado (chegam na Fase 3)', () => {
    expect(() => sampleOrbitalPoints({ Z: 1, n: 2, l: 1, m: 0, count: 10, seed: 1 })).toThrow(/Fase 3/);
    expect(() => sampleOrbitalPoints({ Z: 1, n: 1, l: 1, m: 0, count: 10, seed: 1 })).toThrow(/inválidos/);
  });
});

describe('esferas de probabilidade', () => {
  it('batem com a distribuição acumulada exata do 1s', async () => {
    const { radiusEnclosingProbability } = await import('../src/physics/orbitalSampling');
    for (const p of [0.5, 0.9, 0.99]) {
      for (const Z of [1, 2]) {
        const r = radiusEnclosingProbability(1, 0, Z, p);
        expect(cumulativeRadial1s(Z, r)).toBeCloseTo(p, 5);
      }
    }
    // Valores de referência para o hidrogênio (em a₀): 50 % ≈ 1,34; 90 % ≈ 2,66; 99 % ≈ 4,20.
    expect(radiusEnclosingProbability(1, 0, 1, 0.9)).toBeCloseTo(2.661, 2);
  });
});

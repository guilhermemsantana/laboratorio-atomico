import { describe, expect, it } from 'vitest';
import { parseConfiguration } from '../src/physics/configuration';
import { effectiveNuclearCharge, slaterShielding } from '../src/physics/slater';
import { referenceShell } from '../src/physics/referenceShell';
import { radiusEnclosingProbability } from '../src/physics/orbitalSampling';
import { referenceShellOf } from '../src/render/referenceShellOf';
import { labelStepPm } from '../src/render/AxesView';
import { MAX_Z } from '../src/scene/types';

const zeff = (Z: number, conf: string, n: number, l: number) => effectiveNuclearCharge(Z, parseConfiguration(conf), { n, l });

describe('regras de Slater', () => {
  // Valores clássicos dos livros de química geral (ex.: Atkins, Housecroft).
  it('hélio 1s: 2 − 0,30 = 1,70', () => expect(zeff(2, '1s2', 1, 0)).toBeCloseTo(1.7, 10));
  it('carbono, nitrogênio e oxigênio 2p: 3,25; 3,90; 4,55', () => {
    expect(zeff(6, '[He] 2s2 2p2', 2, 1)).toBeCloseTo(3.25, 10);
    expect(zeff(7, '[He] 2s2 2p3', 2, 1)).toBeCloseTo(3.9, 10);
    expect(zeff(8, '[He] 2s2 2p4', 2, 1)).toBeCloseTo(4.55, 10);
  });
  it('sódio 3s: 11 − (8 × 0,85 + 2 × 1) = 2,20', () => expect(zeff(11, '[Ne] 3s1', 3, 0)).toBeCloseTo(2.2, 10));
  it('zinco: 4s = 4,35 (o 3d blinda como camada n − 1) e 3d = 8,85 (o 4s não blinda o 3d)', () => {
    expect(zeff(30, '[Ar] 3d10 4s2', 4, 0)).toBeCloseTo(4.35, 10);
    expect(zeff(30, '[Ar] 3d10 4s2', 3, 2)).toBeCloseTo(8.85, 10);
  });
  it('um elétron sozinho não se blinda', () => expect(slaterShielding(parseConfiguration('1s1'), { n: 1, l: 0 })).toBe(0));
  it('recusa subnível vazio', () => expect(() => zeff(6, '[He] 2s2 2p2', 3, 0)).toThrow(RangeError));
});

describe('orbital de referência das esferas e dos eixos', () => {
  it('hidrogênio: 1s exato, com os mesmos raios de antes', () => {
    const ref = referenceShell(1, parseConfiguration('1s1'))!;
    expect(ref).toMatchObject({ n: 1, l: 0, nature: 'exact', charge: 1 });
    expect(ref.radii[0.99]).toBeCloseTo(radiusEnclosingProbability(1, 0, 1, 0.99), 10);
  });

  it('íon de um elétron (Li²⁺) é exato, com Z real', () => {
    const ref = referenceShellOf({ protons: 3, neutrons: 4, electrons: 1 })!;
    expect(ref).toMatchObject({ label: '1s', nature: 'exact', charge: 3 });
  });

  it('sódio: o mais externo é o 3s, com Zef de Slater, rotulado como aproximação', () => {
    const ref = referenceShellOf({ protons: 11, neutrons: 12, electrons: 11 })!;
    expect(ref).toMatchObject({ label: '3s', nature: 'approximation' });
    expect(ref.charge).toBeCloseTo(2.2, 10);
  });

  it('ferro: o 4s é mais externo que o 3d', () => {
    expect(referenceShellOf({ protons: 26, neutrons: 30, electrons: 26 })!.label).toBe('4s');
  });

  it('cátion encolhe e ânion cresce em relação ao átomo neutro', () => {
    const r = (Z: number, e: number) => referenceShellOf({ protons: Z, neutrons: Z, electrons: e })!.radii[0.99];
    expect(r(11, 10)).toBeLessThan(r(11, 11)); // Na⁺ < Na
    expect(r(17, 18)).toBeGreaterThan(r(17, 17)); // Cl⁻ > Cl
    expect(r(1, 2)).toBeGreaterThan(r(1, 1)); // H⁻ > H
  });

  it('esferas em ordem 50 % < 90 % < 99 % e raios finitos para os 118 elementos neutros', () => {
    for (let Z = 1; Z <= MAX_Z; Z++) {
      const ref = referenceShellOf({ protons: Z, neutrons: Z, electrons: Z });
      expect(ref, `Z = ${Z}`).not.toBeNull();
      const { radii } = ref!;
      expect(radii[0.5]).toBeLessThan(radii[0.9]);
      expect(radii[0.9]).toBeLessThan(radii[0.99]);
      expect(Number.isFinite(radii[0.99]) && radii[0.99] > 0).toBe(true);
    }
  });

  it('elétrons demais para o núcleo: carga limitada e marcada, sem quebrar', () => {
    const ref = referenceShellOf({ protons: 1, neutrons: 0, electrons: 10 })!;
    expect(ref.chargeClamped).toBe(true);
    expect(Number.isFinite(ref.radii[0.99])).toBe(true);
  });

  it('sem elétrons ou sem núcleo não há esferas', () => {
    expect(referenceShellOf({ protons: 6, neutrons: 6, electrons: 0 })).toBeNull();
    expect(referenceShellOf({ protons: 0, neutrons: 1, electrons: 0 })).toBeNull();
    expect(referenceShellOf({ protons: 0, neutrons: 0, electrons: 2 })).toBeNull();
  });
});

describe('passo das marcas dos eixos', () => {
  it('hidrogênio continua com rótulos a cada 100 pm', () => expect(labelStepPm(560)).toBe(100));
  it('átomos grandes ganham passo maior, com no máximo 8 rótulos', () => {
    expect(labelStepPm(1500)).toBe(200);
    expect(labelStepPm(3000)).toBe(500);
    expect(3000 / labelStepPm(3000)).toBeLessThanOrEqual(8);
  });
});

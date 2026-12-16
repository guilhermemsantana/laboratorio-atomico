import { describe, expect, it } from 'vitest';
import { getElement } from '../src/data';
import { deriveIdentity } from '../src/physics/identity';
import { atomIdentity } from '../src/scene/derived';

const id = (protons: number, neutrons: number, electrons: number) => atomIdentity({ protons, neutrons, electrons });

describe('identidade do átomo', () => {
  it('hidrogênio-1 neutro, estável', () => {
    const h = id(1, 0, 1);
    expect(h.case).toBe('atom');
    expect(h.label).toBe('Hidrogênio-1');
    expect(h.element?.symbol).toBe('H');
    expect(h.massNumber).toBe(1);
    expect(h.charge).toBe(0);
    expect(h.nuclideStatus).toEqual({ kind: 'stable' });
    expect(h.nuclideNotation).toBe('¹H');
  });

  it('trítio é radioativo com meia-vida de 12,32 anos', () => {
    const t = id(1, 2, 1);
    expect(t.label).toBe('Hidrogênio-3');
    expect(t.nuclideStatus).toMatchObject({ kind: 'radioactive', halfLifeDisplay: { value: 12.32, unit: 'anos' } });
  });

  it('íons: cátion e ânion', () => {
    expect(id(11, 12, 10).label).toBe('Íon sódio Na⁺');
    expect(id(1, 0, 2).label).toBe('Íon hidrogênio H⁻');
    expect(id(8, 8, 10).warnings.map((w) => w.code)).toContain('multiply-charged-anion');
    expect(id(26, 30, 24).charge).toBe(2);
  });

  it('casos de borda', () => {
    expect(id(0, 0, 0).case).toBe('empty');
    expect(id(0, 1, 0)).toMatchObject({ case: 'free-neutrons', label: 'Nêutron livre' });
    expect(id(0, 0, 1)).toMatchObject({ case: 'free-electrons', label: 'Elétron livre, sem núcleo' });
    expect(id(2, 2, 0)).toMatchObject({ case: 'bare-nucleus', label: 'Núcleo de hélio-4, sem elétrons', charge: 2 });
  });

  it('com cobertura completa da IAEA, núcleo ausente da lista é "não observado"', () => {
    expect(id(1, 9, 1).nuclideStatus.kind).toBe('not-observed');
    expect(id(1, 9, 1).warnings.map((w) => w.code)).toContain('nuclide-not-observed');
    expect(id(6, 8, 6).nuclideStatus.kind).toBe('radioactive');
  });

  it('sem cobertura completa, não afirma "não observado": mostra "dado indisponível"', () => {
    const d = deriveIdentity({ protons: 1, neutrons: 9, electrons: 1, element: getElement(1), nuclide: { kind: 'unavailable' } });
    expect(d.nuclideStatus.kind).toBe('unavailable');
    expect(d.warnings.map((w) => w.code)).not.toContain('nuclide-not-observed');
  });
});

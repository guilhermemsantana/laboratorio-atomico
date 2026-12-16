import { describe, expect, it } from 'vitest';
import { getElement, type Element } from '../src/data';
import { deriveIdentity, ionLabel } from '../src/physics/identity';

/** Elemento dos dados com campos substituídos (o teste não depende do JSON atual). */
const withFields = (Z: number, fields: Partial<Element>): Element => ({ ...getElement(Z)!, ...fields });
const ident = (Z: number, N: number, electrons: number, element: Element | null = getElement(Z)) =>
  deriveIdentity({ protons: Z, neutrons: N, electrons, element, nuclide: { kind: 'unavailable' } });

describe('nomes de íons', () => {
  it('cátions levam o nome do elemento', () => {
    expect(ionLabel(11, 'Sódio', 'Na', 1)).toBe('Íon sódio Na⁺');
    expect(ionLabel(26, 'Ferro', 'Fe', 3)).toBe('Íon ferro Fe³⁺');
  });

  it('ânions usam o nome consagrado (-eto, óxido)', () => {
    expect(ionLabel(17, 'Cloro', 'Cl', -1)).toBe('Íon cloreto Cl⁻');
    expect(ionLabel(8, 'Oxigênio', 'O', -2)).toBe('Íon óxido O²⁻');
    expect(ionLabel(1, 'Hidrogênio', 'H', -1)).toBe('Íon hidreto H⁻');
    expect(ionLabel(7, 'Nitrogênio', 'N', -3)).toBe('Íon nitreto N³⁻');
  });

  it('ânion em carga diferente da usual indica a carga, como a IUPAC', () => {
    expect(ionLabel(8, 'Oxigênio', 'O', -1)).toBe('Íon óxido(1−) O⁻');
  });

  it('ânion sem nome consagrado fica "Íon <elemento>"', () => {
    expect(ionLabel(11, 'Sódio', 'Na', -1)).toBe('Íon sódio Na⁻');
  });

  it('a identidade marca cátion ou ânion', () => {
    expect(ident(11, 12, 10)).toMatchObject({ case: 'ion', ionKind: 'cation' });
    expect(ident(17, 18, 18)).toMatchObject({ case: 'ion', ionKind: 'anion', label: 'Íon cloreto Cl⁻' });
    expect(ident(6, 6, 6).ionKind).toBeNull();
    expect(ident(2, 2, 0).ionKind).toBeNull();
  });
});

describe('afinidade eletrônica de ânions com um elétron extra', () => {
  it('afinidade positiva: sem aviso', () => {
    const cl = withFields(17, { electronAffinityEv: { value: 3.6, source: 'fonte-teste' } });
    expect(ident(17, 18, 18, cl).warnings).toEqual([]);
  });

  it('afinidade não positiva: o ânion isolado não fica ligado', () => {
    const x = withFields(7, { electronAffinityEv: { value: -0.07, source: 'fonte-teste' } });
    expect(ident(7, 7, 8, x).warnings.map((w) => w.code)).toContain('unbound-anion');
  });

  it('sem dado: diz "dado indisponível" em vez de afirmar', () => {
    const x = withFields(2, { electronAffinityEv: null });
    const w = ident(2, 2, 3, x).warnings.find((w) => w.code === 'electron-affinity-unavailable');
    expect(w?.message).toMatch(/dado indisponível/);
  });
});

describe('configuração eletrônica na identidade', () => {
  it('átomo com elétrons tem configuração', () => {
    const c = ident(11, 12, 11).configuration;
    expect(c.kind).toBe('ok');
    if (c.kind === 'ok') expect(c.configuration.abbreviated).toBe('[Ne] 3s¹');
  });

  it('casos de borda', () => {
    expect(ident(0, 1, 0, null).configuration.kind).toBe('no-nucleus');
    expect(ident(0, 0, 2, null).configuration.kind).toBe('no-nucleus');
    expect(ident(2, 2, 0).configuration.kind).toBe('no-electrons');
    expect(ident(1, 0, 130).warnings.map((w) => w.code)).toContain('configuration-beyond-model');
  });
});

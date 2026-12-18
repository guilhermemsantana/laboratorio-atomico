import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import constants from '../src/data/constants.json';
import elements from '../src/data/elements.json';
import nuclides from '../src/data/nuclides.json';
import { validateDatasets } from '../src/data/validation';
import { mapDecayMode, parseIaeaGroundStates } from '../scripts/data/sources/iaea';
import { parsePubchem } from '../scripts/data/sources/pubchem';
import { PROTON_RADIUS_BOHR } from '../src/physics/units';

describe('dados embarcados', () => {
  it('passam na validação (esquemas, fontes, faixas)', () => {
    expect(validateDatasets({ elements, nuclides, constants })).toEqual([]);
  });

  it('a validação detecta fonte não declarada e elemento faltando', () => {
    const broken = structuredClone(elements);
    broken.elements[0]!.name.source = 'fonte-inventada';
    broken.elements.pop();
    const errors = validateDatasets({ elements: broken, nuclides, constants });
    expect(errors.some((e) => e.includes('fonte-inventada'))).toBe(true);
    expect(errors.some((e) => e.includes('118'))).toBe(true);
  });

  it('a validação recusa estável com modo de decaimento', () => {
    const broken = structuredClone(nuclides);
    const stable = broken.nuclides.find((n) => n.halfLife?.value.kind === 'stable')!;
    stable.decayModes = { value: [{ mode: 'alpha', branchingPercent: 100 }], source: stable.halfLife!.source };
    expect(validateDatasets({ elements, nuclides: broken, constants }).some((e) => e.includes('estável'))).toBe(true);
  });

  it('raio do próton em a₀ tem a ordem de grandeza certa (~1,6 × 10⁻⁵)', () => {
    expect(PROTON_RADIUS_BOHR).toBeGreaterThan(1.5e-5);
    expect(PROTON_RADIUS_BOHR).toBeLessThan(1.7e-5);
  });
});

// Fixture com o FORMATO da API da IAEA (colunas reais); serve para testar o parser, não como fonte de dados.
describe('adaptador IAEA', () => {
  const parsed = parseIaeaGroundStates(readFileSync(new URL('./fixtures/iaea-format-sample.csv', import.meta.url), 'utf8'));

  it('converte massa (µu → u), abundância, meia-vida e modos', () => {
    const h1 = parsed.find((n) => n.Z === 1 && n.N === 0)!;
    expect(h1.atomicMassU?.value).toBeCloseTo(1.007825031898, 10);
    expect(h1.halfLife?.value).toEqual({ kind: 'stable' });
    expect(h1.naturalAbundancePercent?.value.value).toBe(99.9855);

    const k40 = parsed.find((n) => n.Z === 19 && n.N === 21)!;
    expect(k40.halfLife?.value).toMatchObject({ kind: 'radioactive', display: { value: 1.248e9, unit: 'anos' } });
    expect(k40.decayModes?.value).toEqual([
      { mode: 'beta-minus', branchingPercent: 89.28 },
      { mode: 'electron-capture', branchingPercent: 10.72 },
    ]);
    expect(k40.bindingEnergyPerNucleonKeV?.value).toBeCloseTo(8538.0258);
  });

  it('estável com decaimento só previsto (Se-80, beta duplo) fica sem modos', () => {
    const se80 = parsed.find((n) => n.Z === 34 && n.N === 46)!;
    expect(se80.halfLife?.value).toEqual({ kind: 'stable' });
    expect(se80.decayModes?.value).toEqual([]);
  });

  it('limite de meia-vida (operator_hl = GT) não vira valor exato', () => {
    const ne34 = parsed.find((n) => n.Z === 10 && n.N === 24)!;
    expect(ne34.halfLife?.value).toEqual({ kind: 'radioactive', seconds: null, display: null });
    expect(ne34.halfLife?.note).toContain('maior que 60 ns');
    expect(ne34.decayModes?.value.map((d) => d.mode)).toEqual(['beta-minus', 'other', 'other']);
  });

  it('radioativo sem modo listado: modos indisponíveis; largura em MeV só em segundos', () => {
    const h6 = parsed.find((n) => n.Z === 1 && n.N === 5)!;
    expect(h6.halfLife?.value).toMatchObject({ kind: 'radioactive', display: null });
    expect(h6.decayModes).toBeNull();
  });

  it('mapeia códigos de decaimento', () => {
    expect(mapDecayMode('A')).toBe('alpha');
    expect(mapDecayMode('EC+B+')).toBe('beta-plus-or-electron-capture');
    expect(mapDecayMode('2P')).toBe('other');
  });
});

describe('adaptador PubChem', () => {
  it('converte as colunas e descarta valores vazios', () => {
    const json = JSON.stringify({
      Table: {
        Columns: { Column: ['AtomicNumber', 'Symbol', 'Electronegativity', 'StandardState', 'YearDiscovered', 'OxidationStates', 'MeltingPoint'] },
        Row: [{ Cell: ['1', 'H', '2.2', 'Gas', '1766', '+1, -1', '13.81'] }, { Cell: ['6', 'C', '', 'Solid', 'Ancient', '+4, +2, -4', ''] }],
      },
    });
    const map = parsePubchem(json);
    expect(map.get(1)).toMatchObject({
      electronegativityPauling: { value: 2.2 },
      standardState: { value: 'gas' },
      yearDiscovered: { value: 1766 },
      oxidationStates: { value: [1, -1] },
      meltingPointK: { value: 13.81 },
    });
    expect(map.get(6)).toMatchObject({ electronegativityPauling: null, yearDiscovered: { value: 'antiquity' }, meltingPointK: null });
  });

  it('estado e configuração previstos não viram medida', () => {
    const json = JSON.stringify({
      Table: {
        Columns: { Column: ['AtomicNumber', 'StandardState', 'ElectronConfiguration'] },
        Row: [{ Cell: ['118', 'Expected to be a Gas', '[Rn]7s2 7p6 5f14 6d10 (predicted)'] }],
      },
    });
    const og = parsePubchem(json).get(118)!;
    expect(og.standardState).toBeNull();
    expect(og.groundStateConfiguration?.value).toBe('[Rn] 7s2 7p6 5f14 6d10');
    expect(og.groundStateConfiguration?.predicted).toBe(true);
    expect(og.groundStateConfiguration?.note).toMatch(/teórica/);
  });
});

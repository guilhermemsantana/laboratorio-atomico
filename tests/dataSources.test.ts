import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ciaawTableYear, parseCiaaw, parseValueWithUncertainty } from '../scripts/data/sources/ciaaw';
import { normalizeNistConfiguration, parseNistGroundConfigurations } from '../scripts/data/sources/nist-asd';
import { blockOf, groupOf, periodOf } from '../scripts/data/sources/periodic-layout';
import { attribute, parsePubchemView } from '../scripts/data/sources/pubchem-attribution';
import { normalizePubchemConfiguration } from '../scripts/data/sources/pubchem';
import { getElement, mostAbundantNuclide } from '../src/data';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

// Fixtures: trechos das respostas reais das fontes (dez/2026); testam o parser, não são fonte de dados.
describe('adaptador CIAAW', () => {
  const full = fixture('ciaaw-format-sample.htm');
  const map = parseCiaaw(full, fixture('ciaaw-abridged-format-sample.htm'));

  it('lê intervalo, valor com incerteza e "—"', () => {
    expect(map.get(1)).toEqual({
      conventional: 1.008,
      conventionalUncertainty: 0.0002,
      interval: [1.00784, 1.00811],
      uncertainty: null,
      value: null,
    });
    expect(map.get(2)).toMatchObject({ conventional: 4.0026, value: 4.002602, uncertainty: 0.000002, interval: null });
    expect(map.get(81)?.interval).toEqual([204.382, 204.385]);
    expect(map.get(90)).toMatchObject({ value: 232.0377, uncertainty: 0.0004 });
    expect(map.has(43)).toBe(false);
  });

  it('lê o ano da tabela', () => expect(ciaawTableYear(full)).toBe('2024'));

  it('incerteza entre parênteses vale nas últimas casas', () => {
    expect(parseValueWithUncertainty('238.028 91(3)')).toEqual({ value: 238.02891, uncertainty: 0.00003 });
    expect(parseValueWithUncertainty('[1.007 84, 1.008 11]')).toBeNull();
  });
});

describe('adaptador NIST ASD', () => {
  it('normaliza a configuração com contagens explícitas', () => {
    expect(normalizeNistConfiguration('1s')).toBe('1s1');
    expect(normalizeNistConfiguration('[Ar].3d5.4s')).toBe('[Ar] 3d5 4s1');
    expect(normalizeNistConfiguration('[Xe].4f.5d.6s2')).toBe('[Xe] 4f1 5d1 6s2');
    expect(normalizeNistConfiguration('[Cd].5p')).toBe('[Kr] 4d10 5s2 5p1');
    expect(normalizeNistConfiguration('[Hg].6p3')).toBe('[Xe] 4f14 5d10 6s2 6p3');
    expect(normalizeNistConfiguration('???')).toBeNull();
  });

  it('pega só os átomos neutros do CSV', () => {
    const map = parseNistGroundConfigurations(fixture('nist-asd-format-sample.csv'));
    expect(map.get(1)).toBe('1s1');
    expect(map.get(24)).toBe('[Ar] 3d5 4s1');
    expect(map.get(29)).toBe('[Ar] 3d10 4s1');
    expect(map.get(103)).toBe('[Rn] 5f14 7s2 7p1');
  });

  it('normaliza a configuração do PubChem', () => {
    expect(normalizePubchemConfiguration('[Rn]7s2 7p6 5f14 6d10 (predicted)')).toBe('[Rn] 7s2 7p6 5f14 6d10');
    expect(normalizePubchemConfiguration('1s1')).toBe('1s1');
  });
});

describe('grupo, período e bloco', () => {
  it.each([
    [1, 1, 1, 's'],
    [2, 18, 1, 's'],
    [5, 13, 2, 'p'],
    [26, 8, 4, 'd'],
    [56, 2, 6, 's'],
    [57, null, 6, 'f'],
    [70, null, 6, 'f'],
    [71, null, 6, 'd'],
    [72, 4, 6, 'd'],
    [103, null, 7, 'd'],
    [118, 18, 7, 'p'],
  ])('Z=%i → grupo %s, período %i, bloco %s', (Z, group, period, block) => {
    expect(groupOf(Z)).toBe(group);
    expect(periodOf(Z)).toBe(period);
    expect(blockOf(Z)).toBe(block);
  });
});

describe('atribuição campo a campo do PubChem', () => {
  const entries = parsePubchemView(fixture('pubchem-view-fe-sample.json'));

  it('acha a fonte original pelo valor, com prioridade entre fontes', () => {
    expect(attribute(entries, 'meltingPointK', 1811)).toBe('jlab-via-pubchem');
    expect(attribute(entries, 'electronAffinityEv', 0.163)).toBe('pubchem-elements');
    // 1,83 aparece no Los Alamos e no PubChem Elements: vale a ordem de prioridade.
    expect(attribute(entries, 'electronegativityPauling', 1.83)).toBe('lanl-via-pubchem');
    expect(attribute(entries, 'oxidationStates', [3, 2])).toBe('jlab-via-pubchem');
    expect(attribute(entries, 'standardState', 'solid')).toBe('jlab-via-pubchem');
    expect(attribute(entries, 'groundStateConfiguration', '[Ar] 3d6 4s2')).toBe('nist-pml-via-pubchem');
  });

  it('valor sem correspondência fica sem fonte original', () => {
    expect(attribute(entries, 'meltingPointK', 1234)).toBeNull();
  });
});

describe('dados embarcados da frente E', () => {
  it('massas atômicas padrão do CIAAW', () => {
    expect(getElement(26)?.standardAtomicWeight?.value).toMatchObject({ value: 55.845, uncertainty: 0.002 });
    expect(getElement(6)?.standardAtomicWeight?.value.interval).toEqual([12.0096, 12.0116]);
    expect(getElement(43)?.standardAtomicWeight).toBeNull();
  });

  it('configurações irregulares vêm do NIST', () => {
    expect(getElement(24)?.groundStateConfiguration).toMatchObject({ value: '[Ar] 3d5 4s1', source: 'nist-asd' });
    expect(getElement(46)?.groundStateConfiguration?.value).toBe('[Kr] 4d10');
    expect(getElement(79)?.groundStateConfiguration?.value).toBe('[Xe] 4f14 5d10 6s1');
    expect(getElement(118)?.groundStateConfiguration?.predicted).toBe(true);
  });

  it('categoria usa slugs estáveis', () => {
    expect(getElement(11)?.category?.value).toBe('alkali-metal');
    expect(getElement(10)?.category?.value).toBe('noble-gas');
  });

  it('isótopo mais comum (D7)', () => {
    expect(mostAbundantNuclide(6)).toMatchObject({ reason: 'natural-abundance', nuclide: { Z: 6, N: 6 } });
    expect(mostAbundantNuclide(26)?.nuclide.N).toBe(30);
    const tc = mostAbundantNuclide(43);
    expect(tc?.reason).toBe('longest-half-life');
    expect(tc?.nuclide.Z).toBe(43);
    expect(mostAbundantNuclide(200)).toBeNull();
  });
});

describe('cátions +1 com dado do NIST (D11)', () => {
  it('Fe⁺ usa a configuração publicada; Fe²⁺ cai na regra', async () => {
    const { electronConfiguration } = await import('../src/physics/configuration');
    const fe = getElement(26)!;
    const input = { Z: 26, neutralFromData: fe.groundStateConfiguration, cationFromData: fe.cationGroundStateConfiguration };
    const plus1 = electronConfiguration({ ...input, electrons: 25 });
    expect(plus1).toMatchObject({ kind: 'ok', configuration: { basis: 'data', abbreviated: expect.stringContaining('3d') } });
    if (plus1.kind === 'ok') expect(plus1.configuration.sourceText).toBe('[Ar] 3d6 4s1');
    const plus2 = electronConfiguration({ ...input, electrons: 24 });
    expect(plus2).toMatchObject({ kind: 'ok', configuration: { basis: 'ion-rule' } });
  });

  it('cátion de Lr é marcado como teórico', () => {
    expect(getElement(103)?.cationGroundStateConfiguration).toMatchObject({ value: '[Rn] 5f14 7s2', predicted: true });
    expect(getElement(1)?.cationGroundStateConfiguration).toBeNull();
  });
});

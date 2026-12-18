import { describe, expect, it } from 'vitest';
import { getElement } from '../src/data';
import {
  allElements,
  categoryOf,
  defaultIsotope,
  describePlacement,
  gridPosition,
  normalize,
  searchElements,
} from '../src/ui/periodicTable';

describe('posição na tabela periódica', () => {
  it('coloca elementos conhecidos nos lugares certos', () => {
    expect(gridPosition(1)).toEqual({ row: 1, col: 1 });
    expect(gridPosition(2)).toEqual({ row: 1, col: 18 });
    expect(gridPosition(5)).toEqual({ row: 2, col: 13 });
    expect(gridPosition(11)).toEqual({ row: 3, col: 1 });
    expect(gridPosition(26)).toEqual({ row: 4, col: 8 }); // Fe, grupo 8
    expect(gridPosition(54)).toEqual({ row: 5, col: 18 }); // Xe
    expect(gridPosition(57)).toEqual({ row: 9, col: 3 }); // La
    expect(gridPosition(71)).toEqual({ row: 9, col: 17 }); // Lu
    expect(gridPosition(72)).toEqual({ row: 6, col: 4 }); // Hf
    expect(gridPosition(79)).toEqual({ row: 6, col: 11 }); // Au
    expect(gridPosition(89)).toEqual({ row: 10, col: 3 }); // Ac
    expect(gridPosition(104)).toEqual({ row: 7, col: 4 }); // Rf
    expect(gridPosition(118)).toEqual({ row: 7, col: 18 }); // Og
  });

  it('os 118 elementos ocupam 118 casas diferentes', () => {
    const seen = new Set<string>();
    for (let Z = 1; Z <= 118; Z++) {
      const p = gridPosition(Z);
      expect(p.col).toBeGreaterThanOrEqual(1);
      expect(p.col).toBeLessThanOrEqual(18);
      seen.add(`${p.row}-${p.col}`);
    }
    expect(seen.size).toBe(118);
  });

  it('bate com grupo e período dos dados, quando existirem', () => {
    for (let Z = 1; Z <= 118; Z++) {
      const e = getElement(Z)!;
      const p = gridPosition(Z);
      const inFBlock = p.row >= 9;
      if (e.period && !inFBlock) expect(p.row).toBe(e.period.value);
      if (e.group && !inFBlock) expect(p.col).toBe(e.group.value);
    }
  });

  it('rejeita Z fora da faixa', () => {
    expect(() => gridPosition(0)).toThrow();
    expect(() => gridPosition(119)).toThrow();
  });
});

describe('busca de elementos', () => {
  it('tem os 118 elementos', () => {
    expect(allElements()).toHaveLength(118);
  });

  it('por número, símbolo e nome (sem acentos e sem diferenciar maiúsculas)', () => {
    expect(searchElements('6')[0]?.symbol).toBe('C');
    expect(searchElements('6')).toHaveLength(1);
    expect(searchElements('fe')[0]?.Z).toBe(26);
    expect(searchElements('Na')[0]?.Z).toBe(11);
    expect(searchElements('helio')[0]?.Z).toBe(2);
    expect(searchElements('HÉLIO')[0]?.Z).toBe(2);
    expect(searchElements('oxi')[0]?.Z).toBe(8);
  });

  it('símbolo exato vem antes de nome que começa igual', () => {
    // "c" é o símbolo do carbono; cálcio, cobre... começam com "c" no nome.
    expect(searchElements('c')[0]?.symbol).toBe('C');
  });

  it('busca vazia devolve todos; sem resultado devolve lista vazia', () => {
    expect(searchElements('   ')).toHaveLength(118);
    expect(searchElements('xyzw')).toHaveLength(0);
    expect(searchElements('999')).toHaveLength(0);
  });

  it('normaliza acentos', () => {
    expect(normalize('  Nêutron ')).toBe('neutron');
  });
});

describe('categoria', () => {
  // Textos brutos antigos não cabem mais no tipo (category virou slug); o teste força o tipo de propósito.
  const fake = (category: string | null) =>
    ({ ...getElement(1)!, category: category === null ? null : { value: category, source: 'x' } }) as Parameters<
      typeof categoryOf
    >[0];

  it('aceita slug e texto bruto da fonte', () => {
    expect(categoryOf(fake('noble-gas'))).toBe('noble-gas');
    expect(categoryOf(fake('Noble gas'))).toBe('noble-gas');
    expect(categoryOf(fake('Alkaline earth metal'))).toBe('alkaline-earth-metal');
    expect(categoryOf(fake('Halogens'))).toBe('halogen');
  });

  it('desconhecida ou ausente → null (dado indisponível)', () => {
    expect(categoryOf(fake(null))).toBeNull();
    expect(categoryOf(fake('Coisa estranha'))).toBeNull();
    expect(categoryOf(null)).toBeNull();
  });
});

describe('isótopo carregado pela tabela', () => {
  it('hidrogênio carrega hidrogênio-1 (maior abundância)', () => {
    expect(defaultIsotope(1)).toMatchObject({ kind: 'most-abundant', N: 0 });
  });

  it('nunca devolve N negativo', () => {
    for (let Z = 1; Z <= 118; Z++) {
      const c = defaultIsotope(Z);
      if (c.kind !== 'unavailable') expect(c.N).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('tooltip de posição', () => {
  it('lantanídeos e actinídeos aparecem como série separada, não como dado ausente', () => {
    expect(describePlacement(getElement(57))).toMatch(/^Série separada/);
    expect(describePlacement(getElement(92))).toMatch(/^Série separada/);
    expect(describePlacement(getElement(26))).toBe('Grupo 8, período 4');
  });

  it('todos os 118 elementos carregam algum isótopo', () => {
    for (let Z = 1; Z <= 118; Z++) expect(defaultIsotope(Z).kind).not.toBe('unavailable');
  });
});

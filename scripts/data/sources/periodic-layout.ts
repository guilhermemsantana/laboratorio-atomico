/**
 * Grupo, período e bloco a partir de Z, seguindo o formato da tabela periódica
 * da IUPAC (versão de 4 de maio de 2022). Não é download: é uma regra fixa,
 * por isso a fonte tem `provenance: "derived"`.
 *
 * Decisões (docs/DATA.md):
 *  - La–Lu (57–71) e Ac–Lr (89–103) ficam sem grupo: a tabela da IUPAC os
 *    mostra numa série separada, ligada à casa do grupo 3, e a posição de La/Lu
 *    e Ac/Lr no grupo 3 ainda está em discussão na IUPAC.
 *  - Bloco: La–Yb e Ac–No no bloco f; Lu e Lr no bloco d (a camada f já está
 *    cheia). Hélio fica no bloco s, embora apareça no grupo 18.
 */
import type { Element, Source } from '../../../src/data/schema';
import { today } from '../lib';

export const LAYOUT_SOURCE_ID = 'iupac-periodic-table-layout';

export function layoutSource(accessedAt = today()): Source {
  return {
    id: LAYOUT_SOURCE_ID,
    name: 'Tabela periódica da IUPAC: posição dos elementos (grupo, período e bloco derivados de Z)',
    url: 'https://iupac.org/what-we-do/periodic-table-of-elements/',
    version: 'Tabela da IUPAC de 4 de maio de 2022; regra em scripts/data/sources/periodic-layout.ts',
    license: 'Posição na tabela é convenção pública; nada é copiado além da numeração de grupos e períodos',
    citation: 'IUPAC, Periodic Table of Elements (versão de 4 de maio de 2022)',
    accessedAt,
    provenance: 'derived',
  };
}

const PERIOD_END = [2, 10, 18, 36, 54, 86, 118];
const F_SERIES = (Z: number) => (Z >= 57 && Z <= 71) || (Z >= 89 && Z <= 103);
const F_BLOCK = (Z: number) => (Z >= 57 && Z <= 70) || (Z >= 89 && Z <= 102);

export function periodOf(Z: number): number {
  return PERIOD_END.findIndex((end) => Z <= end) + 1;
}

export function groupOf(Z: number): number | null {
  if (Z === 1) return 1;
  if (Z === 2) return 18;
  if (F_SERIES(Z)) return null;
  const p = periodOf(Z);
  const start = PERIOD_END[p - 2]! + 1;
  const end = PERIOD_END[p - 1]!;
  const i = Z - start;
  if (p <= 3) return i < 2 ? i + 1 : 18 - (end - Z);
  if (p <= 5) return i + 1;
  // Períodos 6 e 7: 2 elementos do bloco s, 15 da série f (sem grupo), depois grupos 4–18.
  return i < 2 ? i + 1 : 18 - (end - Z);
}

export function blockOf(Z: number): 's' | 'p' | 'd' | 'f' {
  if (Z === 2) return 's';
  if (F_BLOCK(Z)) return 'f';
  if (Z === 71 || Z === 103) return 'd';
  const g = groupOf(Z)!;
  if (g <= 2) return 's';
  if (g >= 13) return 'p';
  return 'd';
}

type Layout = Pick<Element, 'group' | 'period' | 'block'>;

export function periodicLayout(Z: number): Layout {
  const src = LAYOUT_SOURCE_ID;
  const group = groupOf(Z);
  return {
    period: { value: periodOf(Z), source: src },
    group:
      group === null
        ? null
        : { value: group, source: src },
    block: {
      value: blockOf(Z),
      source: src,
      ...(Z === 71 || Z === 103 || Z === 57 || Z === 89
        ? { note: 'A posição de La/Lu e Ac/Lr na tabela ainda é discutida na IUPAC; aqui La e Ac ficam no bloco f e Lu e Lr no bloco d.' }
        : {}),
    },
  };
}

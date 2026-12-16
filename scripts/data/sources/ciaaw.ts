/**
 * Adaptador: CIAAW/IUPAC, massas atômicas padrão (tabela completa e abreviada).
 *
 * Páginas: https://www.ciaaw.org/atomic-weights.htm e
 * https://www.ciaaw.org/abridged-atomic-weights.htm. As duas são tabelas HTML
 * com colunas Z, Symbol, Element, (Abridged) Standard Atomic Weight, Notes.
 *
 * Formatos encontrados (dez/2026):
 *  - intervalo: "[1.007 84, 1.008 11]";
 *  - valor com incerteza: "4.002 602(2)" (a incerteza vale na última casa);
 *  - abreviado: "1.0080 ± 0.0002";
 *  - sem massa padrão: "—" (elemento sem composição isotópica natural definida).
 * Os espaços entre grupos de algarismos vêm como &nbsp;.
 *
 * Termos: © CIAAW/IUPAC; uso educativo livre com referência completa; uso
 * comercial exige contato com a IUPAC (https://www.ciaaw.org/impressum.htm).
 */
import type { Element, Source } from '../../../src/data/schema';
import { today } from '../lib';

export const CIAAW_URL = 'https://www.ciaaw.org/atomic-weights.htm';
export const CIAAW_ABRIDGED_URL = 'https://www.ciaaw.org/abridged-atomic-weights.htm';
export const CIAAW_RAW_FILE = 'ciaaw-atomic-weights.htm';
export const CIAAW_ABRIDGED_RAW_FILE = 'ciaaw-abridged-atomic-weights.htm';
export const CIAAW_SOURCE_ID = 'ciaaw-standard-atomic-weights';

export function ciaawSource(version: string, accessedAt = today()): Source {
  return {
    id: CIAAW_SOURCE_ID,
    name: `CIAAW/IUPAC: Massas atômicas padrão ${version}`,
    url: CIAAW_URL,
    version: `Standard Atomic Weights ${version} (tabelas completa e abreviada; baseadas no relatório de 2021 com as revisões de 2024 para Gd, Lu e Zr)`,
    license: '© CIAAW/IUPAC. Uso educativo livre com referência completa; uso comercial requer contato com a IUPAC',
    citation:
      'T. Prohaska et al., Standard atomic weights of the elements 2021 (IUPAC Technical Report), Pure Appl. Chem. 94, 573–600 (2022); CIAAW, Standard Atomic Weights (revisões de 2024 para Gd, Lu e Zr), www.ciaaw.org',
    accessedAt,
    provenance: 'pipeline',
  };
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&plusmn;/g, '±')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCharCode(Number(d)));
}

/** Linhas da tabela como listas de células de texto. */
export function htmlTableRows(html: string): string[][] {
  const rows: string[][] = [];
  for (const tr of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...tr[1]!.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) =>
      decodeEntities(m[1]!.replace(/<[^>]+>/g, ''))
        .replace(/\u00a0/g, ' ')
        .trim(),
    );
    if (cells.length > 0) rows.push(cells);
  }
  return rows;
}

/** "Standard Atomic Weights 2024" → "2024". */
export function ciaawTableYear(html: string): string | null {
  const m = decodeEntities(html.replace(/<[^>]+>/g, ' ')).match(/Standard Atomic Weights (\d{4})/);
  return m ? m[1]! : null;
}

const digits = (s: string) => s.replace(/\s+/g, '');

/** Converte "4.002 602(2)" em { value, uncertainty }. A incerteza se aplica às últimas casas. */
export function parseValueWithUncertainty(text: string): { value: number; uncertainty: number } | null {
  const m = digits(text).match(/^(\d+)(?:\.(\d+))?\((\d+)\)$/);
  if (!m) return null;
  const decimals = m[2]?.length ?? 0;
  const value = Number(`${m[1]}${m[2] ? '.' + m[2] : ''}`);
  const uncertainty = Number(m[3]) / 10 ** decimals;
  return { value, uncertainty: Number(uncertainty.toPrecision(6)) };
}

type Weight = NonNullable<Element['standardAtomicWeight']>['value'];

/**
 * Junta a tabela completa e a abreviada num mapa Z → massa atômica padrão.
 * Elementos com "—" ficam fora do mapa (= dado indisponível / sem massa padrão).
 */
export function parseCiaaw(fullHtml: string, abridgedHtml: string): Map<number, Weight> {
  const abridged = new Map<number, { value: number; uncertainty: number }>();
  for (const cells of htmlTableRows(abridgedHtml)) {
    const Z = Number(cells[0]);
    if (!Number.isInteger(Z) || Z < 1) continue;
    const m = digits(cells[3] ?? '').match(/^([\d.]+)±([\d.]+)$/);
    if (m) abridged.set(Z, { value: Number(m[1]), uncertainty: Number(m[2]) });
  }

  const out = new Map<number, Weight>();
  for (const cells of htmlTableRows(fullHtml)) {
    const Z = Number(cells[0]);
    if (!Number.isInteger(Z) || Z < 1) continue;
    const text = cells[3] ?? '';
    const ab = abridged.get(Z);
    const interval = digits(text).match(/^\[([\d.]+),([\d.]+)\]$/);
    if (interval) {
      if (!ab) continue;
      out.set(Z, {
        conventional: ab.value,
        conventionalUncertainty: ab.uncertainty,
        interval: [Number(interval[1]), Number(interval[2])],
        uncertainty: null,
        value: null,
      });
      continue;
    }
    const full = parseValueWithUncertainty(text);
    if (full) {
      out.set(Z, {
        conventional: ab?.value ?? full.value,
        conventionalUncertainty: ab?.uncertainty ?? full.uncertainty,
        interval: null,
        uncertainty: full.uncertainty,
        value: full.value,
      });
    }
  }
  return out;
}

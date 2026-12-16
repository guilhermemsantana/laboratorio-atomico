/**
 * Lógica pura da tabela periódica da interface: posição de cada elemento na
 * grade, categorias (cores são convenção visual), busca e escolha do isótopo
 * que um clique carrega. Sem React, para ser testada direto.
 */
import { getElement, nuclidesFile, type Element, type Nuclide } from '../data';
import { MAX_Z } from '../scene/types';

// ─── Posição na grade ────────────────────────────────────────────────────────

/** Linha (1–7 períodos; 9 lantanídeos, 10 actinídeos) e coluna (1–18) no formato padrão de 18 colunas. */
export interface GridPosition {
  row: number;
  col: number;
}

/** Primeiro Z de cada período e quantos elementos ele tem. */
const PERIOD_START = [1, 3, 11, 19, 37, 55, 87, 119];

/**
 * Posição no formato de 18 colunas da IUPAC, com lantanídeos (57–71) e
 * actinídeos (89–103) nas duas linhas de baixo. É convenção de desenho:
 * a mesma para qualquer fonte de dados.
 */
export function gridPosition(Z: number): GridPosition {
  if (!Number.isInteger(Z) || Z < 1 || Z > MAX_Z) throw new RangeError(`Z fora de 1–${MAX_Z}: ${Z}`);
  if (Z >= 57 && Z <= 71) return { row: 9, col: 3 + (Z - 57) };
  if (Z >= 89 && Z <= 103) return { row: 10, col: 3 + (Z - 89) };
  const period = PERIOD_START.findIndex((start, i) => Z >= start && Z < PERIOD_START[i + 1]!) + 1;
  const k = Z - PERIOD_START[period - 1]!; // posição dentro do período (0 = primeiro)
  if (period === 1) return { row: 1, col: Z === 1 ? 1 : 18 };
  if (period <= 3) return { row: period, col: k < 2 ? k + 1 : k + 11 };
  if (period <= 5) return { row: period, col: k + 1 };
  // Períodos 6 e 7: grupos 1–2, depois o bloco f vai para baixo; Lu/Lr... ficam fora (Z 71/103 estão no bloco f acima).
  if (k < 2) return { row: period, col: k + 1 };
  return { row: period, col: k - 14 + 1 };
}

// ─── Categorias ──────────────────────────────────────────────────────────────

export type CategoryId =
  | 'alkali-metal'
  | 'alkaline-earth-metal'
  | 'transition-metal'
  | 'post-transition-metal'
  | 'metalloid'
  | 'nonmetal'
  | 'halogen'
  | 'noble-gas'
  | 'lanthanide'
  | 'actinide';

/** Rótulos em pt-BR e cores (convenção visual, sem significado físico). */
export const CATEGORIES: Record<CategoryId, { label: string; color: string }> = {
  'alkali-metal': { label: 'Metal alcalino', color: '#ff8a7a' },
  'alkaline-earth-metal': { label: 'Metal alcalinoterroso', color: '#ffb36b' },
  'transition-metal': { label: 'Metal de transição', color: '#e8c76a' },
  'post-transition-metal': { label: 'Outro metal', color: '#a9c98a' },
  metalloid: { label: 'Semimetal', color: '#6fd3b5' },
  nonmetal: { label: 'Não metal', color: '#6fc3ff' },
  halogen: { label: 'Halogênio', color: '#8fa6ff' },
  'noble-gas': { label: 'Gás nobre', color: '#c49bff' },
  lanthanide: { label: 'Lantanídeo', color: '#ff93c9' },
  actinide: { label: 'Actinídeo', color: '#ff7fa8' },
};

/**
 * Aceita o slug (ex.: "noble-gas") ou o texto bruto da fonte (ex.: "Noble gas",
 * "Alkaline earth metal"). Categoria desconhecida ou ausente → null
 * (a célula fica neutra e o tooltip diz "dado indisponível").
 */
export function categoryOf(element: Element | null): CategoryId | null {
  const raw = element?.category?.value;
  if (!raw) return null;
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-');
  if (slug in CATEGORIES) return slug as CategoryId;
  const singular = slug.replace(/s$/, ''); // "Halogens", "Noble gases" → singular
  if (singular in CATEGORIES) return singular as CategoryId;
  if (slug.replace(/es$/, '') in CATEGORIES) return slug.replace(/es$/, '') as CategoryId;
  return null;
}

// ─── Busca ───────────────────────────────────────────────────────────────────

/** Minúsculas e sem acentos: "hélio" e "helio" casam. */
export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim();

export interface SearchableElement {
  Z: number;
  symbol: string;
  name: string;
}

export function allElements(): SearchableElement[] {
  const list: SearchableElement[] = [];
  for (let Z = 1; Z <= MAX_Z; Z++) {
    const e = getElement(Z);
    if (e) list.push({ Z, symbol: e.symbol, name: e.name.value });
  }
  return list;
}

/**
 * Elementos que casam com a busca, do mais relevante ao menos:
 * número exato, símbolo exato, nome que começa com o texto, símbolo que
 * começa com o texto, nome que contém o texto. Busca vazia → todos.
 */
export function searchElements(query: string, elements: SearchableElement[] = allElements()): SearchableElement[] {
  const q = normalize(query);
  if (!q) return elements;
  const rank = (e: SearchableElement): number => {
    const name = normalize(e.name);
    const sym = e.symbol.toLowerCase();
    if (/^\d+$/.test(q)) return String(e.Z) === q ? 0 : -1;
    if (sym === q) return 1;
    if (name.startsWith(q)) return 2;
    if (sym.startsWith(q)) return 3;
    if (name.includes(q)) return 4;
    return -1;
  };
  return elements
    .map((e) => ({ e, r: rank(e) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || a.e.Z - b.e.Z)
    .map((x) => x.e);
}

// ─── Isótopo carregado pelo clique ───────────────────────────────────────────

export type IsotopeChoice =
  | { kind: 'most-abundant'; N: number; source: string }
  | { kind: 'longest-lived'; N: number; source: string }
  | { kind: 'estimated-from-weight'; N: number; source: string }
  | { kind: 'unavailable' };

const nuclidesByZ = new Map<number, Nuclide[]>();
for (const n of nuclidesFile.nuclides) {
  const list = nuclidesByZ.get(n.Z) ?? [];
  list.push(n);
  nuclidesByZ.set(n.Z, list);
}

const abundance = (n: Nuclide): number | null => {
  const a = n.naturalAbundancePercent?.value;
  if (!a) return null;
  return a.value ?? (a.range ? (a.range[0] + a.range[1]) / 2 : null);
};

/** Meia-vida para comparação: estável = infinita. */
const lifetime = (n: Nuclide): number | null => {
  const hl = n.halfLife?.value;
  if (!hl) return null;
  return hl.kind === 'stable' ? Infinity : hl.seconds;
};

/**
 * Isótopo que um clique na tabela carrega, em ordem de preferência:
 *  1. o de maior abundância natural (dado medido);
 *  2. sem abundância, o de maior meia-vida (dado medido);
 *  3. sem dados de isótopos, N = massa atômica padrão arredondada − Z
 *     (estimativa, dita como tal na interface);
 *  4. sem nada disso: indisponível (a célula não carrega).
 */
export function defaultIsotope(Z: number): IsotopeChoice {
  const list = nuclidesByZ.get(Z) ?? [];
  let best: { n: Nuclide; v: number } | null = null;
  for (const n of list) {
    const v = abundance(n);
    if (v !== null && v > 0 && (!best || v > best.v)) best = { n, v };
  }
  if (best) return { kind: 'most-abundant', N: best.n.N, source: best.n.naturalAbundancePercent!.source };

  best = null;
  for (const n of list) {
    const v = lifetime(n);
    if (v !== null && (!best || v > best.v)) best = { n, v };
  }
  if (best) return { kind: 'longest-lived', N: best.n.N, source: best.n.halfLife!.source };

  const weight = getElement(Z)?.standardAtomicWeight;
  if (weight) {
    const N = Math.round(weight.value.conventional) - Z;
    if (N >= 0) return { kind: 'estimated-from-weight', N, source: weight.source };
  }
  return { kind: 'unavailable' };
}

export function describeIsotopeChoice(choice: IsotopeChoice): string {
  switch (choice.kind) {
    case 'most-abundant':
      return 'Carrega o átomo neutro no isótopo de maior abundância natural.';
    case 'longest-lived':
      return 'Sem abundância natural nos dados: carrega o isótopo de maior meia-vida conhecida.';
    case 'estimated-from-weight':
      return 'Abundância dos isótopos: dado indisponível. Carrega uma estimativa (massa atômica padrão arredondada), que pode não ser o isótopo mais comum.';
    case 'unavailable':
      return 'Isótopos deste elemento: dado indisponível. Ainda não é possível carregá-lo pela tabela.';
  }
}

/**
 * Configuração eletrônica: funções puras, sem renderização.
 *
 * De onde vem cada configuração (campo `basis` do resultado):
 *  - "data": átomo neutro com configuração publicada nos dados embarcados
 *    (campo `groundStateConfiguration` de src/data/elements.json). As exceções
 *    reais à regra de Aufbau (Cr, Cu, Pd, Gd, Pt, Au...) vêm daqui, NUNCA de
 *    uma regra genérica neste arquivo.
 *  - "data-theoretical": igual, mas a fonte marca o valor como previsto ou
 *    calculado (elementos superpesados).
 *  - "ion-rule": íon derivado da configuração do átomo neutro por regra
 *    didática (ver `deriveIonConfiguration`). É aproximação e é rotulada assim.
 *  - "aufbau": sem configuração nos dados; preenchimento pela ordem de Aufbau
 *    (regra de Madelung, n + l). É aproximação e é rotulada assim.
 *
 * Princípio de Pauli: no máximo 2 elétrons por orbital, logo 2(2l + 1) por
 * subnível. Regra de Hund: num subnível incompleto, os elétrons ocupam
 * orbitais diferentes com spins paralelos antes de emparelhar.
 */
import { toSuperscript } from './format';

export const SUBSHELL_LETTERS = ['s', 'p', 'd', 'f'] as const;
export type SubshellLetter = (typeof SUBSHELL_LETTERS)[number];

/** Nomes históricos das camadas (n = 1 → K ... n = 7 → Q). */
export const SHELL_LETTERS = ['K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R'] as const;

export interface Subshell {
  /** Número quântico principal (camada). */
  n: number;
  /** Número quântico de momento angular: 0 = s, 1 = p, 2 = d, 3 = f. */
  l: number;
}

export interface SubshellOccupancy extends Subshell {
  electrons: number;
}

/** Capacidade de um subnível pelo princípio de Pauli: 2(2l + 1). */
export const subshellCapacity = (l: number) => 2 * (2 * l + 1);

export const subshellLabel = ({ n, l }: Subshell) => `${n}${SUBSHELL_LETTERS[l]}`;

/**
 * Ordem de Aufbau (regra de Madelung): n + l crescente; empate, n crescente.
 * Só s, p, d e f (até 8s, 120 elétrons): nenhum átomo conhecido ocupa g.
 */
export const AUFBAU_ORDER: readonly Subshell[] = (() => {
  const list: Subshell[] = [];
  for (let n = 1; n <= 8; n++) for (let l = 0; l < Math.min(n, 4); l++) list.push({ n, l });
  // Até 8s: subníveis com n + l ≤ 8 e, para n + l = 8, só os que vêm antes de 8s (5g fica de fora).
  return list
    .filter(({ n, l }) => n + l < 8 || (n + l === 8 && n >= 5))
    .sort((a, b) => a.n + a.l - (b.n + b.l) || a.n - b.n);
})();

/** Maior número de elétrons que o modelo s/p/d/f até 8s comporta. */
export const MAX_MODELED_ELECTRONS = AUFBAU_ORDER.reduce((sum, s) => sum + subshellCapacity(s.l), 0);

/** Ordena por camada e depois por subnível (estilo NIST/IUPAC: [Ar] 3d⁵ 4s¹). */
export function sortByShell(occ: SubshellOccupancy[]): SubshellOccupancy[] {
  return [...occ].sort((a, b) => a.n - b.n || a.l - b.l);
}

/** Preenche `electrons` elétrons pela ordem de Aufbau, a partir do vazio. */
export function aufbauFill(electrons: number): SubshellOccupancy[] {
  if (!Number.isInteger(electrons) || electrons < 0) throw new RangeError(`Número de elétrons inválido: ${electrons}`);
  if (electrons > MAX_MODELED_ELECTRONS) throw new RangeError(`Acima de ${MAX_MODELED_ELECTRONS} elétrons o modelo não se aplica.`);
  const out: SubshellOccupancy[] = [];
  let left = electrons;
  for (const s of AUFBAU_ORDER) {
    if (left === 0) break;
    const e = Math.min(left, subshellCapacity(s.l));
    out.push({ ...s, electrons: e });
    left -= e;
  }
  return sortByShell(out);
}

// ─── Gases nobres (cernes para a notação abreviada) ──────────────────────────

/** Gases nobres pelo número atômico. As configurações deles seguem Aufbau sem exceção. */
export const NOBLE_GASES = [
  { symbol: 'He', Z: 2 },
  { symbol: 'Ne', Z: 10 },
  { symbol: 'Ar', Z: 18 },
  { symbol: 'Kr', Z: 36 },
  { symbol: 'Xe', Z: 54 },
  { symbol: 'Rn', Z: 86 },
  { symbol: 'Og', Z: 118 },
] as const;

/**
 * Cernes que não são gases nobres mas aparecem no NIST ASD ("[Cd] 5p1",
 * "[Hg] 6p2"). Só aceitamos cernes de camada fechada cuja configuração, no
 * próprio NIST, coincide com a ordem de Aufbau: Cd = [Kr] 4d¹⁰ 5s² e
 * Hg = [Xe] 4f¹⁴ 5d¹⁰ 6s². O teste "dados embarcados" confere isso nos dados.
 */
export const EXTRA_CORES = [
  { symbol: 'Cd', Z: 48 },
  { symbol: 'Hg', Z: 80 },
] as const;

const coreOccupancy = (symbol: string): SubshellOccupancy[] | null => {
  const g = [...NOBLE_GASES, ...EXTRA_CORES].find((x) => x.symbol === symbol);
  return g ? aufbauFill(g.Z) : null;
};

// ─── Leitura do texto da fonte ───────────────────────────────────────────────

export class ConfigurationParseError extends Error {}

/**
 * Lê uma configuração no formato das fontes ("[Ar]3d5 4s1", "[He] 2s2 2p3",
 * "1s2", também com sobrescritos "1s² 2s¹"). Expande o cerne de gás nobre
 * (e os cernes [Cd] e [Hg] usados pelo NIST, ver `EXTRA_CORES`).
 * Devolve os subníveis ocupados em ordem de camada.
 */
export function parseConfiguration(text: string): SubshellOccupancy[] {
  const normalized = text.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => String('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))).trim();
  const map = new Map<string, SubshellOccupancy>();
  const add = (o: SubshellOccupancy) => {
    const key = subshellLabel(o);
    if (map.has(key)) throw new ConfigurationParseError(`Subnível ${key} repetido em "${text}"`);
    map.set(key, { ...o });
  };

  let rest = normalized;
  const core = /^\[([A-Z][a-z]?)\]/.exec(rest);
  if (core) {
    const coreOcc = coreOccupancy(core[1] ?? '');
    if (!coreOcc) throw new ConfigurationParseError(`Cerne desconhecido [${core[1]}] em "${text}"`);
    coreOcc.forEach(add);
    rest = rest.slice(core[0].length);
  }

  for (const token of rest.split(/\s+/).filter(Boolean)) {
    const m = /^(\d)([spdf])(\d{1,2})$/.exec(token);
    if (!m) throw new ConfigurationParseError(`Trecho não reconhecido "${token}" em "${text}"`);
    const n = Number(m[1]);
    const l = SUBSHELL_LETTERS.indexOf(m[2] as SubshellLetter);
    const electrons = Number(m[3]);
    if (l >= n) throw new ConfigurationParseError(`Subnível impossível ${token}: l deve ser menor que n`);
    if (electrons < 1 || electrons > subshellCapacity(l)) {
      throw new ConfigurationParseError(`${token} viola o princípio de Pauli (máximo ${subshellCapacity(l)})`);
    }
    add({ n, l, electrons });
  }
  return sortByShell([...map.values()]);
}

export const totalElectrons = (occ: SubshellOccupancy[]) => occ.reduce((s, o) => s + o.electrons, 0);

// ─── Íons ────────────────────────────────────────────────────────────────────

/**
 * Configuração de um íon a partir da do átomo neutro, por regra didática:
 *  - cátion: remove primeiro da camada mais externa (maior n) e, nela, do
 *    subnível de maior l. Por isso Fe²⁺ é [Ar] 3d⁶ (sai o 4s antes do 3d);
 *  - ânion: os elétrons extras entram nos próximos lugares livres pela
 *    ordem de Aufbau.
 * Íons reais podem ter configurações diferentes; o resultado é aproximação.
 */
export function deriveIonConfiguration(neutral: SubshellOccupancy[], electrons: number): SubshellOccupancy[] {
  const occ = new Map(neutral.map((o) => [subshellLabel(o), { ...o }]));
  let delta = electrons - totalElectrons(neutral);
  while (delta < 0) {
    const outer = [...occ.values()].filter((o) => o.electrons > 0).sort((a, b) => b.n - a.n || b.l - a.l)[0];
    if (!outer) break;
    const take = Math.min(outer.electrons, -delta);
    outer.electrons -= take;
    delta += take;
    if (outer.electrons === 0) occ.delete(subshellLabel(outer));
  }
  for (const s of AUFBAU_ORDER) {
    if (delta <= 0) break;
    const key = subshellLabel(s);
    const cur = occ.get(key) ?? { ...s, electrons: 0 };
    const room = subshellCapacity(s.l) - cur.electrons;
    if (room <= 0) continue;
    const put = Math.min(room, delta);
    cur.electrons += put;
    delta -= put;
    occ.set(key, cur);
  }
  if (delta > 0) throw new RangeError(`Acima de ${MAX_MODELED_ELECTRONS} elétrons o modelo não se aplica.`);
  return sortByShell([...occ.values()]);
}

// ─── Regra de Hund: diagrama de caixas ──────────────────────────────────────

export interface OrbitalBox {
  /** Número quântico magnético. */
  m: number;
  /** Elétrons com spin "para cima" (0 ou 1) e "para baixo" (0 ou 1). */
  up: 0 | 1;
  down: 0 | 1;
}

/**
 * Distribui os elétrons de um subnível nos 2l + 1 orbitais pela regra de Hund:
 * primeiro um em cada orbital (spins paralelos), depois emparelha.
 * A ordem dos orbitais (m = −l ... +l) é convenção de desenho.
 */
export function hundBoxes(l: number, electrons: number): OrbitalBox[] {
  const k = 2 * l + 1;
  if (electrons < 0 || electrons > 2 * k) throw new RangeError(`${electrons} elétrons não cabem num subnível l = ${l}`);
  return Array.from({ length: k }, (_, i) => ({
    m: i - l,
    up: (i < electrons ? 1 : 0) as 0 | 1,
    down: (i < electrons - k ? 1 : 0) as 0 | 1,
  }));
}

export const unpairedInSubshell = (l: number, electrons: number) => {
  const k = 2 * l + 1;
  return electrons <= k ? electrons : 2 * k - electrons;
};

// ─── Notação ─────────────────────────────────────────────────────────────────

const term = (o: SubshellOccupancy) => `${subshellLabel(o)}${toSuperscript(String(o.electrons))}`;

/** Notação completa: "1s² 2s² 2p⁶ 3s¹". Vazia ("") sem elétrons. */
export function fullNotation(occ: SubshellOccupancy[]): string {
  return sortByShell(occ).filter((o) => o.electrons > 0).map(term).join(' ');
}

/**
 * Maior gás nobre cujo cerne está completo na configuração e tem MENOS
 * elétrons que o total (o neônio é [He] 2s² 2p⁶, não [Ne]).
 */
export function nobleGasCoreOf(occ: SubshellOccupancy[]): (typeof NOBLE_GASES)[number] | null {
  const have = new Map(occ.map((o) => [subshellLabel(o), o.electrons]));
  const total = totalElectrons(occ);
  let best: (typeof NOBLE_GASES)[number] | null = null;
  for (const g of NOBLE_GASES) {
    if (g.Z >= total) break;
    const full = aufbauFill(g.Z).every((c) => have.get(subshellLabel(c)) === c.electrons);
    if (full) best = g;
  }
  return best;
}

/** Notação abreviada: "[Ne] 3s¹", "[Ar] 3d⁵ 4s¹". Sem cerne possível, igual à completa. */
export function abbreviatedNotation(occ: SubshellOccupancy[]): string {
  const core = nobleGasCoreOf(occ);
  if (!core) return fullNotation(occ);
  const coreKeys = new Set(aufbauFill(core.Z).map(subshellLabel));
  const rest = sortByShell(occ).filter((o) => o.electrons > 0 && !coreKeys.has(subshellLabel(o)));
  return [`[${core.symbol}]`, ...rest.map(term)].join(' ');
}

// ─── Configuração completa de um átomo ou íon ───────────────────────────────

export type ConfigurationBasis = 'data' | 'data-theoretical' | 'ion-rule' | 'aufbau';

export interface ShellSummary {
  n: number;
  /** K, L, M... */
  letter: string;
  electrons: number;
}

export interface SubshellDetail extends SubshellOccupancy {
  label: string;
  capacity: number;
  boxes: OrbitalBox[];
  unpaired: number;
  /** Faz parte dos elétrons de valência (ver `valenceElectrons`). */
  valence: boolean;
}

export interface ElectronConfiguration {
  electrons: number;
  basis: ConfigurationBasis;
  /** Id da fonte (de src/data) quando a base é "data", "data-theoretical" ou "ion-rule". */
  source: string | null;
  /** Texto exato publicado pela fonte, quando houver. */
  sourceText: string | null;
  /** Subníveis ocupados, em ordem de camada. */
  subshells: SubshellDetail[];
  shells: ShellSummary[];
  full: string;
  abbreviated: string;
  /**
   * Elétrons de valência pela convenção didática usada aqui: os que estão fora
   * do cerne de gás nobre, sem contar subníveis d e f completos. Ex.: Ga
   * ([Ar] 3d¹⁰ 4s² 4p¹) tem 3; Fe ([Ar] 3d⁶ 4s²) tem 8.
   */
  valenceElectrons: number;
  /** Camada mais externa ocupada (maior n). */
  outerShell: number;
  unpairedElectrons: number;
  /**
   * Átomo neutro cuja configuração nos dados difere da ordem de Aufbau
   * (ex.: Cr, Cu). `null` quando não há como comparar (íon ou sem dados).
   */
  isAufbauException: boolean | null;
  /** Configuração prevista pela ordem de Aufbau, para mostrar a diferença. */
  aufbauPrediction: string | null;
  /** Avisos em português para a interface (aproximações, dado teórico...). */
  notes: string[];
}

export interface ConfigurationInput {
  /** Número atômico (≥ 1). */
  Z: number;
  electrons: number;
  /** Configuração do átomo neutro nos dados, como em `Element.groundStateConfiguration`. */
  neutralFromData: { value: string; source: string; note?: string; predicted?: boolean } | null;
  /**
   * Configuração do cátion +1 nos dados (`Element.cationGroundStateConfiguration`), quando houver.
   * Com elétrons = Z − 1 ela vale no lugar da regra didática (decisão D11).
   */
  cationFromData?: { value: string; source: string; note?: string; predicted?: boolean } | null;
}

export type ConfigurationResult =
  | { kind: 'ok'; configuration: ElectronConfiguration }
  | { kind: 'no-electrons' }
  | { kind: 'no-nucleus' }
  | { kind: 'beyond-model'; message: string };

const sameOccupancy = (a: SubshellOccupancy[], b: SubshellOccupancy[]) =>
  fullNotation(a) === fullNotation(b);

/**
 * Configuração eletrônica do estado fundamental de um átomo ou íon.
 * Sem núcleo (Z = 0), elétrons não formam configuração: `no-nucleus`.
 */
export function electronConfiguration({
  Z,
  electrons,
  neutralFromData,
  cationFromData = null,
}: ConfigurationInput): ConfigurationResult {
  if (Z < 1) return { kind: 'no-nucleus' };
  if (electrons <= 0) return { kind: 'no-electrons' };
  if (electrons > MAX_MODELED_ELECTRONS) {
    return {
      kind: 'beyond-model',
      message: `Com mais de ${MAX_MODELED_ELECTRONS} elétrons não há subníveis s, p, d, f suficientes; este simulador não modela o caso.`,
    };
  }

  const notes: string[] = [];
  let occ: SubshellOccupancy[];
  let basis: ConfigurationBasis;
  let source: string | null = null;
  let sourceText: string | null = null;
  let isAufbauException: boolean | null = null;
  let aufbauPrediction: string | null = null;

  let neutral: SubshellOccupancy[] | null = null;
  if (neutralFromData) {
    try {
      neutral = parseConfiguration(neutralFromData.value);
      if (totalElectrons(neutral) !== Z) neutral = null;
    } catch {
      neutral = null;
    }
    if (!neutral) notes.push('A configuração publicada nos dados não pôde ser lida; usada a ordem de Aufbau.');
  }

  // Cátion +1 publicado nos dados: usa direto, sem regra.
  let cation: SubshellOccupancy[] | null = null;
  if (cationFromData && electrons === Z - 1) {
    try {
      cation = parseConfiguration(cationFromData.value);
      if (totalElectrons(cation) !== electrons) cation = null;
    } catch {
      cation = null;
    }
  }

  if (cation && cationFromData) {
    occ = cation;
    source = cationFromData.source;
    sourceText = cationFromData.value;
    const theoretical = cationFromData.predicted ?? cationFromData.note !== undefined;
    basis = theoretical ? 'data-theoretical' : 'data';
    if (theoretical) notes.push(cationFromData.note ?? 'Configuração teórica, não medida.');
  } else if (neutral && neutralFromData) {
    source = neutralFromData.source;
    sourceText = neutralFromData.value;
    // `predicted: true` marca valor teórico; dados antigos sem o campo usavam só a nota.
    const theoretical = neutralFromData.predicted ?? neutralFromData.note !== undefined;
    if (electrons === Z) {
      occ = neutral;
      basis = theoretical ? 'data-theoretical' : 'data';
      const predicted = aufbauFill(Z);
      isAufbauException = !sameOccupancy(neutral, predicted);
      aufbauPrediction = abbreviatedNotation(predicted);
      if (theoretical) notes.push(neutralFromData.note ?? 'Configuração teórica, não medida.');
    } else {
      occ = deriveIonConfiguration(neutral, electrons);
      basis = 'ion-rule';
      notes.push(
        'Configuração do íon obtida por regra didática a partir do átomo neutro (sai primeiro a camada mais externa; elétrons extras seguem a ordem de Aufbau). É uma aproximação.',
      );
    }
  } else {
    occ = aufbauFill(electrons);
    basis = 'aufbau';
    notes.push('Sem configuração nos dados: preenchimento pela ordem de Aufbau (regra de Madelung). É uma aproximação e pode não valer para este caso.');
  }

  const core = nobleGasCoreOf(occ);
  const coreKeys = new Set(core ? aufbauFill(core.Z).map(subshellLabel) : []);
  const outerShell = Math.max(...occ.map((o) => o.n));
  const isValence = (o: SubshellOccupancy) =>
    !coreKeys.has(subshellLabel(o)) && !(o.l >= 2 && o.electrons === subshellCapacity(o.l) && o.n < outerShell);

  const subshells: SubshellDetail[] = occ.map((o) => ({
    ...o,
    label: subshellLabel(o),
    capacity: subshellCapacity(o.l),
    boxes: hundBoxes(o.l, o.electrons),
    unpaired: unpairedInSubshell(o.l, o.electrons),
    valence: isValence(o),
  }));

  const shellMap = new Map<number, number>();
  for (const o of occ) shellMap.set(o.n, (shellMap.get(o.n) ?? 0) + o.electrons);
  const shells = [...shellMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([n, e]) => ({ n, letter: SHELL_LETTERS[n - 1] ?? String(n), electrons: e }));

  return {
    kind: 'ok',
    configuration: {
      electrons,
      basis,
      source,
      sourceText,
      subshells,
      shells,
      full: fullNotation(occ),
      abbreviated: abbreviatedNotation(occ),
      valenceElectrons: subshells.filter((s) => s.valence).reduce((sum, s) => sum + s.electrons, 0),
      outerShell,
      unpairedElectrons: subshells.reduce((sum, s) => sum + s.unpaired, 0),
      isAufbauException,
      aufbauPrediction,
      notes,
    },
  };
}

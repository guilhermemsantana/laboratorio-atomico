/**
 * Orbital de referência das esferas de probabilidade (50 %, 90 %, 99 %) e dos
 * eixos: o orbital ocupado MAIS EXTERNO do átomo, isto é, o que tem a maior
 * esfera de 99 %.
 *
 *  - Um elétron só (H, He⁺, Li²⁺...) no estado fundamental: orbital 1s
 *    hidrogenoide com o Z real. Cálculo exato.
 *  - Vários elétrons: cada subnível ocupado vira um orbital hidrogenoide com a
 *    carga efetiva de Slater (ver slater.ts). APROXIMAÇÃO, rotulada assim.
 *
 * As esferas são da probabilidade RADIAL: valem para s, p, d e f (a forma
 * angular de p, d, f não muda a distância ao núcleo).
 */
import { subshellLabel, type SubshellOccupancy } from './configuration';
import { effectiveNuclearCharge } from './slater';
import { buildRadialCdfTable, invertCdf } from './orbitalSampling';

export const SHELL_PROBABILITY_LEVELS = [0.5, 0.9, 0.99] as const;
export type ShellProbability = (typeof SHELL_PROBABILITY_LEVELS)[number];

/** Abaixo disso o modelo de Slater diz que o elétron mal fica preso ao núcleo; limitamos para o desenho não explodir. */
export const MIN_EFFECTIVE_CHARGE = 0.3;

export interface ReferenceShell {
  n: number;
  l: number;
  /** "1s", "3d"... */
  label: string;
  /** Carga usada na função de onda: Z real (exato) ou Zef de Slater (aproximação). */
  charge: number;
  nature: 'exact' | 'approximation';
  /** Zef calculada ficou abaixo de MIN_EFFECTIVE_CHARGE e foi limitada. */
  chargeClamped: boolean;
  /** Raio (a₀) da esfera que contém 50 %, 90 % e 99 % da probabilidade radial. */
  radii: Record<ShellProbability, number>;
}

const radiiCache = new Map<string, Record<ShellProbability, number>>();

/**
 * Raios (a₀) das esferas de 50/90/99 % de um orbital hidrogenoide, memorizados.
 * Uma tabela da distribuição acumulada serve aos três níveis.
 */
export function shellRadii(n: number, l: number, charge: number): Record<ShellProbability, number> {
  const key = `${n}-${l}-${charge.toFixed(6)}`;
  let radii = radiiCache.get(key);
  if (!radii) {
    const table = buildRadialCdfTable(n, l, charge);
    radii = Object.fromEntries(SHELL_PROBABILITY_LEVELS.map((p) => [p, invertCdf(table, p)])) as Record<ShellProbability, number>;
    radiiCache.set(key, radii);
  }
  return radii;
}

/**
 * @param Z número atômico (≥ 1)
 * @param occupancy subníveis ocupados (configuração do estado fundamental)
 * @returns `null` sem elétrons ou sem núcleo
 */
export function referenceShell(Z: number, occupancy: SubshellOccupancy[]): ReferenceShell | null {
  const occupied = occupancy.filter((o) => o.electrons > 0);
  if (Z < 1 || occupied.length === 0) return null;
  const total = occupied.reduce((s, o) => s + o.electrons, 0);

  if (total === 1) {
    const o = occupied[0]!;
    return { n: o.n, l: o.l, label: subshellLabel(o), charge: Z, nature: 'exact', chargeClamped: false, radii: shellRadii(o.n, o.l, Z) };
  }

  // Candidatos: para cada l, só o subnível de maior n (com o mesmo l, o de n maior é sempre mais externo:
  // n maior e Zef menor). Assim são no máximo 4 orbitais a integrar.
  const candidates = [0, 1, 2, 3]
    .map((l) => occupied.filter((o) => o.l === l).sort((a, b) => b.n - a.n)[0])
    .filter((o): o is SubshellOccupancy => o !== undefined);

  let best: ReferenceShell | null = null;
  for (const o of candidates) {
    const zeff = effectiveNuclearCharge(Z, occupied, o);
    const charge = Math.max(zeff, MIN_EFFECTIVE_CHARGE);
    const radii = shellRadii(o.n, o.l, charge);
    if (!best || radii[0.99] > best.radii[0.99]) {
      best = { n: o.n, l: o.l, label: subshellLabel(o), charge, nature: 'approximation', chargeClamped: zeff < MIN_EFFECTIVE_CHARGE, radii };
    }
  }
  return best;
}

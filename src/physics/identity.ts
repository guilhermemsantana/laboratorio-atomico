/**
 * Identidade do átomo derivada de (Z, N, elétrons): elemento, isótopo, carga,
 * rótulo e casos especiais. Função pura: recebe os dados já consultados.
 *
 * Frente A (Fase 2) amplia: nomes de ânions (cloreto, óxido...), avisos com
 * afinidade eletrônica, configuração eletrônica.
 */
import type { Element, NuclideLookup } from '../data';
import { chargeSuperscript } from './format';

export type IdentityCase = 'atom' | 'ion' | 'bare-nucleus' | 'free-neutrons' | 'free-electrons' | 'empty';

export type NuclideStatus =
  | { kind: 'stable' }
  | { kind: 'radioactive'; halfLifeSeconds: number | null; halfLifeDisplay: { value: number; unit: string } | null }
  | { kind: 'not-observed' }
  | { kind: 'unavailable' }
  | { kind: 'not-applicable' };

export interface Warning {
  code: string;
  message: string;
}

export interface AtomIdentity {
  case: IdentityCase;
  element: Element | null;
  Z: number;
  N: number;
  electrons: number;
  massNumber: number;
  charge: number;
  /** Rótulo principal para o título (ex.: "Hidrogênio-1", "Íon sódio Na⁺", "Nêutron livre"). */
  label: string;
  /** Notação de nuclídeo, ex.: "¹H", "¹⁴C" (vazio se não houver elemento). */
  nuclideNotation: string;
  nuclideStatus: NuclideStatus;
  /** Id da fonte do status nuclear, quando houver. */
  nuclideStatusSource: string | null;
  warnings: Warning[];
}

export interface IdentityInput {
  protons: number;
  neutrons: number;
  electrons: number;
  element: Element | null;
  nuclide: NuclideLookup;
}

const SUP_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const superscriptNumber = (n: number) => [...String(n)].map((d) => SUP_DIGITS[Number(d)]).join('');

export function deriveIdentity({ protons: Z, neutrons: N, electrons, element, nuclide }: IdentityInput): AtomIdentity {
  const A = Z + N;
  const charge = Z - electrons;
  const warnings: Warning[] = [];
  const base = { element, Z, N, electrons, massNumber: A, charge, warnings };

  if (Z === 0) {
    const notApplicable = { nuclideStatus: { kind: 'not-applicable' } as const, nuclideStatusSource: null, nuclideNotation: '' };
    if (N === 0 && electrons === 0) {
      return { ...base, ...notApplicable, case: 'empty', label: 'Vazio: sem prótons, nêutrons nem elétrons' };
    }
    if (N === 0) {
      return {
        ...base,
        ...notApplicable,
        case: 'free-electrons',
        label: electrons === 1 ? 'Elétron livre, sem núcleo' : `${electrons} elétrons livres, sem núcleo`,
      };
    }
    if (electrons > 0) {
      warnings.push({ code: 'electrons-without-protons', message: 'Sem prótons, nada prende os elétrons: eles não formam um átomo.' });
    }
    if (N > 1) {
      warnings.push({ code: 'multineutron', message: 'Aglomerados só de nêutrons não formam núcleos ligados conhecidos.' });
    }
    return {
      ...base,
      ...notApplicable,
      case: 'free-neutrons',
      label: N === 1 ? 'Nêutron livre' : `${N} nêutrons sem prótons`,
    };
  }

  const name = element?.name.value ?? `Elemento ${Z}`;
  const symbol = element?.symbol ?? '?';
  const isotopeLabel = `${name}-${A}`;
  const nuclideNotation = `${superscriptNumber(A)}${symbol}`;

  let nuclideStatus: NuclideStatus;
  let nuclideStatusSource: string | null = null;
  if (nuclide.kind === 'found') {
    const hl = nuclide.nuclide.halfLife;
    nuclideStatusSource = hl?.source ?? null;
    if (!hl) nuclideStatus = { kind: 'unavailable' };
    else if (hl.value.kind === 'stable') nuclideStatus = { kind: 'stable' };
    else nuclideStatus = { kind: 'radioactive', halfLifeSeconds: hl.value.seconds, halfLifeDisplay: hl.value.display };
  } else {
    nuclideStatus = { kind: nuclide.kind };
  }

  if (nuclideStatus.kind === 'not-observed') {
    warnings.push({ code: 'nuclide-not-observed', message: `O núcleo ${isotopeLabel} nunca foi observado.` });
  }

  if (electrons === 0) {
    return {
      ...base,
      case: 'bare-nucleus',
      label: `Núcleo de ${name.toLowerCase()}-${A}, sem elétrons`,
      nuclideNotation,
      nuclideStatus,
      nuclideStatusSource,
    };
  }

  if (charge !== 0) {
    if (charge <= -2) {
      warnings.push({
        code: 'multiply-charged-anion',
        message: 'Íons com dois ou mais elétrons extras não ficam ligados isolados; só existem estabilizados em sólidos ou soluções.',
      });
    }
    return {
      ...base,
      case: 'ion',
      label: `Íon ${name.toLowerCase()} ${symbol}${chargeSuperscript(charge)}`,
      nuclideNotation,
      nuclideStatus,
      nuclideStatusSource,
    };
  }

  return { ...base, case: 'atom', label: isotopeLabel, nuclideNotation, nuclideStatus, nuclideStatusSource };
}

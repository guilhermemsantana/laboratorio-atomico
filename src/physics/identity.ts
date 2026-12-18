/**
 * Identidade do átomo derivada de (Z, N, elétrons): elemento, isótopo, carga,
 * rótulo e casos especiais. Função pura: recebe os dados já consultados.
 *
 * Fase 2 (frente A): nomes de ânions (cloreto, óxido...), aviso de afinidade
 * eletrônica para ânions e configuração eletrônica (ver configuration.ts).
 */
import type { Element, NuclideLookup } from '../data';
import { electronConfiguration, type ConfigurationResult } from './configuration';
import { chargeSuperscript } from './format';

export type IdentityCase = 'atom' | 'ion' | 'bare-nucleus' | 'free-neutrons' | 'free-electrons' | 'empty';

export type NuclideStatus =
  | { kind: 'stable' }
  | { kind: 'radioactive'; halfLifeSeconds: number | null; halfLifeDisplay: { value: number; unit: string } | null }
  | { kind: 'not-observed' }
  | { kind: 'unavailable' }
  | { kind: 'not-applicable' };

export type IonKind = 'cation' | 'anion';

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
  /** Cátion ou ânion; `null` se a carga for zero ou não houver átomo. */
  ionKind: IonKind | null;
  /** Configuração eletrônica do estado fundamental (ver configuration.ts). */
  configuration: ConfigurationResult;
}

export interface IdentityInput {
  protons: number;
  neutrons: number;
  electrons: number;
  element: Element | null;
  nuclide: NuclideLookup;
}

/**
 * Raiz do nome dos ânions monoatômicos em português (nomenclatura IUPAC para
 * inorgânicos, sufixo "-eto"; oxigênio é exceção: óxido). Só elementos cujo
 * nome de ânion é de uso consagrado; os demais ficam "Íon <elemento>".
 */
export const ANION_NAMES: Readonly<Record<number, string>> = {
  1: 'hidreto',
  6: 'carbeto',
  7: 'nitreto',
  8: 'óxido',
  9: 'fluoreto',
  15: 'fosfeto',
  16: 'sulfeto',
  17: 'cloreto',
  33: 'arseneto',
  34: 'seleneto',
  35: 'brometo',
  52: 'telureto',
  53: 'iodeto',
};

/**
 * Carga em que cada nome de ânion é usado sem qualificação (ex.: cloreto = Cl⁻,
 * óxido = O²⁻). Em outra carga, a IUPAC indica a carga entre parênteses:
 * "óxido(1−)".
 */
const ANION_USUAL_CHARGE: Readonly<Record<number, number>> = {
  1: -1, 6: -4, 7: -3, 8: -2, 9: -1, 15: -3, 16: -2, 17: -1, 33: -3, 34: -2, 35: -1, 52: -2, 53: -1,
};

/** Nome do íon para o título: "Íon sódio Na⁺", "Íon cloreto Cl⁻", "Íon óxido(1−) O⁻". */
export function ionLabel(Z: number, name: string, symbol: string, charge: number): string {
  const formula = `${symbol}${chargeSuperscript(charge)}`;
  const anion = charge < 0 ? ANION_NAMES[Z] : undefined;
  if (!anion) return `Íon ${name.toLowerCase()} ${formula}`;
  const usual = ANION_USUAL_CHARGE[Z] === charge;
  const magnitude = `${Math.abs(charge)}−`;
  return `Íon ${anion}${usual ? '' : `(${magnitude})`} ${formula}`;
}

const SUP_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const superscriptNumber = (n: number) => [...String(n)].map((d) => SUP_DIGITS[Number(d)]).join('');

export function deriveIdentity({ protons: Z, neutrons: N, electrons, element, nuclide }: IdentityInput): AtomIdentity {
  const A = Z + N;
  const charge = Z - electrons;
  const warnings: Warning[] = [];
  const configuration = electronConfiguration({
    Z,
    electrons,
    neutralFromData: element?.groundStateConfiguration ?? null,
    cationFromData: element?.cationGroundStateConfiguration ?? null,
  });
  const ionKind: IonKind | null = Z >= 1 && electrons > 0 && charge !== 0 ? (charge > 0 ? 'cation' : 'anion') : null;
  const base = { element, Z, N, electrons, massNumber: A, charge, warnings, ionKind, configuration };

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

  if (configuration.kind === 'beyond-model') {
    warnings.push({ code: 'configuration-beyond-model', message: configuration.message });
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
    } else if (charge === -1) {
      const ea = element?.electronAffinityEv ?? null;
      if (ea === null) {
        warnings.push({
          code: 'electron-affinity-unavailable',
          message: `Afinidade eletrônica: dado indisponível. Não dá para dizer se ${symbol}⁻ fica ligado isolado.`,
        });
      } else if (ea.value <= 0) {
        warnings.push({
          code: 'unbound-anion',
          message: `A afinidade eletrônica de ${name.toLowerCase()} não é positiva: o íon ${symbol}⁻ isolado não fica ligado e perde o elétron extra.`,
        });
      }
    }
    return {
      ...base,
      case: 'ion',
      label: ionLabel(Z, name, symbol, charge),
      nuclideNotation,
      nuclideStatus,
      nuclideStatusSource,
    };
  }

  return { ...base, case: 'atom', label: isotopeLabel, nuclideNotation, nuclideStatus, nuclideStatusSource };
}

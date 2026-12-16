/**
 * Adaptador: IAEA LiveChart of Nuclides (API "relnsd"), estados fundamentais.
 * Agrega ENSDF, NUBASE2020 e AME2020. Termos: uso livre com crédito à IAEA,
 * sem sugerir endosso (https://www.iaea.org/about/disclaimer).
 *
 * Guia da API: https://nds.iaea.org/relnsd/vcharthtml/api_v0_guide.html
 * Colunas usadas (por nome, não por posição): z, n, abundance, half_life,
 * operator_hl, unit_hl, half_life_sec, decay_1..3, decay_1..3_%, binding,
 * atomic_mass.
 * Unidades da fonte: atomic_mass em micro-u; binding em keV por núcleon;
 * abundance em %. Para estados muito curtos, unit_hl vem como largura
 * (eV, keV, MeV); nesse caso guardamos só half_life_sec, já convertido pela IAEA.
 *
 * Particularidades conferidas contra a API real (dez/2026):
 *  - unit_hl mistura maiúsculas e minúsculas ("Y", "d", "m" = minutos, "ms").
 *  - operator_hl marca limites: GT (>), GE (≥), LT (<), AP (≈). Um limite não é
 *    uma medida: não o exibimos como valor exato.
 *  - Alguns nuclídeos estáveis listam decaimento beta duplo previsto e nunca
 *    observado (ex.: Se-80, Cd-114); como estáveis, ficam sem modos de decaimento.
 */
import type { DecayMode, Nuclide, Source } from '../../../src/data/schema';
import { num, parseCsv, today } from '../lib';

export const IAEA_URL = 'https://nds.iaea.org/relnsd/v1/data?fields=ground_states&nuclides=all';
export const IAEA_RAW_FILE = 'iaea-ground-states.csv';
export const IAEA_SOURCE_ID = 'iaea-livechart';

export function iaeaSource(accessedAt = today()): Source {
  return {
    id: IAEA_SOURCE_ID,
    name: 'IAEA LiveChart of Nuclides (ENSDF, NUBASE2020, AME2020)',
    url: 'https://nds.iaea.org/relnsd/vcharthtml/VChartHTML.html',
    version: 'API relnsd v1, estados fundamentais',
    license: 'Termos da IAEA: uso livre, inclusive comercial, com crédito à IAEA e sem sugerir endosso',
    citation:
      'IAEA Nuclear Data Section, LiveChart of Nuclides. Dados de NUBASE2020 (Kondev et al., Chinese Phys. C 45, 030001, 2021), AME2020 (Wang et al., Chinese Phys. C 45, 030003, 2021) e ENSDF',
    accessedAt,
    provenance: 'pipeline',
  };
}

const OPERATOR_TEXT: Record<string, string> = { GT: 'maior que', GE: 'maior ou igual a', LT: 'menor que' };

const UNIT_PT: Record<string, string> = {
  Y: 'anos', D: 'dias', H: 'horas', M: 'min', S: 's', MS: 'ms', US: 'µs', NS: 'ns', PS: 'ps', FS: 'fs', AS: 'as',
};

export function mapDecayMode(raw: string): DecayMode {
  const t = raw.trim().toUpperCase();
  if (t === 'A') return 'alpha';
  if (t === 'B-') return 'beta-minus';
  if (t === 'B+') return 'beta-plus';
  if (t === 'EC') return 'electron-capture';
  if (t === 'EC+B+' || t === 'B+EC' || t === 'EC+B+ ') return 'beta-plus-or-electron-capture';
  if (t === 'P') return 'proton-emission';
  if (t === 'N') return 'neutron-emission';
  if (t === 'SF') return 'spontaneous-fission';
  if (t === 'IT') return 'isomeric-transition';
  return 'other';
}

export function parseIaeaGroundStates(csv: string): Nuclide[] {
  const rows = parseCsv(csv);
  const src = IAEA_SOURCE_ID;
  const out: Nuclide[] = [];
  for (const r of rows) {
    const Z = num(r.z);
    const N = num(r.n);
    if (Z === null || N === null) continue;

    const massMicroU = num(r.atomic_mass);
    const abundance = num(r.abundance);
    const binding = num(r.binding);
    const hlText = (r.half_life ?? '').trim().toUpperCase();

    let halfLife: Nuclide['halfLife'] = null;
    const stable = hlText === 'STABLE';
    if (stable) halfLife = { value: { kind: 'stable' }, source: src };
    else {
      const seconds = num(r.half_life_sec);
      const value = num(r.half_life);
      const rawUnit = (r.unit_hl ?? '').trim();
      const unit = rawUnit.toUpperCase();
      const op = (r.operator_hl ?? '').trim().toUpperCase();
      if (seconds !== null || value !== null) {
        const isLimit = op in OPERATOR_TEXT;
        halfLife = {
          value: {
            kind: 'radioactive',
            seconds: !isLimit && seconds !== null && seconds > 0 ? seconds : null,
            display:
              !isLimit && value !== null && value > 0 && UNIT_PT[unit] ? { value, unit: UNIT_PT[unit]! } : null,
          },
          source: src,
          ...(isLimit
            ? { note: `A fonte publica apenas um limite: meia-vida ${OPERATOR_TEXT[op]} ${r.half_life} ${rawUnit}.` }
            : op === 'AP'
              ? { note: 'Valor aproximado, segundo a fonte.' }
              : {}),
        };
      }
    }

    const modes: { mode: DecayMode; branchingPercent: number | null }[] = [];
    for (const k of [1, 2, 3]) {
      const m = (r[`decay_${k}`] ?? '').trim();
      if (m === '') continue;
      const pct = num(r[`decay_${k}_%`]);
      modes.push({ mode: mapDecayMode(m), branchingPercent: pct !== null && pct >= 0 && pct <= 100 ? pct : null });
    }
    // Estável: sem modos (decaimentos só previstos não contam). Radioativo sem modo listado: dado indisponível.
    const decayModes: Nuclide['decayModes'] = !halfLife
      ? null
      : stable
        ? { value: [], source: src }
        : modes.length > 0
          ? { value: modes, source: src }
          : null;

    out.push({
      Z,
      N,
      atomicMassU: massMicroU !== null ? { value: massMicroU / 1e6, source: src } : null,
      naturalAbundancePercent: abundance !== null ? { value: { value: abundance, range: null }, source: src } : null,
      halfLife,
      decayModes,
      bindingEnergyPerNucleonKeV: binding !== null ? { value: binding, source: src } : null,
    });
  }
  return out;
}

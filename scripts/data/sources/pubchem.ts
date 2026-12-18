/**
 * Adaptador: PubChem Periodic Table (NIH/NCBI).
 *
 * ATENÇÃO (decisão D9): o PubChem agrega várias fontes (CIAAW, NIST, IAEA,
 * Jefferson Lab, Los Alamos), cada uma com seus termos. Importamos só valores
 * numéricos e datas, marcados aqui com a fonte "PubChem"; o build troca essa
 * fonte pela original, campo a campo, com pubchem-attribution.ts.
 *
 * Não importamos a massa atômica do PubChem: a fonte oficial é o CIAAW.
 * Não importamos textos descritivos (D9).
 */
import type { Element, ElementCategory, Source } from '../../../src/data/schema';
import { num, today } from '../lib';

export const PUBCHEM_URL = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON';
export const PUBCHEM_RAW_FILE = 'pubchem-periodic-table.json';
export const PUBCHEM_SOURCE_ID = 'pubchem-periodic-table';

export function pubchemSource(accessedAt = today()): Source {
  return {
    id: PUBCHEM_SOURCE_ID,
    name: 'PubChem Periodic Table (NIH/NCBI)',
    url: 'https://pubchem.ncbi.nlm.nih.gov/periodic-table/',
    version: 'PUG REST periodictable/JSON',
    license: 'Dados agregados pelo NIH; cada valor mantém os termos da fonte original (ver docs/DATA.md)',
    citation: 'Kim S. et al., PubChem 2023 update, Nucleic Acids Res. 51, D1373–D1380 (2023); PubChem Periodic Table',
    accessedAt,
    provenance: 'pipeline',
  };
}

/** GroupBlock do PubChem → slug estável usado no app. Texto desconhecido vira null. */
const CATEGORY: Record<string, ElementCategory> = {
  'alkali metal': 'alkali-metal',
  'alkaline earth metal': 'alkaline-earth-metal',
  'transition metal': 'transition-metal',
  'post-transition metal': 'post-transition-metal',
  metalloid: 'metalloid',
  nonmetal: 'nonmetal',
  halogen: 'halogen',
  'noble gas': 'noble-gas',
  lanthanide: 'lanthanide',
  actinide: 'actinide',
};

/** "[Ar]4s2 3d6" → "[Ar] 4s2 3d6" (formato do esquema). Sufixos "(predicted)" saem. */
export function normalizePubchemConfiguration(raw: string): string | null {
  const parts = raw
    .replace(/\((predicted|calculated)\)/gi, ' ')
    .replace(/\]/g, '] ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return null;
  for (const p of parts) if (!/^\[[A-Z][a-z]?\]$/.test(p) && !/^\d+[spdfg]\d+$/.test(p)) return null;
  return parts.join(' ');
}

type PubchemTable = { Table: { Columns: { Column: string[] }; Row: { Cell: string[] }[] } };
type ElementPatch = Partial<Omit<Element, 'Z' | 'symbol' | 'name' | 'standardAtomicWeight'>>;

export function parsePubchem(json: string): Map<number, ElementPatch> {
  const data = JSON.parse(json) as PubchemTable;
  const cols = data.Table.Columns.Column;
  const idx = (name: string) => cols.indexOf(name);
  const src = PUBCHEM_SOURCE_ID;
  const wrap = <T>(value: T | null) => (value === null ? null : { value, source: src });
  const out = new Map<number, ElementPatch>();

  for (const row of data.Table.Row) {
    const get = (name: string) => (idx(name) >= 0 ? (row.Cell[idx(name)] ?? '') : '');
    const Z = num(get('AtomicNumber'));
    if (Z === null) continue;

    // "Expected to be a Gas" é previsão, não medida: fica como dado indisponível.
    const stateText = get('StandardState').toLowerCase();
    const state = stateText.includes('expected')
      ? null
      : stateText.includes('gas')
      ? 'gas'
      : stateText.includes('liquid')
        ? 'liquid'
        : stateText.includes('solid')
          ? 'solid'
          : null;
    const yearText = get('YearDiscovered').trim();
    const year = yearText.toLowerCase() === 'ancient' ? ('antiquity' as const) : num(yearText);
    const ox = get('OxidationStates')
      .split(',')
      .map((s) => num(s.replace('+', '')))
      .filter((v): v is number => v !== null);
    const ie = num(get('IonizationEnergy'));
    const radius = num(get('AtomicRadius'));
    const melt = num(get('MeltingPoint'));
    const boil = num(get('BoilingPoint'));
    const dens = num(get('Density'));
    // Configurações marcadas "(predicted)" ou "(calculated)" são teóricas.
    const configRaw = get('ElectronConfiguration').trim();
    const configTheoretical = /\((predicted|calculated)\)/i.test(configRaw);
    const config = normalizePubchemConfiguration(configRaw);
    const category = CATEGORY[get('GroupBlock').trim().toLowerCase()] ?? null;

    out.set(Z, {
      category: wrap(category),
      electronegativityPauling: wrap(num(get('Electronegativity'))),
      atomicRadiusPm: wrap(radius !== null && radius > 0 ? radius : null),
      ionizationEnergiesEv: wrap(ie !== null && ie > 0 ? [ie] : null),
      electronAffinityEv: wrap(num(get('ElectronAffinity'))),
      oxidationStates: wrap(ox.length > 0 ? ox : null),
      standardState: wrap(state),
      meltingPointK: wrap(melt !== null && melt > 0 ? melt : null),
      boilingPointK: wrap(boil !== null && boil > 0 ? boil : null),
      densityGPerCm3: wrap(dens !== null && dens > 0 ? dens : null),
      yearDiscovered: wrap(year),
      groundStateConfiguration: config
        ? configTheoretical
          ? { value: config, source: src, predicted: true, note: 'Configuração teórica (prevista ou calculada), não medida.' }
          : { value: config, source: src }
        : null,
    });
  }
  return out;
}

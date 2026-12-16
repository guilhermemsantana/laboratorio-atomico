/**
 * Adaptador: PubChem Periodic Table (NIH/NCBI).
 *
 * ATENÇÃO (decisão D9): o PubChem agrega várias fontes (CIAAW, NIST, IAEA,
 * Jefferson Lab, Los Alamos), cada uma com seus termos. Esta primeira versão
 * importa só valores numéricos e datas, marcados com a fonte "PubChem". A
 * frente E deve refinar a atribuição campo a campo usando a API de anotações
 * do PubChem, que informa a fonte original de cada valor.
 *
 * Não importamos a massa atômica do PubChem: a fonte oficial é o CIAAW.
 * Não importamos textos descritivos (D9).
 */
import type { Element, Source } from '../../../src/data/schema';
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
    // Configurações marcadas "(predicted)" ou "(calculated)" são teóricas: guardamos sem o sufixo e com nota.
    const configRaw = get('ElectronConfiguration').trim();
    const configTheoretical = /\((predicted|calculated)\)/i.test(configRaw);
    const config = configRaw.replace(/\s*\((predicted|calculated)\)\s*/gi, ' ').trim();
    const category = get('GroupBlock').trim();

    out.set(Z, {
      category: wrap(category || null),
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
          ? { value: config, source: src, note: 'Configuração teórica (prevista ou calculada), não medida.' }
          : { value: config, source: src }
        : null,
    });
  }
  return out;
}

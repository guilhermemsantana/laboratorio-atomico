/**
 * Atribuição campo a campo dos valores do PubChem (decisão D9).
 *
 * A tabela periódica do PubChem (periodictable/JSON) não diz de onde veio cada
 * número. A página de cada elemento na API PUG View
 * (https://pubchem.ncbi.nlm.nih.gov/rest/pug_view/data/element/<Z>/JSON) lista
 * os mesmos dados por fonte original (NIST, Jefferson Lab, Los Alamos, PubChem
 * Elements…), cada um com seu número de referência.
 *
 * Regra: para cada campo, procuramos nas seções correspondentes da PUG View um
 * valor igual ao que importamos. Se mais de uma fonte bate, vale a ordem de
 * PRIORITY. Se nenhuma bate, o valor fica atribuído ao próprio PubChem, com
 * nota dizendo que a fonte original não foi identificada.
 */
import type { Source } from '../../../src/data/schema';
import { today } from '../lib';

export const PUBCHEM_VIEW_URL = (Z: number) => `https://pubchem.ncbi.nlm.nih.gov/rest/pug_view/data/element/${Z}/JSON`;
export const PUBCHEM_VIEW_RAW_DIR = 'pubchem-elements';
export const PUBCHEM_VIEW_RAW_FILE = (Z: number) => `${PUBCHEM_VIEW_RAW_DIR}/${Z}.json`;

type Original = { id: string; name: string; url: string; license: string; citation: string };

/** Fontes originais reconhecidas, da mais para a menos preferida. */
const ORIGINALS: Record<string, Original> = {
  'NIST Physical Measurement Laboratory': {
    id: 'nist-pml-via-pubchem',
    name: 'NIST Physical Measurement Laboratory, tabela periódica (via PubChem)',
    url: 'https://physics.nist.gov/cgi-bin/Elements/elInfo.pl',
    license: 'Dados do NIST; ver https://www.nist.gov/pml/database-disclaimer',
    citation: 'NIST Physical Measurement Laboratory, Periodic Table: Atomic Properties of the Elements, via PubChem',
  },
  'Jefferson Lab, U.S. Department of Energy': {
    id: 'jlab-via-pubchem',
    name: 'Jefferson Lab, It’s Elemental (via PubChem)',
    url: 'https://education.jlab.org/itselemental/',
    license: 'Jefferson Lab (DOE); citação e link pedidos em https://education.jlab.org/faq/index.html',
    citation: 'Thomas Jefferson National Accelerator Facility, It’s Elemental, via PubChem',
  },
  'Los Alamos National Laboratory, U.S. Department of Energy': {
    id: 'lanl-via-pubchem',
    name: 'Los Alamos National Laboratory, tabela periódica (via PubChem)',
    url: 'https://www.lanl.gov/science-engineering/periodic-table',
    license:
      '© Triad National Security, LLC; uso público gratuito com o aviso e a autoria reproduzidos (https://www.lanl.gov/lanl-resources/web-policies)',
    citation: 'Los Alamos National Laboratory, Periodic Table of Elements, via PubChem',
  },
  'PubChem Elements': {
    id: 'pubchem-elements',
    name: 'PubChem Elements (dados compilados pelo próprio PubChem)',
    url: 'https://pubchem.ncbi.nlm.nih.gov/periodic-table/',
    license: 'NLM/NIH: dados do PubChem sem restrição de uso; ver https://www.nlm.nih.gov/copyright.html',
    citation: 'Kim S. et al., PubChem 2023 update, Nucleic Acids Res. 51, D1373–D1380 (2023); PubChem Elements',
  },
};
const PRIORITY = Object.keys(ORIGINALS);

export function originalSource(id: string, accessedAt = today()): Source | null {
  const o = Object.values(ORIGINALS).find((x) => x.id === id);
  if (!o) return null;
  return {
    id: o.id,
    name: o.name,
    url: o.url,
    version: 'Valores lidos da API PUG View do PubChem, que cita esta fonte',
    license: o.license,
    citation: o.citation,
    accessedAt,
    provenance: 'pipeline',
  };
}

/** Campo do elemento → seções (TOCHeading) da PUG View onde procurar. */
export const FIELD_HEADINGS = {
  electronegativityPauling: ['Electronegativity'],
  atomicRadiusPm: ['Atomic Radius'],
  ionizationEnergiesEv: ['Ionization Energy'],
  electronAffinityEv: ['Electron Affinity'],
  oxidationStates: ['Oxidation States'],
  standardState: ['Physical Description'],
  meltingPointK: ['Melting Point'],
  boilingPointK: ['Boiling Point'],
  densityGPerCm3: ['Density'],
  groundStateConfiguration: ['Electron Configuration'],
} as const;
export type AttributedField = keyof typeof FIELD_HEADINGS;

type Entry = { heading: string; text: string; sourceName: string };

type ViewSection = { TOCHeading?: string; Section?: ViewSection[]; Information?: ViewInfo[] };
type ViewInfo = { ReferenceNumber?: number; Value?: { StringWithMarkup?: { String?: string }[]; Number?: number[]; Unit?: string } };
type ViewRecord = { Record: ViewSection & { Reference?: { ReferenceNumber: number; SourceName: string }[] } };

export function parsePubchemView(json: string): Entry[] {
  const rec = (JSON.parse(json) as ViewRecord).Record;
  const refs = new Map((rec.Reference ?? []).map((r) => [r.ReferenceNumber, r.SourceName]));
  const out: Entry[] = [];
  const walk = (sec: ViewSection) => {
    for (const s of sec.Section ?? []) {
      for (const info of s.Information ?? []) {
        const v = info.Value ?? {};
        const text = v.StringWithMarkup
          ? v.StringWithMarkup.map((x) => x.String ?? '').join(' ')
          : (v.Number ?? []).join(' ') + (v.Unit ? ` ${v.Unit}` : '');
        out.push({ heading: s.TOCHeading ?? '', text, sourceName: refs.get(info.ReferenceNumber ?? -1) ?? '' });
      }
      walk(s);
    }
  };
  walk(rec);
  return out;
}

const numbersIn = (text: string) => [...text.matchAll(/-?\d+(?:\.\d+)?(?:[eE]-?\d+)?/g)].map((m) => Number(m[0]));
const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const compactConfig = (s: string) => s.replace(/\s+/g, '').replace(/\((predicted|calculated)\)/gi, '');

/** O valor importado aparece neste texto? */
export function valueMatches(field: AttributedField, value: unknown, text: string): boolean {
  if (value === null || value === undefined) return false;
  switch (field) {
    case 'standardState':
      return text.trim().toLowerCase() === String(value);
    case 'oxidationStates': {
      const ours = [...(value as number[])].sort((a, b) => a - b);
      const theirs = numbersIn(text).sort((a, b) => a - b);
      return ours.length === theirs.length && ours.every((v, i) => v === theirs[i]);
    }
    case 'ionizationEnergiesEv':
      return numbersIn(text).some((n) => close(n, (value as number[])[0]!));
    case 'groundStateConfiguration':
      return compactConfig(text) === compactConfig(String(value));
    case 'electronegativityPauling':
      if (/allen/i.test(text)) return false;
      return numbersIn(text).some((n) => close(n, value as number));
    default:
      return numbersIn(text).some((n) => close(n, value as number));
  }
}

/**
 * Descobre a fonte original de um valor. Devolve o id da fonte, ou null se não
 * houver correspondência com nenhuma fonte reconhecida.
 */
export function attribute(entries: Entry[], field: AttributedField, value: unknown, rawText?: string): string | null {
  const headings = FIELD_HEADINGS[field] as readonly string[];
  const matches = entries.filter(
    (e) => headings.includes(e.heading) && ORIGINALS[e.sourceName] && valueMatches(field, rawText ?? value, e.text),
  );
  matches.sort((a, b) => PRIORITY.indexOf(a.sourceName) - PRIORITY.indexOf(b.sourceName));
  return matches[0] ? ORIGINALS[matches[0].sourceName]!.id : null;
}

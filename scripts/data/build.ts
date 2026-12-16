/**
 * npm run data:build
 * Converte as fontes para os JSON embarcados em src/data/.
 *
 * Camadas, da mais fraca para a mais forte:
 *  1. semente manual (scripts/data/seed/), sempre presente;
 *  2. dados baixados pelo pipeline (scripts/data/raw/), se existirem.
 * Sem raw/, o resultado é só a semente: funciona offline e no CI.
 */
import { join } from 'node:path';
import type { ConstantsFile, Element, ElementsFile, Nuclide, NuclidesFile, Source, Sourced } from '../../src/data/schema';
import { DATA_VERSION, OUT_DIR, RAW_DIR, SEED_DIR, maybeRead, readJson, writeJson } from './lib';
import { IAEA_RAW_FILE, iaeaSource, parseIaeaGroundStates } from './sources/iaea';
import { PUBCHEM_RAW_FILE, PUBCHEM_SOURCE_ID, parsePubchem, pubchemSource } from './sources/pubchem';
import { CIAAW_ABRIDGED_RAW_FILE, CIAAW_RAW_FILE, CIAAW_SOURCE_ID, ciaawSource, ciaawTableYear, parseCiaaw } from './sources/ciaaw';
import { NIST_ASD_RAW_FILE, NIST_ASD_SOURCE_ID, THEORETICAL_CONFIGURATION_Z, nistAsdSource, parseNistGroundConfigurations } from './sources/nist-asd';
import { periodicLayout, layoutSource } from './sources/periodic-layout';
import { FIELD_HEADINGS, PUBCHEM_VIEW_RAW_FILE, attribute, originalSource, parsePubchemView, type AttributedField } from './sources/pubchem-attribution';

type Seed = {
  sources: Source[];
  elementOverrides: Record<string, Partial<Pick<Element, 'standardAtomicWeight'>>>;
  nuclides: Nuclide[];
  constants: ConstantsFile['constants'];
};
type Names = { elements: { Z: number; symbol: string; name: string }[] };
type Manifest = { file: string; accessedAt: string }[];

function header(sources: Source[]) {
  return { schemaVersion: 1 as const, dataVersion: DATA_VERSION, generatedAt: new Date().toISOString(), sources };
}

function main() {
  const seed = readJson<Seed>(join(SEED_DIR, 'manual.json'));
  const names = readJson<Names>(join(SEED_DIR, 'element-names-pt.json'));
  const manifestText = maybeRead(join(RAW_DIR, 'manifest.json'));
  const manifest: Manifest = manifestText ? (JSON.parse(manifestText) as Manifest) : [];
  const accessed = (file: string) => manifest.find((m) => m.file === file)?.accessedAt;
  const seedSource = (id: string) => {
    const s = seed.sources.find((x) => x.id === id);
    if (!s) throw new Error(`Fonte "${id}" não declarada na semente`);
    return s;
  };

  // ── Elementos ──
  const pubchemRaw = maybeRead(join(RAW_DIR, PUBCHEM_RAW_FILE));
  const pubchem = pubchemRaw ? parsePubchem(pubchemRaw) : null;
  const ciaawFull = maybeRead(join(RAW_DIR, CIAAW_RAW_FILE));
  const ciaawAbridged = maybeRead(join(RAW_DIR, CIAAW_ABRIDGED_RAW_FILE));
  const ciaaw = ciaawFull && ciaawAbridged ? parseCiaaw(ciaawFull, ciaawAbridged) : null;
  const nistRaw = maybeRead(join(RAW_DIR, NIST_ASD_RAW_FILE));
  const nistConfigs = nistRaw ? parseNistGroundConfigurations(nistRaw) : null;
  const nistCations = nistRaw ? parseNistGroundConfigurations(nistRaw, 1) : null;

  const elements: Element[] = names.elements.map(({ Z, symbol, name }) => {
    const el: Element = {
      Z,
      symbol,
      name: { value: name, source: 'element-names-pt' },
      standardAtomicWeight: null,
      ...periodicLayout(Z),
      category: null,
      electronegativityPauling: null,
      atomicRadiusPm: null,
      ionizationEnergiesEv: null,
      electronAffinityEv: null,
      oxidationStates: null,
      standardState: null,
      meltingPointK: null,
      boilingPointK: null,
      densityGPerCm3: null,
      yearDiscovered: null,
      groundStateConfiguration: null,
      cationGroundStateConfiguration: null,
      ...(pubchem?.get(Z) ?? {}),
    };

    // Massa atômica padrão: CIAAW baixado; sem ele, a semente (só H).
    if (ciaaw) {
      const w = ciaaw.get(Z);
      el.standardAtomicWeight = w
        ? {
            value: w,
            source: CIAAW_SOURCE_ID,
            ...(w.interval ? { note: 'Publicada como intervalo: a composição isotópica varia na natureza. O valor abreviado serve para uso geral.' } : {}),
          }
        : null;
    } else el.standardAtomicWeight = seed.elementOverrides[String(Z)]?.standardAtomicWeight ?? null;

    // Configuração: NIST quando houver; senão fica a do PubChem (Z > 110, todas teóricas).
    const nist = nistConfigs?.get(Z);
    if (nist) {
      el.groundStateConfiguration = THEORETICAL_CONFIGURATION_Z(Z)
        ? { value: nist, source: NIST_ASD_SOURCE_ID, predicted: true, note: 'Configuração teórica: não há espectroscopia que a confirme.' }
        : { value: nist, source: NIST_ASD_SOURCE_ID };
    }

    // Cátion +1: só NIST (D11). Mesma regra de "teórica" do átomo neutro.
    const cation = nistCations?.get(Z);
    if (cation) {
      el.cationGroundStateConfiguration = THEORETICAL_CONFIGURATION_Z(Z)
        ? { value: cation, source: NIST_ASD_SOURCE_ID, predicted: true, note: 'Configuração teórica: não há espectroscopia que a confirme.' }
        : { value: cation, source: NIST_ASD_SOURCE_ID };
    }

    // Atribuição campo a campo dos valores do PubChem à fonte original (D9).
    const viewRaw = maybeRead(join(RAW_DIR, PUBCHEM_VIEW_RAW_FILE(Z)));
    if (viewRaw) {
      const entries = parsePubchemView(viewRaw);
      for (const field of Object.keys(FIELD_HEADINGS) as AttributedField[]) {
        const v = el[field] as Sourced<unknown> | null;
        if (!v || v.source !== PUBCHEM_SOURCE_ID) continue;
        const original = attribute(entries, field, v.value);
        if (original) v.source = original;
        else v.note = [v.note, 'Fonte original não identificada nos registros do PubChem.'].filter(Boolean).join(' ');
      }
    }
    return el;
  });

  // Cabeçalho: só as fontes realmente usadas.
  const usedIds = new Set<string>();
  for (const e of elements) for (const v of Object.values(e)) if (v && typeof v === 'object' && 'source' in v) usedIds.add((v as Sourced<unknown>).source);
  const allElementSources: Source[] = [
    ...seed.sources,
    pubchemSource(accessed(PUBCHEM_RAW_FILE)),
    ciaawSource(ciaawFull ? (ciaawTableYear(ciaawFull) ?? 'versão não identificada') : '', accessed(CIAAW_RAW_FILE)),
    nistAsdSource(accessed(NIST_ASD_RAW_FILE)),
    layoutSource(),
    ...['nist-pml-via-pubchem', 'jlab-via-pubchem', 'lanl-via-pubchem', 'pubchem-elements'].map(
      (id) => originalSource(id, accessed(PUBCHEM_VIEW_RAW_FILE(1)))!,
    ),
  ];
  const elementSources = allElementSources.filter((s) => usedIds.has(s.id));
  const elementsFile: ElementsFile = { header: header(elementSources), elements };
  writeJson(join(OUT_DIR, 'elements.json'), elementsFile);

  // ── Nuclídeos ──
  const iaeaRaw = maybeRead(join(RAW_DIR, IAEA_RAW_FILE));
  let nuclidesFile: NuclidesFile;
  if (iaeaRaw) {
    const nuclides = parseIaeaGroundStates(iaeaRaw);
    const coverage = [...new Set(nuclides.map((n) => n.Z))].sort((a, b) => a - b);
    nuclidesFile = { header: header([iaeaSource(accessed(IAEA_RAW_FILE))]), completeCoverageZ: coverage, nuclides };
  } else {
    const used = new Set(
      seed.nuclides.flatMap((n) =>
        [n.atomicMassU, n.naturalAbundancePercent, n.halfLife, n.decayModes, n.bindingEnergyPerNucleonKeV]
          .filter((f) => f !== null)
          .map((f) => f!.source),
      ),
    );
    // A semente NÃO declara cobertura completa: um isótopo ausente é "dado indisponível", não "não observado".
    nuclidesFile = {
      header: header([...used].map(seedSource)),
      completeCoverageZ: [],
      nuclides: seed.nuclides,
    };
  }
  writeJson(join(OUT_DIR, 'nuclides.json'), nuclidesFile);

  // ── Constantes ──
  const constSources = [...new Set(Object.values(seed.constants).map((c) => c.source))].map(seedSource);
  writeJson(join(OUT_DIR, 'constants.json'), { header: header(constSources), constants: seed.constants });

  console.log(
    `Gerado: ${elements.length} elementos, ${nuclidesFile.nuclides.length} nuclídeos ` +
      `(${iaeaRaw ? 'IAEA' : 'semente'}), ${pubchem ? 'propriedades do PubChem' : 'sem PubChem'}, ` +
      `${ciaaw ? `${ciaaw.size} massas atômicas do CIAAW` : 'massa atômica só da semente'}, ` +
      `${nistConfigs ? `${nistConfigs.size} configurações do NIST` : 'sem configurações do NIST'}.`,
  );
}

main();
